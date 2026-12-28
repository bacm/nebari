import { and, desc, eq } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import { growth, isEstimate, KINDS, type parseMeasure, type parseSession, subjectKey } from "./measure.ts";
import { measure } from "./schema.server.ts";
import { longDate } from "./tree.ts";
import { getTree } from "./trees.server.ts";

type Key = { userId: string; treeId: string };

const ofTree = (treeId: string, id: string) => and(eq(measure.id, id), eq(measure.treeId, treeId));
const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

function toReading({ id, measuredOn, value, uncertainty, method }: typeof measure.$inferSelect) {
  return { id, measuredOn, date: longDate(measuredOn), value, uncertainty, method, estimated: isEstimate(method) };
}

/** Everything followed on a tree: one series by subject, each with its readings, latest first. */
export function listSeries(db: Db, { userId, treeId }: Key) {
  getTree(db, userId, treeId);
  const rows = db
    .select()
    .from(measure)
    .where(eq(measure.treeId, treeId))
    .orderBy(desc(measure.measuredOn), desc(measure.createdAt))
    .all();
  return [...Map.groupBy(rows, subjectKey)]
    .map(([key, group]) => {
      const { kind, label, unit, point } = group[0];
      const readings = group.map(toReading);
      return { key, kind, label, unit, point, readings, growth: growth(readings.at(-1)!, readings[0]) };
    })
    .sort(
      (a, b) =>
        KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) ||
        collator.compare(a.label ?? "", b.label ?? "") ||
        collator.compare(a.point ?? "", b.point ?? ""),
    );
}

export type Series = ReturnType<typeof listSeries>[number];

export function getMeasure(db: Db, { userId, treeId }: Key, id: string) {
  getTree(db, userId, treeId);
  const row = db.select().from(measure).where(ofTree(treeId, id)).get();
  if (!row) throw new Response(null, { status: 404 });
  return row;
}

/** Saving the same identifiers again replaces the first attempt: see draft.server.ts. */
export function saveMeasures(
  db: Db,
  { userId, treeId }: Key,
  measures: NonNullable<ReturnType<typeof parseSession>["measures"]>,
) {
  getTree(db, userId, treeId);
  const now = new Date();
  db.transaction((tx) => {
    for (const { id, ...input } of measures) {
      const { changes } = tx
        .insert(measure)
        .values({ ...input, id, treeId, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: measure.id,
          set: { ...input, updatedAt: now },
          setWhere: eq(measure.treeId, treeId),
        })
        .run();
      if (changes === 0) throw new Response(null, { status: 404 });
    }
  });
}

export function updateMeasure(
  db: Db,
  key: Key,
  id: string,
  input: NonNullable<ReturnType<typeof parseMeasure>["measure"]>,
) {
  getMeasure(db, key, id);
  db.update(measure)
    .set({ ...input, updatedAt: new Date() })
    .where(ofTree(key.treeId, id))
    .run();
}

export function deleteMeasure(db: Db, key: Key, id: string) {
  getMeasure(db, key, id);
  db.delete(measure).where(ofTree(key.treeId, id)).run();
}
