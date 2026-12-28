import path from "node:path";
import { Worker } from "node:worker_threads";
import readExif from "exif-reader";
import sharp from "sharp";
import { FORMATS, type Format } from "./photo.ts";

const MAX_PIXELS = 100_000_000;
const options = { limitInputPixels: MAX_PIXELS, failOn: "truncated" } as const;

/** Format and date of a photo, or null when the file is not a photo Nebari can show. */
export async function inspectImage(file: string) {
  const info = await sharp(file, options)
    .metadata()
    .catch(() => null);
  if (!info || !Object.hasOwn(FORMATS, info.format) || info.width * info.height > MAX_PIXELS) return null;
  return {
    format: info.format as Format,
    /** YYYY-MM-DD, by the clock of the camera. */
    takenOn: info.exif ? exifDay(info.exif) : null,
    icc: info.icc,
    // sharp reads AVIF, but not the compression used by the iPhone.
    needsDecoder: info.compression === "hevc",
  };
}

type ImageInfo = NonNullable<Awaited<ReturnType<typeof inspectImage>>>;

function exifDay(exif: Buffer) {
  try {
    const date = readExif(exif).Photo?.DateTimeOriginal;
    return date && date.getUTCFullYear() >= 1900 ? date.toISOString().slice(0, 10) : null;
  } catch {
    return null; // Unreadable metadata does not make the photo unreadable.
  }
}

/**
 * Smaller copies, upright, in sRGB and without metadata, so without GPS position.
 * Null when the image is damaged. Any other error is a failure of the server.
 */
export async function makePreviews(file: string, info: ImageInfo, sides: number[]) {
  const source = info.needsDecoder ? await decodeHeic(file, info.icc) : file;
  if (!source) return null;
  const image = sharp(source, options).autoOrient();
  const previews: Buffer[] = [];
  for (const side of sides) {
    const preview = await image
      .clone()
      .resize(side, side, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
      .catch(() => null);
    if (!preview) return null;
    previews.push(preview);
  }
  return previews;
}

/** Width divided by height, read from the header of a preview. */
export async function readRatio(preview: string) {
  const { width, height } = await sharp(preview).metadata();
  return width / height;
}

/** A smaller copy of a preview. sharp never copies metadata unless asked. */
export const reduce = (preview: string, side: number) =>
  sharp(preview).resize(side, side, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

async function decodeHeic(file: string, icc: Buffer | undefined) {
  type Pixels = { width: number; height: number; data: Uint8ClampedArray };
  const pixels = await new Promise<Pixels | null>(
    (resolve, reject) => {
      // Run by Node from its source, in development as in production.
      const worker = new Worker(path.resolve("app/lib/heic-worker.ts"), { workerData: file });
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(new Error("The HEIC decoder stopped without an image.")));
    },
  );
  if (!pixels) return null;
  const { width, height, data } = pixels;
  const jpeg = await sharp(data, { raw: { width, height, channels: 4 }, limitInputPixels: MAX_PIXELS })
    .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .jpeg({ quality: 100, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return icc && icc.length < 65_000 ? withProfile(jpeg, icc) : jpeg;
}

/**
 * The decoder returns raw colours. The iPhone uses the Display P3 space: without its
 * profile, sharp would take them for sRGB and foliage would look dull.
 */
function withProfile(jpeg: Buffer, icc: Buffer) {
  const header = Buffer.from("\xff\xe2\0\0ICC_PROFILE\0\x01\x01", "latin1");
  header.writeUInt16BE(header.length - 2 + icc.length, 2);
  return Buffer.concat([jpeg.subarray(0, 2), header, icc, jpeg.subarray(2)]);
}
