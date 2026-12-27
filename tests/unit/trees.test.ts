import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase, type Db } from "~/lib/db.server";
import { user } from "~/lib/schema.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree, getTree, listTrees, updateTree } from "~/lib/trees.server";

let dir: string;
let db: Db;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dir);
  const now = new Date();
  for (const id of ["me", "other"]) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: now, updatedAt: now }).run();
  }
});

afterEach(() => {
  db.$client.close();
  rmSync(dir, { recursive: true });
});

function add(userId: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ageKind: "unknown", ...fields })) form.set(name, value);
  const id = randomUUID();
  createTree(db, userId, id, parseTree(readTreeForm(form), 2026).tree!);
  return id;
}

const names = (query = "", past = false) => listTrees(db, "me", { query, past }).map((tree) => tree.name);

test("AC-07: search ignores case, accents and word order", () => {
  add("me", { name: "Érable du balcon", scientificName: "Acer palmatum" });
  add("me", { name: "Vieil olivier", species: "Olivier" });
  expect(names()).toEqual(["Érable du balcon", "Vieil olivier"]);
  expect(names("ERABLE")).toEqual(["Érable du balcon"]);
  expect(names("palmatum acer")).toEqual(["Érable du balcon"]);
  expect(names("pin")).toEqual([]);
});

test("AC-08: a sold tree leaves the list but keeps its data", () => {
  const id = add("me", { name: "Pin", notes: "Rempoté en 2020" });
  updateTree(db, "me", id, { status: "sold" });
  expect(names()).toEqual([]);
  expect(names("", true)).toEqual(["Pin"]);
  expect(getTree(db, "me", id).notes).toBe("Rempoté en 2020");
});

test("AC-01: a tree is out of reach for another user", () => {
  const id = add("other", { name: "Secret" });
  expect(names()).toEqual([]);
  expect(() => getTree(db, "me", id)).toThrow(expect.objectContaining({ status: 404 }));
  expect(() => updateTree(db, "me", id, { status: "sold" })).toThrow(expect.objectContaining({ status: 404 }));
  expect(getTree(db, "other", id).status).toBe("current");
});
