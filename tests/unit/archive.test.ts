import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { afterEach, beforeEach, expect, test } from "vitest";
import yauzl from "yauzl";
import { ZipFile } from "yazl";
import { createArchive, measureArchive } from "~/lib/archive.server";
import { type Db, openDatabase } from "~/lib/db.server";
import { createDesign, updateDesign } from "~/lib/designs.server";
import { EVENT_TYPES, parseEvent } from "~/lib/event";
import { createEvent } from "~/lib/events.server";
import { addPhoto, photoFile } from "~/lib/photos.server";
import { saveMeasures, updateMeasure } from "~/lib/measures.server";
import { restoreArchive } from "~/lib/restore.server";
import { design, event, measure, photo, tree, user } from "~/lib/schema.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree, updateTree } from "~/lib/trees.server";

type Installation = { db: Db; dataDir: string };
let root: string;
let opened: Db[];
let source: Installation;

function install(users = ["me"]): Installation {
  const dataDir = mkdtempSync(path.join(root, "data-"));
  const db = openDatabase(dataDir);
  opened.push(db);
  const now = new Date();
  for (const id of users) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: now, updatedAt: now }).run();
  }
  return { db, dataDir };
}

function addTree({ db }: Installation, userId: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ageKind: "unknown", ...fields })) form.set(name, value);
  const id = randomUUID();
  createTree(db, userId, id, parseTree(readTreeForm(form), 2026).tree!);
  return { userId, treeId: id };
}

async function addSample(to: Installation, key: { userId: string; treeId: string }, name: string) {
  const id = randomUUID();
  const body = new Blob([new Uint8Array(readFileSync(`tests/photos/${name}`))]).stream();
  await addPhoto(to, key, id, { body, today: "2026-05-02" });
  return id;
}

const rows = ({ db }: Installation) => ({
  trees: db.select().from(tree).orderBy(tree.id).all(),
  events: db.select().from(event).orderBy(event.id).all(),
  photos: db.select().from(photo).orderBy(photo.id).all(),
  measures: db.select().from(measure).orderBy(measure.id).all(),
  designs: db.select().from(design).orderBy(design.id).all(),
});

async function exportTo(name: string, from = source) {
  const { stream, size } = await createArchive(from, "me", new Date());
  const content = await buffer(stream);
  expect(content).toHaveLength(size);
  const file = path.join(root, name);
  writeFileSync(file, content);
  return file;
}

async function read(file: string) {
  const zip = await yauzl.openPromise(file, { autoClose: false });
  const files = new Map<string, Buffer>();
  for await (const entry of zip.eachEntry()) {
    files.set(entry.fileName, await buffer(await zip.openReadStreamPromise(entry)));
  }
  zip.close();
  return files;
}

/** The same archive with other content. */
async function alter(file: string, change: (files: Map<string, Buffer>) => void) {
  const files = await read(file);
  change(files);
  const zip = new ZipFile();
  for (const [name, content] of files) zip.addBuffer(content, name);
  zip.end();
  const altered = path.join(root, `${randomUUID()}.zip`);
  writeFileSync(altered, await buffer(zip.outputStream));
  return altered;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "nebari-"));
  opened = [];
  source = install(["me", "other"]);
  addTree(source, "me", { name: "" }); // Added with photos, not named yet.
  const full = addTree(source, "me", {
    name: "Érable « du balcon »",
    species: "Érable du Japon",
    scientificName: "Acer palmatum",
    cultivar: "Deshojo",
    acquiredOn: "2019-03-14",
    origin: "Pépinière",
    price: "45,50",
    location: "Terrasse",
    exposure: "partialShade",
    ageKind: "estimated",
    age: "25",
    currentStyle: "Moyogi",
    targetStyle: "Sokan",
    stages: "ramification",
    container: "bonsaiPot",
    potShape: "oval",
    potLength: "25,5",
    potWidth: "18",
    potHeight: "6",
    potMaterial: "glazed",
    substrate: "akadama",
    potNotes: "Deux tiers d’akadama",
    notes: "Première ligne\nSeconde ligne 🌱",
  });
  updateTree(source.db, "me", full.treeId, { status: "given" });
  addTree(source, "me", { name: "Pin" });
  const photos = [await addSample(source, full, "iphone.heic"), await addSample(source, full, "undated.jpg")];
  for (const type of EVENT_TYPES) {
    const values = { type, occurredAt: "2026-05-02T08:00", customType: "Exposition", description: "a", objective: "" };
    createEvent(source.db, full, randomUUID(), parseEvent(values, new Date("2027-01-01")).event!, photos.splice(0, 1));
  }

  const id = randomUUID();
  const common = { measuredOn: "2026-05-02", method: null };
  saveMeasures(source.db, full, [
    { id, kind: "custom", label: "Longueur du pot", unit: "mm", point: null, value: 25_050, ...common },
    { id: randomUUID(), kind: "height", label: null, unit: "cm", point: null, value: 4200, ...common },
  ]);
  updateMeasure(source.db, full, id, {
    measuredOn: "2026-05-01",
    value: 25_000,
    method: "photo",
    point: "au bord",
    uncertainty: 50,
  });

  const [{ id: photoId }] = source.db.select().from(photo).all();
  const marks = [{ pen: "cut" as const, points: [[0, 10_000], [120, 4500]] as [number, number][] }];
  const drawn = randomUUID();
  createDesign(source.db, full, { id: drawn, photoId, marks }, () => "Futur 1");
  updateDesign(source.db, full, drawn, { name: "Cascade", notes: "Dès l’hiver" });

  const stranger = addTree(source, "other", { name: "Secret" });
  await addSample(source, stranger, "rotated.jpg");
});

