import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { type Db, openDatabase } from "~/lib/db.server";
import { countMarks, type Mark, markAt, markPath, parseDesign, readMarks, toMark, WHOLE, zoomBy } from "~/lib/design";
import { createDesign, deleteDesign, getDesign, hasDesigns, listDesigns, photoToDrawOn, updateDesign } from "~/lib/designs.server";
import { addPhoto, deletePhoto, photoFile, updatePhoto } from "~/lib/photos.server";
import { user } from "~/lib/schema.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";

const status = (code: number) => expect.objectContaining({ status: code });
const nameOf = (number: number) => `Futur ${number}`;
const cut: Mark = { pen: "cut", points: [[0, 0], [5000, 5000]] };
const shape: Mark = { pen: "silhouette", points: [[2000, 2000], [8000, 2000], [8000, 8000], [2000, 8000]] };
let dataDir: string;
let db: Db;
let mine: { userId: string; treeId: string };
let stranger: typeof mine;

function addTree(userId: string) {
  const form = new FormData();
  form.set("ageKind", "unknown");
  const treeId = randomUUID();
  createTree(db, userId, treeId, parseTree(readTreeForm(form), 2026).tree!);
  return { userId, treeId };
}

async function send(name: string, key = mine) {
  const id = randomUUID();
  const body = new Blob([new Uint8Array(readFileSync(`tests/photos/${name}`))]).stream();
  await addPhoto({ db, dataDir }, key, id, { body, today: "2026-05-02" });
  return id;
}

function draw(photoId: string, marks = [cut], id = randomUUID()) {
  createDesign(db, mine, { id, photoId, marks }, nameOf);
  return id;
}

beforeEach(() => {
  dataDir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dataDir);
  const now = new Date();
  for (const id of ["me", "other"]) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: now, updatedAt: now }).run();
  }
  [mine, stranger] = [addTree("me"), addTree("other")];
});

afterEach(() => {
  db.$client.close();
  rmSync(dataDir, { recursive: true });
});

test("AC-32: the drawing starts on the latest photo of the front, or else on the latest one", async () => {
  expect(photoToDrawOn(db, mine)).toBeUndefined();
  const old = await send("rotated.jpg");
  const middle = await send("iphone.heic");
  const latest = await send("undated.jpg");
  expect(photoToDrawOn(db, mine)?.id).toBe(latest);
  for (const [id, takenOn] of [[old, "2023-10-01"], [middle, "2024-05-12"]]) {
    updatePhoto(db, mine, id, { takenOn, view: "front" });
  }
  expect(photoToDrawOn(db, mine)?.id).toBe(middle);
});

test("AC-35, AC-36, AC-37: futures are named alone, and saved once after a lost answer", async () => {
  const photo = await send("iphone.heic");
  const first = draw(photo);
  draw(photo, [shape], first);
  const second = draw(photo);
  expect(await listDesigns({ db, dataDir }, mine)).toMatchObject([
    { id: first, name: "Futur 1", marks: [shape], photoDate: "12 mai 2024", ratio: 0.75 },
    { id: second, name: "Futur 2", marks: [cut] },
  ]);
  updateDesign(db, mine, second, parseDesign({ name: " Cascade ", notes: " " }).design!);
  expect(getDesign(db, mine, second)).toMatchObject({ name: "Cascade", notes: null, marks: [cut] });
  deleteDesign(db, mine, first);
  // Never two with the same name.
  expect(getDesign(db, mine, draw(photo)).name).toBe("Futur 1");
  expect(getDesign(db, mine, draw(photo)).name).toBe("Futur 2");
  expect(parseDesign({ name: " ", notes: "a".repeat(5001) }).errors).toEqual({ name: "required", notes: "tooLong" });
});

test("AC-38: drawing leaves the photo as it is, and deleting the photo deletes its futures only", async () => {
  const [photo, other] = [await send("iphone.heic"), await send("undated.jpg")];
  const [gone, kept] = [draw(photo), draw(other)];
  expect(readFileSync(photoFile(dataDir, { id: photo, format: "heif" }, "original"))).toEqual(
    readFileSync("tests/photos/iphone.heic"),
  );
  expect(hasDesigns(db, photo)).toBe(true);
  await deletePhoto({ db, dataDir }, mine, photo);
  expect(hasDesigns(db, photo)).toBe(false);
  expect(() => getDesign(db, mine, gone)).toThrow(status(404));
  expect(getDesign(db, mine, kept).marks).toEqual([cut]);
});

