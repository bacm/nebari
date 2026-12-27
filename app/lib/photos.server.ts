import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import { inspectImage, makePreviews } from "./image.server.ts";
import { DAY } from "./event.ts";
import { FORMATS, type Format, isPastDay, MAX_PHOTO_BYTES, type parsePhoto, type Size } from "./photo.ts";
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

export function photoFile(dataDir: string, { id, format }: { id: string; format: Format }, size: Size) {
  return size === "original"
    ? path.join(dataDir, "photos", "originals", `${id}.${FORMATS[format].extension}`)
    : path.join(dataDir, "photos", "previews", `${id}-${size}.webp`);
}

/** Photos cut short when the server stopped. Only for its start: nothing is being received yet. */
export const clearIncoming = (dataDir: string) =>
  rm(path.join(dataDir, "photos", "incoming"), { recursive: true, force: true });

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

/**
 * A photo chosen for a tree that does not exist yet. It waits outside the gallery, and leaves no
 * trace in the database: abandoning the new tree abandons its photo.
 */
function draftFile(dataDir: string, userId: string, id: string) {
  return path.join(dataDir, "photos", "drafts", userId, id);
}

/** Small and without metadata, so without GPS position: the only copy that may leave the server. */
const reducedFile = (draft: string) => `${draft}.webp`;

export async function receiveDraft(
  dataDir: string,
  userId: string,
  id: string,
  body: ReadableStream<Uint8Array> | null,
) {
  if (!body) throw new Response(null, { status: 400 });
  const draft = draftFile(dataDir, userId, id);
  await mkdir(path.dirname(draft), { recursive: true });
  await clearOldDrafts(path.dirname(draft));
  const incoming = await newIncoming(dataDir);
  try {
    await receive(body, incoming);
    await inTurn(async () => {
      const info = await inspectImage(incoming);
      const previews = info && (await makePreviews(incoming, info, [1024]));
      if (!previews) throw new Response(null, { status: 415 });
      await writeFile(reducedFile(draft), previews[0]);
      await rename(incoming, draft);
    });
  } finally {
    await rm(incoming, { force: true });
  }
}

async function clearOldDrafts(folder: string) {
  for (const name of await readdir(folder)) {
    const file = path.join(folder, name);
    const info = await stat(file).catch(() => null);
    if (info && Date.now() - info.mtimeMs > DAY) await rm(file, { force: true });
  }
}

/** Null when the draft does not exist, or no longer does. */
export const readReducedDraft = (dataDir: string, userId: string, id: string) =>
  readFile(reducedFile(draftFile(dataDir, userId, id))).catch(() => null);

/** False when the photo is neither waiting nor already in the tree: it must be sent again. */
export async function canAdoptDraft({ db, dataDir }: Store, { userId, treeId }: Key, id: string) {
  const waiting = await stat(draftFile(dataDir, userId, id)).catch(() => null);
  if (waiting) return true;
  const row = db.select().from(photo).where(eq(photo.id, id)).get();
  return row?.treeId === treeId;
}

/** Moves a waiting photo to its tree. Does nothing when an earlier attempt already did. */
export async function adoptDraft(store: Store, key: Key, id: string, today: string) {
  const draft = draftFile(store.dataDir, key.userId, id);
  if (!(await stat(draft).catch(() => null))) return;
  const body = Readable.toWeb(createReadStream(draft)) as ReadableStream<Uint8Array>;
  await addPhoto(store, key, id, { body, today });
  await rm(draft, { force: true });
  await rm(reducedFile(draft), { force: true });
}

async function receive(body: ReadableStream<Uint8Array>, to: string) {
  let size = 0;
  await pipeline(
    Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]),
    async function* (chunks: AsyncIterable<Uint8Array>) {
      for await (const chunk of chunks) {
        size += chunk.byteLength;
        if (size > MAX_PHOTO_BYTES) throw new Response(null, { status: 413 });
        yield chunk;
      }
    },
    createWriteStream(to, { flush: true }),
  );
}
