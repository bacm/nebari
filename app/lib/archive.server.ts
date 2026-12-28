import { createReadStream, type ReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";
import { asc, count, eq, sum } from "drizzle-orm";
import { ZipFile } from "yazl";
import { z } from "zod";
import type { Db } from "./db.server.ts";
import { marksSchema } from "./design.ts";
import { EVENT_TYPES } from "./event.ts";
import { KINDS, METHODS, UNITS } from "./measure.ts";
import { FORMATS, type Format, VIEWS } from "./photo.ts";
import { photoFile } from "./photos.server.ts";
import { design, event, measure, photo, tree } from "./schema.server.ts";
import { AGE_KINDS, CONTAINERS, EXPOSURES, MATERIALS, POT_SHAPES, STAGES, STATUSES, SUBSTRATES } from "./tree.ts";

/** Name of the data file in the archive. */
export const DATA_FILE = "nebari.json";

const text = z.string().nullable();
const timestamps = {
  createdAt: z.iso.datetime().transform((value) => new Date(value)),
  updatedAt: z.iso.datetime().transform((value) => new Date(value)),
};

const NO_POT = {
  container: null,
  potShape: null,
  potLength: null,
  potWidth: null,
  potHeight: null,
  potMaterial: null,
  substrate: [],
  potNotes: null,
};

/** Version 1 is the one of Nebari v0.1, which had no measures. Version 2 had no designs, version 3 no pots. */
function upgrade(content: unknown) {
  if (typeof content !== "object" || content === null || !("version" in content)) return content;
  if (content.version !== 1 && content.version !== 2 && content.version !== 3) return content;
  const trees = "trees" in content && Array.isArray(content.trees) ? content.trees : [];
  return {
    ...(content.version === 1 && { measures: [] }),
    ...(content.version < 3 && { designs: [] }),
    ...content,
    trees: trees.map((row) => ({ ...NO_POT, ...row })),
    version: 4,
  };
}

/**
 * The content of nebari.json. An archive must stay readable for decades: after a change of
 * format, increase `version` and keep reading the older ones.
 */
const currentSchema = z.strictObject({
  format: z.literal("nebari"),
  version: z.literal(4),
  exportedAt: z.iso.datetime(),
  trees: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      species: text,
      scientificName: text,
      cultivar: text,
      acquiredOn: z.iso.date().nullable(),
      origin: text,
      priceCents: z.int().nullable(),
      location: text,
      exposure: z.enum(EXPOSURES).nullable(),
      container: z.enum(CONTAINERS).nullable(),
      potShape: z.enum(POT_SHAPES).nullable(),
      potLength: z.int().nullable(),
      potWidth: z.int().nullable(),
      potHeight: z.int().nullable(),
      potMaterial: z.enum(MATERIALS).nullable(),
      substrate: z.array(z.enum(SUBSTRATES)),
      potNotes: text,
      ageKind: z.enum(AGE_KINDS),
      birthYear: z.int().nullable(),
      currentStyle: text,
      targetStyle: text,
      stages: z.array(z.enum(STAGES)),
      notes: text,
      status: z.enum(STATUSES),
      ...timestamps,
    }),
  ),
  events: z.array(
    z.strictObject({
      id: z.uuid(),
      treeId: z.uuid(),
      occurredAt: z.iso.datetime({ local: true }),
      type: z.enum(EVENT_TYPES),
      customType: text,
      description: text,
      objective: text,
      ...timestamps,
    }),
  ),
  photos: z.array(
    z.strictObject({
      id: z.uuid(),
      treeId: z.uuid(),
      eventId: z.uuid().nullable(),
      takenOn: z.iso.date(),
      dateAssumed: z.boolean(),
      view: z.enum(VIEWS).nullable(),
      format: z.enum(Object.keys(FORMATS) as [Format]),
      bytes: z.int(),
      ...timestamps,
    }),
  ),
  measures: z.array(
    z.strictObject({
      id: z.uuid(),
      treeId: z.uuid(),
      measuredOn: z.iso.date(),
      kind: z.enum(KINDS),
      label: text,
      unit: z.enum(UNITS),
      value: z.int(),
      uncertainty: z.int().nullable(),
      method: z.enum(METHODS).nullable(),
      point: text,
      ...timestamps,
    }),
  ),
  designs: z.array(
    z.strictObject({
      id: z.uuid(),
      treeId: z.uuid(),
      photoId: z.uuid(),
      name: z.string(),
      notes: text,
      marks: marksSchema,
      ...timestamps,
    }),
  ),
});

export const archiveSchema = z.preprocess(upgrade, currentSchema);

/** Where the original of a photo is in the archive. Its name says when it was taken. */
export const archivedPhoto = ({ id, takenOn, format }: { id: string; takenOn: string; format: Format }) =>
  `photos/${takenOn}-${id}.${FORMATS[format].extension}`;