afterEach(() => {
  for (const db of opened) db.$client.close();
  rmSync(root, { recursive: true });
});

test("AC-18: the archive holds the data as JSON and the original photos, of this account only", async () => {
  const files = await read(await exportTo("export.zip"));
  const { trees, events, photos } = JSON.parse(files.get("nebari.json")!.toString("utf8"));
  expect(trees.map((row: { name: string }) => row.name)).toEqual(["", "Érable « du balcon »", "Pin"]);
  expect(events).toHaveLength(EVENT_TYPES.length);
  expect(files.get("nebari.json")!.toString("utf8")).not.toContain("Secret");

  expect(photos).toHaveLength(2);
  const [recent, old] = [photos[1].id, photos[0].id];
  expect([...files.keys()]).toEqual([
    "nebari.json",
    `photos/2024-05-12-${old}.heic`,
    `photos/2026-05-02-${recent}.jpg`,
  ]);
  expect(files.get(`photos/2024-05-12-${old}.heic`)).toEqual(readFileSync("tests/photos/iphone.heic"));
  expect(measureArchive(source.db, "me")).toEqual({
    trees: 3,
    events: EVENT_TYPES.length,
    measures: 2,
    designs: 1,
    photos: 2,
    bytes: photos[0].bytes + photos[1].bytes,
  });
  expect(measureArchive(install().db, "me")).toEqual({ trees: 0, events: 0, measures: 0, designs: 0, photos: 0, bytes: 0 });
});

test("AC-18: the size announced is right with hundreds of photos", async () => {
  // Same file for all: only their number matters. exportTo compares the size.
  const [{ id: _, ...row }] = source.db.select().from(photo).all();
  const original = readFileSync(photoFile(source.dataDir, { ...row, id: _ }, "original"));
  for (let i = 0; i < 700; i++) {
    const copy = { ...row, id: randomUUID(), eventId: null };
    source.db.insert(photo).values(copy).run();
    writeFileSync(photoFile(source.dataDir, copy, "original"), original);
  }
  expect(await read(await exportTo("export.zip"))).toHaveProperty("size", 703);
});

test("AC-18: a missing original fails before the download starts", async () => {
  const [lost] = source.db.select().from(photo).all();
  rmSync(photoFile(source.dataDir, lost, "original"));
  await expect(createArchive(source, "me", new Date())).rejects.toThrow("ENOENT");
});

// Compares every column: a column added later and forgotten in the archive fails here.
test("AC-19: an archive restored in an empty installation gives back the same data and photos", async () => {
  const target = install();
  const file = await exportTo("export.zip");
  await restoreArchive(target, file);

  const [before, after] = [rows(source), rows(target)];
  const mine = before.trees.filter((row) => row.userId === "me");
  expect(after.trees).toEqual(mine);
  expect(after.events).toEqual(before.events);
  expect(after.measures).toEqual(before.measures);
  expect(after.measures).toHaveLength(2);
  expect(after.designs).toEqual(before.designs);
  expect(after.designs).toHaveLength(1);
  expect(after.photos).toEqual(before.photos.filter((row) => mine.some(({ id }) => id === row.treeId)));
  for (const row of after.photos) {
    for (const size of ["original", "miniature", "ecran"] as const) {
      expect(readFileSync(photoFile(target.dataDir, row, size))).toEqual(
        readFileSync(photoFile(source.dataDir, row, size)),
      );
    }
  }
});

test("AC-19: a restoration never mixes with existing trees, and needs the account", async () => {
  const file = await exportTo("export.zip");
  await expect(restoreArchive(install([]), file)).rejects.toThrow("Créez d'abord le compte");
  const used = install();
  addTree(used, "me", { name: "Pin" });
  await expect(restoreArchive(used, file)).rejects.toThrow("contient déjà des arbres");
  expect(rows(used).trees).toHaveLength(1);
});

