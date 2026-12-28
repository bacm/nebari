import { and, desc, eq } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import { asDate, type EventType, type parseEvent } from "./event.ts";
import { photosByEvent, setEventPhotos } from "./photos.server.ts";
import { event } from "./schema.server.ts";
import { longDate } from "./tree.ts";
import { getTree } from "./trees.server.ts";

type EventInput = NonNullable<ReturnType<typeof parseEvent>["event"]>;
type Key = { userId: string; treeId: string };

const ofTree = (treeId: string, eventId: string) => and(eq(event.id, eventId), eq(event.treeId, treeId));

/** Latest first. Reads one more than the limit to tell whether older events remain. */
export function listEvents(
  db: Db,
  { userId, treeId }: Key,
  { type, limit }: { type?: EventType; limit: number },
) {
  getTree(db, userId, treeId);
  const rows = db
    .select()
    .from(event)
    .where(and(eq(event.treeId, treeId), type && eq(event.type, type)))
    .orderBy(desc(event.occurredAt), desc(event.createdAt))
    .limit(limit + 1)
    .all();
  const photos = photosByEvent(db, treeId);
  const events = rows.slice(0, limit).map((row) => ({
    ...toView(row),
    photoIds: (photos.get(row.id) ?? []).map((photo) => photo.id),
  }));
  return { events, hasMore: rows.length > limit };
}

/** The day of the last repotting in the journal, written out. */
export function lastRepotting(db: Db, key: Key) {
  const [last] = listEvents(db, key, { type: "repotting", limit: 1 }).events;
  return last ? longDate(last.occurredAt.slice(0, 10)) : null;
}

const dateFormat = new Intl.DateTimeFormat("fr", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });

function toView({ id, type, customType, description, objective, occurredAt }: typeof event.$inferSelect) {
  return { id, type, customType, description, objective, occurredAt, date: dateFormat.format(asDate(occurredAt)) };
}

export type EventView = ReturnType<typeof listEvents>["events"][number];

export function getEvent(db: Db, { userId, treeId }: Key, eventId: string) {
  getTree(db, userId, treeId);
  const row = db.select().from(event).where(ofTree(treeId, eventId)).get();
  if (!row) throw new Response(null, { status: 404 });
  return row;
}

/** Saving the same identifier again replaces the first attempt: see draft.server.ts. */
export function createEvent(
  db: Db,
  { userId, treeId }: Key,
  id: string,
  input: EventInput,
  photoIds?: string[],
) {
  getTree(db, userId, treeId);
  const now = new Date();
  db.transaction((tx) => {
    const { changes } = tx
      .insert(event)
      .values({ ...input, id, treeId, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: event.id,
        set: { ...input, updatedAt: now },
        setWhere: eq(event.treeId, treeId),
      })
      .run();
    if (changes === 0) throw new Response(null, { status: 404 });
    if (photoIds) setEventPhotos(tx, treeId, id, photoIds);
  });
}

export function updateEvent(db: Db, key: Key, eventId: string, input: EventInput, photoIds?: string[]) {
  getEvent(db, key, eventId);
  db.transaction((tx) => {
    tx.update(event)
      .set({ ...input, updatedAt: new Date() })
      .where(ofTree(key.treeId, eventId))
      .run();
    if (photoIds) setEventPhotos(tx, key.treeId, eventId, photoIds);
  });
}

export function deleteEvent(db: Db, key: Key, eventId: string) {
  getEvent(db, key, eventId);
  db.delete(event).where(ofTree(key.treeId, eventId)).run();
}
