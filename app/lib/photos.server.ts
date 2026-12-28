import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import { inspectImage, makePreviews, reduce } from "./image.server.ts";
import { FORMATS, type Format, isPastDay, MAX_PHOTO_BYTES, type parsePhoto, type Size, SIZES } from "./photo.ts";
import { photo, tree } from "./schema.server.ts";
import { getTree } from "./trees.server.ts";

type Key = { userId: string; treeId: string };
type Store = { db: Db; dataDir: string };

const latestFirst = [desc(photo.takenOn), desc(photo.createdAt)];

const dateFormat = new Intl.DateTimeFormat("fr", { dateStyle: "long", timeZone: "UTC" });

function toView({ id, takenOn, dateAssumed, view }: typeof photo.$inferSelect) {
  return { id, takenOn, dateAssumed, view, date: dateFormat.format(new Date(takenOn)) };
}

export type PhotoView = ReturnType<typeof toView>;

/** Latest first. */
export function listPhotos(db: Db, { userId, treeId }: Key, limit = -1) {
  getTree(db, userId, treeId);
  return db
    .select()
    .from(photo)
    .where(eq(photo.treeId, treeId))
    .orderBy(...latestFirst)
    .limit(limit)
    .all()
    .map(toView);
}

/** The latest photo of each tree, by tree. */
export function listCovers(db: Db, userId: string) {
  const covers = new Map<string, string>();
  const rows = db
    .select({ id: photo.id, treeId: photo.treeId })
    .from(photo)
    .innerJoin(tree, eq(tree.id, photo.treeId))
    .where(eq(tree.userId, userId))
    .orderBy(...latestFirst)
    .all();
  for (const { id, treeId } of rows) if (!covers.has(treeId)) covers.set(treeId, id);
  return covers;
}

/** The photos of the events of a tree, by event. The tree must have been checked. */
export function photosByEvent(db: Db, treeId: string) {
  const rows = db
    .select()
    .from(photo)
    .where(and(eq(photo.treeId, treeId), isNotNull(photo.eventId)))
    .orderBy(photo.takenOn, photo.createdAt)
    .all();
  return Map.groupBy(rows, (row) => row.eventId!);
}

/** Makes these photos the ones of the event. A photo taken off an event stays in the gallery. */
export function setEventPhotos(db: Pick<Db, "update">, treeId: string, eventId: string, photoIds: string[]) {
  db.update(photo)
    .set({ eventId: null })
    .where(and(eq(photo.treeId, treeId), eq(photo.eventId, eventId)))
    .run();
  db.update(photo)
    .set({ eventId })
    .where(and(eq(photo.treeId, treeId), isNull(photo.eventId), inArray(photo.id, photoIds)))
    .run();
}

export function getPhoto(db: Db, { userId, treeId }: Key, photoId: string) {
  getTree(db, userId, treeId);
  const row = db
    .select()
    .from(photo)
    .where(and(eq(photo.id, photoId), eq(photo.treeId, treeId)))
    .get();
  if (!row) throw new Response(null, { status: 404 });
  return row;
}

export function updatePhoto(
  db: Db,
  key: Key,
  photoId: string,
  changes: NonNullable<ReturnType<typeof parsePhoto>["photo"]>,
) {
  getPhoto(db, key, photoId);
  db.update(photo)
    .set({ ...changes, dateAssumed: false, updatedAt: new Date() })
    .where(eq(photo.id, photoId))
    .run();
}

/** Erases the original, its copies and the designs drawn on it. The event it illustrated stays. */
export async function deletePhoto({ db, dataDir }: Store, key: Key, photoId: string) {
  const row = getPhoto(db, key, photoId);
  // The files first: if one resists, the photo is still in the gallery to be deleted again.
  for (const size of SIZES) await rm(photoFile(dataDir, row, size), { force: true });
  db.delete(photo).where(eq(photo.id, photoId)).run();
}

