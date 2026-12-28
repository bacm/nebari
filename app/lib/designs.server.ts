import { and, asc, eq } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import type { Mark, parseDesign } from "./design.ts";
import { readRatio } from "./image.server.ts";
import { getPhoto, listPhotos, photoFile } from "./photos.server.ts";
import { design, photo } from "./schema.server.ts";
import { longDate } from "./tree.ts";
import { getTree } from "./trees.server.ts";

type Key = { userId: string; treeId: string };
type Store = { db: Db; dataDir: string };

const ofTree = (treeId: string, id: string) => and(eq(design.id, id), eq(design.treeId, treeId));

/** The shape of a photo, needed to draw on it before it is loaded. */
export const photoRatio = (dataDir: string, row: Parameters<typeof photoFile>[1]) =>
  readRatio(photoFile(dataDir, row, "ecran"));

/** Every future drawn for a tree, in the order they were created. */
export async function listDesigns({ db, dataDir }: Store, { userId, treeId }: Key) {
  getTree(db, userId, treeId);
  const rows = db
    .select({ design, photo })
    .from(design)
    .innerJoin(photo, eq(photo.id, design.photoId))
    .where(eq(design.treeId, treeId))
    .orderBy(asc(design.createdAt))
    .all();
  return Promise.all(
    rows.map(async ({ design: { id, name, notes, marks, photoId }, photo }) => ({
      id,
      name,
      notes,
      marks,
      photoId,
      photoDate: longDate(photo.takenOn),
      // One missing file must not close the whole sheet of the tree.
      ratio: await photoRatio(dataDir, photo).catch(() => 3 / 4),
    })),
  );
}

export type DesignView = Awaited<ReturnType<typeof listDesigns>>[number];

export function getDesign(db: Db, { userId, treeId }: Key, id: string) {
  getTree(db, userId, treeId);
  const row = db.select().from(design).where(ofTree(treeId, id)).get();
  if (!row) throw new Response(null, { status: 404 });
  return row;
}

/** The photo must have been checked. */
export const hasDesigns = (db: Db, photoId: string) =>
  db.select({ id: design.id }).from(design).where(eq(design.photoId, photoId)).limit(1).get() !== undefined;

/** The latest photo of the front, where a tree is designed, or else the latest one. */
export function photoToDrawOn(db: Db, key: Key) {
  const photos = listPhotos(db, key);
  return photos.find(({ view }) => view === "front") ?? photos.at(0);
}

/** Saving the same identifier again replaces the first attempt: see draft.server.ts. */
export function createDesign(
  db: Db,
  key: Key,
  { id, photoId, marks }: { id: string; photoId: string; marks: Mark[] },
  nameOf: (number: number) => string,
) {
  getPhoto(db, key, photoId);
  const names = db.select({ name: design.name }).from(design).where(eq(design.treeId, key.treeId)).all();
  let number = 1;
  while (names.some(({ name }) => name === nameOf(number))) number++;
  const now = new Date();
  const { changes } = db
    .insert(design)
    .values({ id, treeId: key.treeId, photoId, marks, name: nameOf(number), createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: design.id, set: { marks, updatedAt: now }, setWhere: ofTree(key.treeId, id) })
    .run();
  if (changes === 0) throw new Response(null, { status: 404 });
}

export function updateDesign(
  db: Db,
  key: Key,
  id: string,
  changes: { marks: Mark[] } | NonNullable<ReturnType<typeof parseDesign>["design"]>,
) {
  getDesign(db, key, id);
  db.update(design)
    .set({ ...changes, updatedAt: new Date() })
    .where(ofTree(key.treeId, id))
    .run();
}

export function deleteDesign(db: Db, key: Key, id: string) {
  getDesign(db, key, id);
  db.delete(design).where(ofTree(key.treeId, id)).run();
}
