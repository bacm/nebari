import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test } from "vitest";
import { type Db, openDatabase } from "~/lib/db.server";
import { parseEvent } from "~/lib/event";
import { createEvent, deleteEvent, listEvents, updateEvent } from "~/lib/events.server";
import { MAX_PHOTO_BYTES, parsePhoto } from "~/lib/photo";
import {
  addPhoto,
  adoptDraft,
  canAdoptDraft,
  getPhoto,
  listCovers,
  listPhotos,
  photoFile,
  readReducedDraft,
  receiveDraft,
  updatePhoto,
} from "~/lib/photos.server";
import { user } from "~/lib/schema.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";

let dataDir: string;
let db: Db;
let mine: { userId: string; treeId: string };

const sample = (name: string) => readFileSync(`tests/photos/${name}`);
const today = new Date().toISOString().slice(0, 10);
const status = (code: number) => expect.objectContaining({ status: code });

function addTree(userId: string) {
  const form = new FormData();
  form.set("name", "Pin");
  form.set("ageKind", "unknown");
  const id = randomUUID();
  createTree(db, userId, id, parseTree(readTreeForm(form), 2026).tree!);
  return id;
}

async function send(content: Buffer, { id = randomUUID(), key = mine, day = today } = {}) {
  const body = new Blob([new Uint8Array(content)]).stream();
  await addPhoto({ db, dataDir }, key, id, { body, today: day });
  return id;
}

const stored = (id: string, size: "miniature" | "ecran" | "original") =>
  photoFile(dataDir, getPhoto(db, mine, id), size);

beforeEach(() => {
  dataDir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dataDir);
  const now = new Date();
  for (const id of ["me", "other"]) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: now, updatedAt: now }).run();
  }
  mine = { userId: "me", treeId: addTree("me") };
});

afterEach(() => {
  // Whatever happened, nothing half received is left behind.
  const incoming = path.join(dataDir, "photos", "incoming");
  if (existsSync(incoming)) expect(readdirSync(incoming)).toEqual([]);
  db.$client.close();
  rmSync(dataDir, { recursive: true });
});

test.each([
  ["iphone.heic", "2024-05-12"],
  ["rotated.jpg", "2023-10-01"],
])("AC-14, AC-15, AC-16: %s is kept as received, dated, and shown upright without metadata", async (name, day) => {
  const id = await send(sample(name));

  expect(readFileSync(stored(id, "original"))).toEqual(sample(name));
  expect(getPhoto(db, mine, id)).toMatchObject({ takenOn: day, dateAssumed: false, view: null });

  const screen = await sharp(stored(id, "ecran")).metadata();
  expect(screen).toMatchObject({ format: "webp", width: 600, height: 800 });
  // The position is among the metadata of both samples.
  expect(screen.exif).toBeUndefined();
  expect(await sharp(stored(id, "miniature")).metadata()).toMatchObject({ width: 360, height: 480 });

  // The red corner: at the top left once upright, and still pure red in the colours of the web.
  const corner = await sharp(stored(id, "ecran")).extract({ left: 20, top: 20, width: 20, height: 20 }).toBuffer();
  const [red, green, blue] = (await sharp(corner).stats()).channels.map((channel) => channel.mean);
  expect(red).toBeGreaterThan(245);
  expect(green).toBeLessThan(15);
  expect(blue).toBeLessThan(15);
});

test("AC-16: without a date in the file, the day of the phone is used until corrected", async () => {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const id = await send(sample("undated.jpg"), { day: yesterday });
  expect(getPhoto(db, mine, id)).toMatchObject({ takenOn: yesterday, dateAssumed: true });
  // A phone that says anything else is not believed.
  const other = await send(sample("undated.jpg"), { day: "not a day" });
  expect(getPhoto(db, mine, other).takenOn).toBe(today);

  updatePhoto(db, mine, id, parsePhoto({ takenOn: "2019-04-02", view: "nebari" }, new Date()).photo!);
  expect(getPhoto(db, mine, id)).toMatchObject({ takenOn: "2019-04-02", dateAssumed: false, view: "nebari" });
});

test("AC-16: a date in the future or that does not exist is refused", () => {
  const errors = (takenOn: string) => parsePhoto({ takenOn, view: "" }, new Date("2026-05-01T12:00Z")).errors;
  expect(errors("2026-05-02")).toBeUndefined(); // Already tomorrow in New Zealand.
  expect(errors("2026-05-03")).toEqual({ takenOn: "future" });
  expect(errors("2025-02-30")).toEqual({ takenOn: "invalidDate" });
  expect(errors("")).toEqual({ takenOn: "invalidDate" });
});

test("sending the same photo again after a lost answer adds it once", async () => {
  const id = randomUUID();
  await Promise.all([send(sample("undated.jpg"), { id }), send(sample("undated.jpg"), { id })]);
  expect(listPhotos(db, mine)).toHaveLength(1);

  // Nor can another tree take over its file.
  const elsewhere = { userId: "other", treeId: addTree("other") };
  await expect(send(sample("rotated.jpg"), { id, key: elsewhere })).rejects.toEqual(status(404));
  expect(readFileSync(stored(id, "original"))).toEqual(sample("undated.jpg"));
});

