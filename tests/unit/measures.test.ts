import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { type Db, openDatabase } from "~/lib/db.server";
import {
  growth,
  parseMeasure,
  parseSession,
  readSession,
  type Row,
  scale,
  showNumber,
  subjectsToMeasure,
} from "~/lib/measure";
import { deleteMeasure, getMeasure, listSeries, saveMeasures, updateMeasure } from "~/lib/measures.server";
import { user } from "~/lib/schema.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";

const NOW = new Date("2026-05-02T12:00Z");
const status = (code: number) => expect.objectContaining({ status: code });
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

beforeEach(() => {
  dataDir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dataDir);
  for (const id of ["me", "other"]) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: NOW, updatedAt: NOW }).run();
  }
  [mine, stranger] = [addTree("me"), addTree("other")];
});

afterEach(() => {
  db.$client.close();
  rmSync(dataDir, { recursive: true });
});

const row = (changes: Partial<Row>): Row => ({
  id: randomUUID(),
  kind: "height",
  label: "",
  unit: "cm",
  point: "",
  value: "",
  other: "",
  ...changes,
});
const parse = (rows: Row[], measuredOn = "2026-05-01", method = "") => parseSession({ measuredOn, method, rows }, NOW);

function record(measuredOn: string, changes: Partial<Row>, method = "") {
  const { measures } = parse([row(changes)], measuredOn, method);
  saveMeasures(db, mine, measures!);
  return measures![0].id;
}

test("AC-26: only what was filled in is recorded", () => {
  const rows = [row({}), row({ kind: "trunkDiameter", value: " 3,45 " }), row({ kind: "leafLength", value: "12" })];
  const { measures } = parse(rows, "2026-05-01", "caliper");
  expect(measures).toMatchObject([
    { id: rows[1].id, kind: "trunkDiameter", unit: "cm", value: 345, method: "caliper", measuredOn: "2026-05-01" },
    // The unit of a known kind is never taken from the page.
    { id: rows[2].id, kind: "leafLength", unit: "mm", value: 1200 },
  ]);
  expect(parse([row({}), row({})]).rowErrors).toEqual({ 0: { value: "nothing" } });
});

test("AC-26, AC-27: mistakes are told line by line", () => {
  for (const value of ["abc", "0", "-3", "1,234", "123456", "1e3"]) {
    expect(parse([row({}), row({ value })]).rowErrors, value).toEqual({ 1: { value: "invalidValue" } });
  }
  expect(parse([row({ kind: "custom", value: "3" })]).rowErrors).toEqual({ 0: { label: "labelRequired" } });
  // Typed entirely, but its value was forgotten.
  const pot = { kind: "custom", label: "Pot", other: "1" };
  expect(parse([row({ value: "3" }), row(pot)]).rowErrors).toEqual({ 1: { value: "invalidValue" } });
  expect(parse([row({ ...pot, other: "" }), row({ value: "3" })]).measures).toHaveLength(1);
  expect(parse([row({ value: "3", point: "a".repeat(101) })]).rowErrors).toEqual({ 0: { point: "tooLong" } });
  expect(parse([row({ value: "3" })], "2026-05-03").measures).toBeDefined(); // Already tomorrow in New Zealand.
  expect(parse([row({ value: "3" })], "2026-05-04").errors).toEqual({ measuredOn: "future" });
  expect(parse([row({ value: "3" })], "").errors).toEqual({ measuredOn: "invalidDate" });
  expect(() => parse([row({ value: "3", kind: "weight" })])).toThrow(status(400));
  expect(() => parse([row({ value: "3" })], "2026-05-01", "guess")).toThrow(status(400));

  const uneven = new FormData();
  for (const [name, value] of Object.entries(row({}))) uneven.append(name, value);
  uneven.append("value", "3");
  expect(() => readSession(uneven)).toThrow(status(400));
});

test("AC-28, AC-29: another reference point, name or unit makes another curve", () => {
  record("2024-03-01", { kind: "trunkDiameter", point: "À 5 cm du sol", value: "3" });
  record("2025-03-01", { kind: "trunkDiameter", point: "a 5 cm du sol ", value: "3,5" }, "photo");
  record("2025-03-01", { kind: "trunkDiameter", point: "à la base", value: "6" });
  record("2025-03-01", { kind: "custom", label: "Pot", unit: "mm", value: "250" });
  record("2025-03-01", { kind: "custom", label: "pot", unit: "cm", value: "25" });
  record("2025-03-01", { value: "40" });

  const series = listSeries(db, mine);
  expect(series.map(({ kind, readings }) => [kind, readings.length])).toEqual([
    ["height", 1],
    ["trunkDiameter", 2],
    ["trunkDiameter", 1],
    ["custom", 1],
    ["custom", 1],
  ]);
  expect(series[1].readings).toMatchObject([
    { value: 350, estimated: true, date: "1 mars 2025" },
    { value: 300, estimated: false },
  ]);
  expect(series[1].growth).toEqual({ change: 50, perYear: 50 });
});