test("AC-19: two restorations at once do not harm each other", async () => {
  const file = await exportTo("export.zip");
  const target = install();
  const [first, second] = await Promise.allSettled([restoreArchive(target, file), restoreArchive(target, file)]);
  expect(first.status).toBe("fulfilled");
  expect(second).toMatchObject({ reason: { message: "Une autre restauration est en cours." } });
  for (const row of rows(target).photos) expect(existsSync(photoFile(target.dataDir, row, "original"))).toBe(true);
});

test("AC-31: an archive of the first version, which had no measures, is still restored", async () => {
  const file = await alter(await exportTo("export.zip"), (files) => {
    const { measures: _, designs: __, ...data } = JSON.parse(files.get("nebari.json")!.toString("utf8"));
    files.set("nebari.json", Buffer.from(JSON.stringify({ ...data, version: 1 })));
  });
  const target = install();
  await restoreArchive(target, file);
  expect(rows(target).events).toEqual(rows(source).events);
  expect(rows(target).measures).toEqual([]);
});

test("AC-39: an archive of the second version, which had no designs, is still restored", async () => {
  const file = await alter(await exportTo("export.zip"), (files) => {
    const { designs: _, ...data } = JSON.parse(files.get("nebari.json")!.toString("utf8"));
    files.set("nebari.json", Buffer.from(JSON.stringify({ ...data, version: 2 })));
  });
  const target = install();
  await restoreArchive(target, file);
  expect(rows(target).measures).toEqual(rows(source).measures);
  expect(rows(target).designs).toEqual([]);
});

test("AC-46: an archive of the third version, which had no pots, is still restored", async () => {
  const file = await alter(await exportTo("export.zip"), (files) => {
    const data = JSON.parse(files.get("nebari.json")!.toString("utf8"));
    const pot = ["container", "potShape", "potLength", "potWidth", "potHeight", "potMaterial", "substrate", "potNotes"];
    for (const row of data.trees) for (const name of pot) delete row[name];
    files.set("nebari.json", Buffer.from(JSON.stringify({ ...data, version: 3 })));
  });
  const target = install();
  await restoreArchive(target, file);
  expect(rows(target).designs).toEqual(rows(source).designs);
  for (const row of rows(target).trees) expect(row).toMatchObject({ container: null, potLength: null, substrate: [] });
});

test("AC-19: a damaged archive restores nothing", async () => {
  const file = await exportTo("export.zip");
  const photoName = (files: Map<string, Buffer>) => [...files.keys()].findLast((name) => name.endsWith(".jpg"))!;
  const editData = (change: (data: any) => void) => (files: Map<string, Buffer>) => {
    const data = JSON.parse(files.get("nebari.json")!.toString("utf8"));
    change(data);
    files.set("nebari.json", Buffer.from(JSON.stringify(data)));
  };

  const cut = path.join(root, "cut.zip");
  writeFileSync(cut, readFileSync(file).subarray(0, -500));
  const flipped = path.join(root, "flipped.zip");
  const bytes = readFileSync(file);
  const at = bytes.indexOf(readFileSync("tests/photos/undated.jpg")) + 3000;
  bytes[at] ^= 0xff;
  writeFileSync(flipped, bytes);

  // A price that changes is still valid JSON.
  const price = path.join(root, "price.zip");
  const other = readFileSync(file);
  other.write("9", other.indexOf('"priceCents": 4550') + '"priceCents": '.length);
  writeFileSync(price, other);

  const cases: [string, string][] = [
    [price, "illisible"],
    [cut, "pas une archive ZIP complète"],
    [flipped, "Photo abîmée"],
    [await alter(file, (files) => files.delete("nebari.json")), "ne vient pas de Nebari"],
    [await alter(file, (files) => files.set("nebari.json", Buffer.from("{"))), "illisible"],
    [await alter(file, (files) => files.delete(photoName(files))), "Photo absente"],
    [await alter(file, editData((data) => (data.version = 5))), "version"],
    [await alter(file, editData((data) => (data.photos[0].id = "../../nebari"))), "photos.0.id"],
    [await alter(file, editData((data) => (data.trees = []))), "FOREIGN KEY"],
  ];
  for (const [damaged, message] of cases) {
    const target = install();
    await expect(restoreArchive(target, damaged), message).rejects.toThrow(message);
    expect(rows(target)).toEqual({ trees: [], events: [], photos: [], measures: [], designs: [] });
    const originals = path.join(target.dataDir, "photos", "originals");
    if (existsSync(originals)) expect(readdirSync(originals)).toEqual([]);
  }
});