test("what is not a photo, is cut short or is too large is refused and leaves nothing", async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
  await expect(send(Buffer.from(svg))).rejects.toEqual(status(415));
  await expect(send(Buffer.from(""))).rejects.toEqual(status(415));
  await expect(send(sample("rotated.jpg").subarray(0, 7000))).rejects.toEqual(status(415));
  await expect(send(sample("iphone.heic").subarray(0, 3000))).rejects.toEqual(status(415));
  await expect(send(Buffer.alloc(MAX_PHOTO_BYTES + 1))).rejects.toEqual(status(413));
  expect(listPhotos(db, mine)).toEqual([]);
  expect(readdirSync(path.join(dataDir, "photos", "originals"))).toEqual([]);
  // A refusal does not block the next photo.
  await send(sample("undated.jpg"));
});

test("AC-07, AC-17: the gallery goes from latest to oldest, and the latest stands for the tree", async () => {
  const old = await send(sample("rotated.jpg"));
  const recent = await send(sample("undated.jpg"));
  const middle = await send(sample("iphone.heic"));
  expect(listPhotos(db, mine).map(({ id }) => id)).toEqual([recent, middle, old]);
  expect(listPhotos(db, mine, 2)).toHaveLength(2);
  expect(listCovers(db, "me")).toEqual(new Map([[mine.treeId, recent]]));
  expect(listCovers(db, "other")).toEqual(new Map());
});

test("AC-11: an event has photos, and they stay in the gallery without it", async () => {
  const [first, second] = [await send(sample("rotated.jpg")), await send(sample("iphone.heic"))];
  const { event } = parseEvent(
    { type: "wiring", occurredAt: "2026-05-02T08:00", customType: "", description: "", objective: "" },
    new Date("2027-01-01"),
  );
  const [eventId, otherId] = [randomUUID(), randomUUID()];
  const photoIds = () => Object.fromEntries(listEvents(db, mine, { limit: 9 }).events.map((e) => [e.id, e.photoIds]));

  createEvent(db, mine, eventId, event!, [first, second]);
  // A photo already used by an event is not taken away from it.
  createEvent(db, mine, otherId, event!, [first]);
  expect(photoIds()).toEqual({ [eventId]: [first, second], [otherId]: [] });

  updateEvent(db, mine, eventId, event!, [second]);
  expect(photoIds()[eventId]).toEqual([second]);

  deleteEvent(db, mine, eventId);
  expect(listPhotos(db, mine)).toHaveLength(2);

  // Photos of another tree are ignored.
  const elsewhere = { userId: "other", treeId: addTree("other") };
  createEvent(db, elsewhere, randomUUID(), event!, [first]);
  expect(listEvents(db, elsewhere, { limit: 9 }).events[0].photoIds).toEqual([]);
});

test("AC-01: photos are out of reach for another user or through another tree", async () => {
  const id = await send(sample("undated.jpg"));
  const change = parsePhoto({ takenOn: "2020-01-01", view: "" }, new Date()).photo!;
  for (const key of [
    { userId: "other", treeId: mine.treeId },
    { userId: "other", treeId: addTree("other") },
    { userId: "me", treeId: addTree("me") },
  ]) {
    expect(() => getPhoto(db, key, id)).toThrow(status(404));
    expect(() => updatePhoto(db, key, id, change)).toThrow(status(404));
  }
  const stranger = { userId: "other", treeId: mine.treeId };
  expect(() => listPhotos(db, stranger)).toThrow(status(404));
  await expect(send(sample("undated.jpg"), { key: stranger })).rejects.toEqual(status(404));
});

test("AC-15, AC-20: the photo of a new tree waits, then joins the tree untouched", async () => {
  const id = randomUUID();
  const store = { db, dataDir };
  const file = sample("iphone.heic");
  await receiveDraft(dataDir, "me", id, new Blob([new Uint8Array(file)]).stream());
  expect(listPhotos(db, mine)).toEqual([]);
  expect((await sharp((await readReducedDraft(dataDir, "me", id))!).metadata()).exif).toBeUndefined();

  // Nobody else can see it or take it.
  const theirs = { userId: "other", treeId: addTree("other") };
  expect(await readReducedDraft(dataDir, "other", id)).toBeNull();
  expect(await canAdoptDraft(store, theirs, id)).toBe(false);

  expect(await canAdoptDraft(store, mine, id)).toBe(true);
  await adoptDraft(store, mine, id, today);
  expect(readFileSync(stored(id, "original")).equals(file)).toBe(true);
  expect(readdirSync(path.join(dataDir, "photos", "drafts", "me"))).toEqual([]);

  // The same request again, after a lost answer.
  expect(await canAdoptDraft(store, mine, id)).toBe(true);
  await adoptDraft(store, mine, id, today);
  expect(listPhotos(db, mine)).toHaveLength(1);
  expect(await canAdoptDraft(store, theirs, id)).toBe(false);
  expect(await canAdoptDraft(store, mine, randomUUID())).toBe(false);
});

test("AC-20: a file that is not a photo is refused, and abandoned photos do not pile up", async () => {
  const draft = (content: Buffer) => receiveDraft(dataDir, "me", randomUUID(), new Blob([new Uint8Array(content)]).stream());
  const folder = path.join(dataDir, "photos", "drafts", "me");
  await expect(draft(Buffer.from("texte"))).rejects.toEqual(status(415));
  expect(readdirSync(folder)).toEqual([]);

  await draft(sample("undated.jpg"));
  const abandoned = readdirSync(folder);
  expect(abandoned).toHaveLength(2);
  const twoDaysAgo = Date.now() / 1000 - 2 * 24 * 60 * 60;
  for (const name of abandoned) utimesSync(path.join(folder, name), twoDaysAgo, twoDaysAgo);
  await draft(sample("undated.jpg"));
  expect(readdirSync(folder)).toHaveLength(2);
  for (const name of abandoned) expect(readdirSync(folder)).not.toContain(name);
});