/** What an archive of this account would hold. */
export function measureArchive(db: Db, userId: string) {
  const trees = db.select({ n: count() }).from(tree).where(eq(tree.userId, userId)).get()!;
  const events = db
    .select({ n: count() })
    .from(event)
    .innerJoin(tree, eq(tree.id, event.treeId))
    .where(eq(tree.userId, userId))
    .get()!;
  const photos = db
    .select({ n: count(), bytes: sum(photo.bytes).mapWith(Number) })
    .from(photo)
    .innerJoin(tree, eq(tree.id, photo.treeId))
    .where(eq(tree.userId, userId))
    .get()!;
  const measures = db
    .select({ n: count() })
    .from(measure)
    .innerJoin(tree, eq(tree.id, measure.treeId))
    .where(eq(tree.userId, userId))
    .get()!;
  const designs = db
    .select({ n: count() })
    .from(design)
    .innerJoin(tree, eq(tree.id, design.treeId))
    .where(eq(tree.userId, userId))
    .get()!;
  return {
    trees: trees.n,
    events: events.n,
    measures: measures.n,
    designs: designs.n,
    photos: photos.n,
    bytes: photos.bytes ?? 0,
  };
}

/** Everything of this account, read at once so that it is consistent. */
function readAccount(db: Db, userId: string) {
  return db.transaction((tx) => ({
    trees: tx
      .select()
      .from(tree)
      .where(eq(tree.userId, userId))
      .orderBy(asc(tree.createdAt))
      .all()
      .map(({ userId: _, ...row }) => row),
    events: tx
      .select({ row: event })
      .from(event)
      .innerJoin(tree, eq(tree.id, event.treeId))
      .where(eq(tree.userId, userId))
      .orderBy(asc(event.occurredAt), asc(event.createdAt))
      .all()
      .map(({ row }) => row),
    photos: tx
      .select({ row: photo })
      .from(photo)
      .innerJoin(tree, eq(tree.id, photo.treeId))
      .where(eq(tree.userId, userId))
      .orderBy(asc(photo.takenOn), asc(photo.createdAt))
      .all()
      .map(({ row }) => row),
    measures: tx
      .select({ row: measure })
      .from(measure)
      .innerJoin(tree, eq(tree.id, measure.treeId))
      .where(eq(tree.userId, userId))
      .orderBy(asc(measure.measuredOn), asc(measure.createdAt))
      .all()
      .map(({ row }) => row),
    designs: tx
      .select({ row: design })
      .from(design)
      .innerJoin(tree, eq(tree.id, design.treeId))
      .where(eq(tree.userId, userId))
      .orderBy(asc(design.createdAt))
      .all()
      .map(({ row }) => row),
  }));
}

/**
 * A ZIP file with the data as JSON and the original photos, sent as it is made.
 * Its size is known from the start, so the phone can show the progress and notice a cut.
 */
export async function createArchive({ db, dataDir }: { db: Db; dataDir: string }, userId: string, now: Date) {
  const account = readAccount(db, userId);
  // Checked before the first byte: afterwards, an error could only cut the download.
  for (const row of account.photos) {
    const { size } = await stat(photoFile(dataDir, row, "original"));
    if (size !== row.bytes) throw new Error(`The original of photo ${row.id} has changed size.`);
  }

  const zip = new ZipFile();
  const stream = zip.outputStream as Readable;
  zip.on("error", (error) => stream.destroy(error));
  let current: ReadStream | undefined;
  stream.once("close", () => current?.destroy()); // The download may be abandoned in the middle of a photo.

  const content = { format: "nebari", version: 4, exportedAt: now, ...account };
  // Photos are already compressed, and only a ZIP without compression has a known size.
  const options = { mtime: now, compress: false };
  zip.addBuffer(Buffer.from(JSON.stringify(content, null, 2)), DATA_FILE, options);
  for (const row of account.photos) {
    zip.addReadStreamLazy(archivedPhoto(row), { ...options, mtime: row.createdAt, size: row.bytes }, (send) => {
      // Without this, an abandoned download would still read every photo.
      if (stream.destroyed) return;
      current = createReadStream(photoFile(dataDir, row, "original"));
      current.on("error", (error) => stream.destroy(error));
      send(null, current);
    });
  }
  const size = await new Promise<number>((resolve) => {
    // From about 575 photos, yazl 3.3.1 announces 76 bytes too many unless it is told to use ZIP64.
    const forceZip64Format = account.photos.length > 500;
    // The types forget that the size is given to this function.
    zip.end({ forceZip64Format, comment: "" }, resolve as () => void);
  });
  return { stream, size };
}