export function photoFile(dataDir: string, { id, format }: { id: string; format: Format }, size: Size) {
  return size === "original"
    ? path.join(dataDir, "photos", "originals", `${id}.${FORMATS[format].extension}`)
    : path.join(dataDir, "photos", "previews", `${id}-${size}.webp`);
}

/**
 * Small copies of the latest photos, without metadata and so without GPS position:
 * the only ones that may leave the server.
 */
export async function reducedPhotos({ db, dataDir }: Store, key: Key, limit: number) {
  const files = listPhotos(db, key, limit).map(({ id }) => photoFile(dataDir, getPhoto(db, key, id), "ecran"));
  return Promise.all(files.map((file) => reduce(file, 1024)));
}

/** Photos cut short when the server stopped. Only for its start: nothing is being received yet. */
export async function clearIncoming(dataDir: string) {
  // "drafts" held the photos of trees being added, for the few hours of an earlier version.
  for (const folder of ["incoming", "drafts"]) {
    await rm(path.join(dataDir, "photos", folder), { recursive: true, force: true });
  }
}

/** Where to write a file until it is known to be a photo. */
export async function newIncoming(dataDir: string) {
  for (const folder of ["incoming", "originals", "previews"]) {
    await mkdir(path.join(dataDir, "photos", folder), { recursive: true });
  }
  return path.join(dataDir, "photos", "incoming", randomUUID());
}

/** Makes the previews of a file, then moves it untouched among the originals. Null when it is not a photo. */
export async function storePhoto(dataDir: string, id: string, incoming: string) {
  const info = await inspectImage(incoming);
  const previews = info && (await makePreviews(incoming, info, [480, 1600]));
  if (!previews) return null;
  const place = { id, format: info.format };
  await writeFile(photoFile(dataDir, place, "miniature"), previews[0]);
  await writeFile(photoFile(dataDir, place, "ecran"), previews[1]);
  await rename(incoming, photoFile(dataDir, place, "original"));
  return info;
}

// One photo at a time: decoding several at once could exhaust the memory of a small server.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

/**
 * Keeps the file exactly as received and adds it to the tree. Sending the same
 * identifier again after a lost answer changes nothing.
 * `today` is the date of the phone, used when the photo does not have its own.
 */
export async function addPhoto(
  { db, dataDir }: Store,
  { userId, treeId }: Key,
  id: string,
  { body, today }: { body: ReadableStream<Uint8Array> | null; today: string },
) {
  getTree(db, userId, treeId);
  if (!body) throw new Response(null, { status: 400 });
  const incoming = await newIncoming(dataDir);
  try {
    await receive(body, incoming);
    return await inTurn(async () => {
      const existing = db.select().from(photo).where(eq(photo.id, id)).get();
      if (existing?.treeId === treeId) return toView(existing);
      if (existing) throw new Response(null, { status: 404 });

      const { size: bytes } = await stat(incoming);
      const info = await storePhoto(dataDir, id, incoming);
      if (!info) throw new Response(null, { status: 415 });

      const now = new Date();
      const known = info.takenOn && isPastDay(info.takenOn, now) ? info.takenOn : null;
      const row = db
        .insert(photo)
        .values({
          id,
          format: info.format,
          treeId,
          bytes,
          takenOn: known ?? (isPastDay(today, now) ? today : now.toISOString().slice(0, 10)),
          dateAssumed: known === null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();
      return toView(row);
    });
  } finally {
    await rm(incoming, { force: true });
  }
}

async function receive(body: ReadableStream<Uint8Array>, to: string) {
  let size = 0;
  const file = createWriteStream(to, { flush: true });
  // A refusal can come before the file is even open. It would then be created after
  // the caller has removed it, so wait until nothing more can happen to it.
  const closed = new Promise<void>((resolve) => file.once("close", resolve));
  await pipeline(
    Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]),
    async function* (chunks: AsyncIterable<Uint8Array>) {
      for await (const chunk of chunks) {
        size += chunk.byteLength;
        if (size > MAX_PHOTO_BYTES) throw new Response(null, { status: 413 });
        yield chunk;
      }
    },
    file,
  ).finally(() => closed);
}
