import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { buffer } from "node:stream/consumers";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { crc32 } from "node:zlib";
import Database from "better-sqlite3";
import yauzl, { type Entry, type ZipFile } from "yauzl";
import { archivedPhoto, archiveSchema, DATA_FILE } from "./archive.server.ts";
import type { Db } from "./db.server.ts";
import { type Format, SIZES } from "./photo.ts";
import { newIncoming, photoFile, storePhoto } from "./photos.server.ts";
import { design, event, measure, photo, tree, user } from "./schema.server.ts";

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
  const unlock = lock(dataDir);
  try {
    return await restore({ db, dataDir }, file, onPhoto);
  } finally {
    unlock();
  }
}

/** Two restorations at once would write, then clean up, the same files. SQLite frees the lock if this process dies. */
function lock(dataDir: string) {
  const guard = new Database(path.join(dataDir, "restore.lock"), { timeout: 0 });
  try {
    guard.exec("BEGIN EXCLUSIVE");
  } catch {
    guard.close();
    throw new RestoreError("Une autre restauration est en cours.");
  }
  return () => guard.close();
}

async function restore(
  { db, dataDir }: { db: Db; dataDir: string },
  file: string,
  onPhoto: (done: number, total: number) => void,
) {
  const userId = findEmptyAccount(db);
  const zip = await yauzl.openPromise(file, { autoClose: false }).catch(() => {
    throw new RestoreError("Ce fichier n'est pas une archive ZIP complète.");
  });
  const stored: { id: string; format: Format }[] = [];
  try {
    const entries = new Map<string, Entry>();
    for await (const entry of zip.eachEntry()) entries.set(entry.fileName, entry);

    const { trees, events, photos, measures, designs } = await readData(zip, entries.get(DATA_FILE));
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
      for (const row of measures) tx.insert(measure).values(row).run();
      for (const row of designs) tx.insert(design).values(row).run();
    });
    return {
      trees: trees.length,
      events: events.length,
      measures: measures.length,
      designs: designs.length,
      photos: photos.length,
    };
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
    const content = await buffer(await zip.openReadStreamPromise(entry));
    if (crc32(content) !== entry.crc32) throw new Error("Damaged");
    json = JSON.parse(content.toString("utf8"));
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
