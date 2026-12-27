import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { buffer } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { crc32 } from "node:zlib";
import yauzl, { type Entry, type ZipFile } from "yauzl";
import { archivedPhoto, archiveSchema, DATA_FILE } from "./archive.server.ts";
import type { Db } from "./db.server.ts";
import { type Format, SIZES } from "./photo.ts";
import { newIncoming, photoFile, storePhoto } from "./photos.server.ts";
import { event, photo, tree, user } from "./schema.server.ts";

/** A reason the person who restores can understand. Nothing has been restored. */
export class RestoreError extends Error {}

/**
 * Puts the content of an archive back into an installation that has an account and no tree.
 * Nothing appears before every photo has been checked and written.
 */
export async function restoreArchive(
  { db, dataDir }: { db: Db; dataDir: string },
  file: string,
  onPhoto: (done: number, total: number) => void = () => {},
) {
  const userId = findEmptyAccount(db);
  const zip = await yauzl.openPromise(file, { autoClose: false }).catch(() => {
    throw new RestoreError("Ce fichier n'est pas une archive ZIP complète.");
  });
  const stored: { id: string; format: Format }[] = [];
  try {
    const entries = new Map<string, Entry>();
    for await (const entry of zip.eachEntry()) entries.set(entry.fileName, entry);

    const { trees, events, photos } = await readData(zip, entries.get(DATA_FILE));
    for (const [index, row] of photos.entries()) {
      const name = archivedPhoto(row);
      const entry = entries.get(name);
      if (!entry || entry.uncompressedSize !== row.bytes) throw new RestoreError(`Photo absente ou incomplète : ${name}`);
      const incoming = await newIncoming(dataDir);
      try {
        await extract(zip, entry, incoming);
        const info = await storePhoto(dataDir, row.id, incoming);
        if (info) stored.push({ id: row.id, format: info.format });
        if (info?.format !== row.format) throw new RestoreError(`Photo illisible : ${name}`);
      } finally {
        await rm(incoming, { force: true });
      }
      onPhoto(index + 1, photos.length);
    }

    db.transaction((tx) => {
      findEmptyAccount(tx);
      for (const row of trees) tx.insert(tree).values({ ...row, userId }).run();
      for (const row of events) tx.insert(event).values(row).run();
      for (const row of photos) tx.insert(photo).values(row).run();
    });
    return { trees: trees.length, events: events.length, photos: photos.length };
  } catch (error) {
    for (const place of stored) {
      for (const size of SIZES) await rm(photoFile(dataDir, place, size), { force: true });
    }
    throw error;
  } finally {
    zip.close();
  }
}

function findEmptyAccount(db: Pick<Db, "select">) {
  const accounts = db.select({ id: user.id }).from(user).all();
  if (accounts.length !== 1) throw new RestoreError("Créez d'abord le compte : npm run account -- <adresse e-mail>");
  if (db.select({ id: tree.id }).from(tree).limit(1).get()) {
    throw new RestoreError("Cette installation contient déjà des arbres. Une restauration demande une installation vide.");
  }
  return accounts[0].id;
}

async function readData(zip: ZipFile, entry: Entry | undefined) {
  if (!entry) throw new RestoreError("Cette archive ne vient pas de Nebari.");
  let json: unknown;
  try {
    json = JSON.parse((await buffer(await zip.openReadStreamPromise(entry))).toString("utf8"));
  } catch {
    throw new RestoreError(`${DATA_FILE} est illisible.`);
  }
  const result = archiveSchema.safeParse(json);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new RestoreError(`${DATA_FILE} n'est pas dans un format connu : ${path.join(".")} (${message})`);
  }
  return result.data;
}

/** Writes a file of the archive to the disk and checks that it has not been damaged since the export. */
async function extract(zip: ZipFile, entry: Entry, to: string) {
  let sum = 0;
  await pipeline(
    await zip.openReadStreamPromise(entry),
    async function* (chunks: AsyncIterable<Buffer>) {
      for await (const chunk of chunks) {
        sum = crc32(chunk, sum);
        yield chunk;
      }
    },
    createWriteStream(to, { flush: true }),
  );
  if (sum !== entry.crc32) throw new RestoreError(`Photo abîmée : ${entry.fileName}`);
}