test("AC-26: what is already followed is proposed again, with the usual measures still missing", () => {
  const followed = { kind: "trunkDiameter", label: null, unit: "cm", point: "à la base" } as const;
  const kinds = subjectsToMeasure([followed]).map(({ kind, point }) => [kind, point]);
  expect(kinds).toEqual([
    ["height", null],
    ["crownWidth", null],
    ["trunkDiameter", "à la base"],
    ["nebariDiameter", null],
  ]);
});

test("AC-29: the pace is only told from one year", () => {
  const from = { measuredOn: "2024-05-01", value: 1000 };
  expect(growth(from, { measuredOn: "2025-04-01", value: 1100 })).toEqual({ change: 100, perYear: null });
  expect(growth(from, { measuredOn: "2025-05-01", value: 1100 })).toEqual({ change: 100, perYear: 100 });
  expect(growth(from, { measuredOn: "2026-05-01", value: 700 })).toEqual({ change: -300, perYear: -150 });
  // A trunk grows slowly: nothing is rounded beyond what can be typed.
  expect(growth({ ...from, value: 300 }, { measuredOn: "2027-05-01", value: 312 }).perYear).toBe(4);
  expect(growth({ ...from, value: 300 }, { measuredOn: "2034-05-01", value: 301 }).perYear).toBeNull();
  expect(growth(from, from)).toEqual({ change: 0, perYear: null });
});

test("AC-29: a curve is framed by round values", () => {
  expect(scale([4200, 4850])).toEqual([4000, 4500, 5000]);
  for (const values of [[1], [100, 100], [300, 345], [1, 9_999_999], [9_999_999], [995, 1005, 1100]]) {
    const ticks = scale(values);
    expect(ticks[0], String(values)).toBeLessThanOrEqual(Math.min(...values));
    expect(ticks.at(-1), String(values)).toBeGreaterThanOrEqual(Math.max(...values));
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.length).toBeLessThanOrEqual(5);
    expect(ticks.every(Number.isInteger)).toBe(true);
  }
  expect([1250, 1200, 5].map(showNumber)).toEqual(["12,5", "12", "0,05"]);
});

test("AC-28, AC-30: a reading is corrected, then deleted", () => {
  const id = record("2025-03-01", { value: "40" });
  const values = { measuredOn: "2025-03-02", value: "41,5", method: "tape", point: "du sol", uncertainty: "0,5" };
  updateMeasure(db, mine, id, parseMeasure(values, NOW).measure!);
  expect(getMeasure(db, mine, id)).toMatchObject({
    kind: "height",
    measuredOn: "2025-03-02",
    value: 4150,
    method: "tape",
    point: "du sol",
    uncertainty: 50,
  });
  expect(parseMeasure({ ...values, value: "", uncertainty: "peu" }, NOW).errors).toEqual({
    value: "invalidValue",
    uncertainty: "invalidValue",
  });
  expect(parseMeasure({ ...values, measuredOn: "2027-01-01" }, NOW).errors).toEqual({ measuredOn: "future" });
  deleteMeasure(db, mine, id);
  expect(listSeries(db, mine)).toEqual([]);
});

test("AC-01: measures are out of reach for another user or through another tree, and saved once", () => {
  const { measures } = parse([row({ value: "40" })]);
  saveMeasures(db, mine, measures!);
  saveMeasures(db, mine, measures!); // After a lost answer.
  expect(listSeries(db, mine)[0].readings).toHaveLength(1);
  const { id } = measures![0];
  const { measure } = parseMeasure({ measuredOn: "2025-01-01", value: "1", method: "", point: "", uncertainty: "" }, NOW);

  for (const key of [stranger, { ...mine, userId: "other" }]) {
    expect(() => saveMeasures(db, key, measures!)).toThrow(status(404));
    expect(() => getMeasure(db, key, id)).toThrow(status(404));
    expect(() => updateMeasure(db, key, id, measure!)).toThrow(status(404));
    expect(() => deleteMeasure(db, key, id)).toThrow(status(404));
  }
  expect(() => listSeries(db, { ...mine, userId: "other" })).toThrow(status(404));
  expect(getMeasure(db, mine, id).value).toBe(4000);
});