test("AC-01: designs are out of reach for another user, another tree or another tree's photo", async () => {
  const photo = await send("undated.jpg");
  const theirs = await send("rotated.jpg", stranger);
  const id = draw(photo);
  expect(() => draw(theirs)).toThrow(status(404));
  for (const key of [stranger, { ...mine, userId: "other" }]) {
    expect(() => getDesign(db, key, id)).toThrow(status(404));
    expect(() => updateDesign(db, key, id, { marks: [] })).toThrow(status(404));
    expect(() => deleteDesign(db, key, id)).toThrow(status(404));
  }
  await expect(listDesigns({ db, dataDir }, { ...mine, userId: "other" })).rejects.toEqual(status(404));
  expect(() => createDesign(db, stranger, { id, photoId: theirs, marks: [] }, nameOf)).toThrow(status(404));
  expect(getDesign(db, mine, id).marks).toEqual([cut]);
});

test("AC-38: only marks made of points on the photo are accepted", () => {
  const read = (marks: unknown) => {
    const form = new FormData();
    form.set("marks", typeof marks === "string" ? marks : JSON.stringify(marks));
    return readMarks(form);
  };
  expect(read([cut, shape])).toEqual([cut, shape]);
  const refused = [
    "{",
    {},
    [{ ...cut, pen: "paint" }],
    [{ ...cut, points: [[0, 0]] }],
    [{ ...cut, points: [[0, 0], [0, 10_001]] }],
    [{ ...cut, points: [[0, 0], [0.5, 1]] }],
    Array(301).fill(cut),
  ];
  for (const marks of refused) expect(() => read(marks), JSON.stringify(marks).slice(0, 60)).toThrow(status(400));
});

const size = { width: 300, height: 400 };

test("AC-33: a finger leaves few points, close to its path, and a touch leaves none", () => {
  const straight = Array.from({ length: 200 }, (_, index) => ({ x: index, y: index }));
  expect(toMark("keep", straight, size)).toEqual({ pen: "keep", points: [[0, 0], [6633, 4975]] });
  expect(toMark("keep", [{ x: 10, y: 10 }, { x: 12, y: 13 }], size)).toBeNull();
  // Out of the photo, the line follows its edge.
  expect(toMark("cut", [{ x: 150, y: 200 }, { x: 400, y: -9 }], size)?.points).toEqual([[5000, 5000], [10_000, 0]]);
  // However long the scribble, the server accepts it.
  const scribble = Array.from({ length: 5000 }, (_, index) => ({ x: (index * 97) % 300, y: (index * 61) % 400 }));
  const form = new FormData();
  form.set("marks", JSON.stringify([toMark("wire", scribble, size)]));
  expect(readMarks(form)[0].points.length).toBeGreaterThan(1);
  // A loop comes back to its start without vanishing.
  const loop = Array.from({ length: 41 }, (_, index) => ({
    x: 150 + 100 * Math.cos((index * Math.PI) / 20),
    y: 200 + 100 * Math.sin((index * Math.PI) / 20),
  }));
  expect(toMark("silhouette", loop, size)!.points.length).toBeGreaterThan(8);
});

test("AC-34: the eraser takes the nearest mark, and a silhouette by its closing side too", () => {
  expect(markAt([cut, shape], { x: 60, y: 200 }, size, 22)).toBe(1); // Between its last and first points.
  expect(markAt([cut, shape], { x: 30, y: 40 }, size, 22)).toBe(0);
  expect(markAt([cut, cut], { x: 30, y: 40 }, size, 22)).toBe(1); // The latest is on top.
  expect(markAt([cut, shape], { x: 280, y: 30 }, size, 22)).toBe(-1);
  expect(markAt([shape], { x: 150, y: 200 }, size, 22)).toBe(-1); // Inside is not on the line.
});

test("AC-34: what is between two fingers stays there, and the photo cannot be lost", () => {
  const [from, to] = [{ x: 40, y: -30 }, { x: 60, y: 10 }];
  const zoom = zoomBy(WHOLE, 2, from, to, size);
  expect(zoom).toEqual({ x: -20, y: 70, scale: 2 });
  expect({ x: from.x * 2 + zoom.x, y: from.y * 2 + zoom.y }).toEqual(to);
  expect(zoomBy(zoom, 0.01, from, to, size)).toMatchObject({ scale: 1 });
  expect(zoomBy(zoom, 100, from, to, size).scale).toBe(6);
  expect(zoomBy(zoom, 1, from, { x: 9999, y: -9999 }, size)).toEqual({ x: 150, y: -200, scale: 2 });
});

test("AC-33, AC-36: marks become smooth paths, and are told in numbers", () => {
  expect(markPath(cut, 0.5)).toBe("M0 0L500 1000");
  expect(markPath({ pen: "keep", points: [[0, 0], [5000, 0], [10_000, 10_000]] }, 1)).toBe("M0 0Q500 0 1000 1000");
  expect(markPath(shape, 1)).toMatch(/^M500 200(Q[\d. ]+){4}Z$/);
  expect(markPath(shape, 1)).toContain("500 200Z");
  expect(markPath({ ...shape, points: [[0, 0], [100, 100]] }, 1)).not.toContain("NaN");
  expect(countMarks([shape, cut, cut])).toEqual([{ pen: "cut", count: 2 }, { pen: "silhouette", count: 1 }]);
});
