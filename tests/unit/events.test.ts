import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase, type Db } from "~/lib/db.server";
import { type EventType, parseEvent } from "~/lib/event";
import { createEvent, deleteEvent, getEvent, listEvents, updateEvent } from "~/lib/events.server";
import { user } from "~/lib/schema.server";
import { createTree, updateTree } from "~/lib/trees.server";
import { parseTree, readTreeForm } from "~/lib/tree";

let dir: string;
let db: Db;
let mine: { userId: string; treeId: string };

function addTree(userId: string) {
  const form = new FormData();
  form.set("name", "Pin");
  form.set("ageKind", "unknown");
  const id = randomUUID();
  createTree(db, userId, id, parseTree(readTreeForm(form), 2026).tree!);
  return id;
}

const input = (type: EventType, occurredAt: string) =>
  parseEvent({ type, occurredAt, customType: "x", description: "", objective: "" }, new Date("2027-01-01")).event!;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dir);
  const now = new Date();
  for (const id of ["me", "other"]) {
    db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt: now, updatedAt: now }).run();
  }
  mine = { userId: "me", treeId: addTree("me") };
});

afterEach(() => {
  db.$client.close();
  rmSync(dir, { recursive: true });
});

test("trying again after a lost answer replaces the first attempt, and only in the same tree", () => {
  const id = randomUUID();
  createEvent(db, mine, id, input("watering", "2026-05-02T08:00"));
  createEvent(db, mine, id, input("fertilizing", "2026-05-02T08:05"));
  expect(listEvents(db, mine, { limit: 9 }).events).toMatchObject([{ id, type: "fertilizing" }]);

  const elsewhere = { userId: "other", treeId: addTree("other") };
  expect(() => createEvent(db, elsewhere, id, input("wiring", "2026-05-02T08:00"))).toThrow(
    expect.objectContaining({ status: 404 }),
  );
  expect(getEvent(db, mine, id).type).toBe("fertilizing");
});

test("AC-13: latest first by date of the event, filtered by type, and says when older ones remain", () => {
  createEvent(db, mine, randomUUID(), input("watering", "2026-05-02T08:00"));
  createEvent(db, mine, randomUUID(), input("repotting", "2020-03-01T08:00"));
  createEvent(db, mine, randomUUID(), input("watering", "2026-05-01T08:00"));
  const dates = (options: { type?: EventType; limit: number }) => {
    const { events, hasMore } = listEvents(db, mine, options);
    return [events.map((event) => event.occurredAt.slice(0, 10)), hasMore];
  };
  expect(dates({ limit: 3 })).toEqual([["2026-05-02", "2026-05-01", "2020-03-01"], false]);
  expect(dates({ limit: 2 })).toEqual([["2026-05-02", "2026-05-01"], true]);
  expect(dates({ limit: 9, type: "repotting" })).toEqual([["2020-03-01"], false]);
});

test("AC-08: a sold tree keeps its journal", () => {
  createEvent(db, mine, randomUUID(), input("wiring", "2026-05-02T08:00"));
  updateTree(db, "me", mine.treeId, { status: "sold" });
  expect(listEvents(db, mine, { limit: 9 }).events).toHaveLength(1);
});

test("AC-01: events are out of reach for another user or through another tree", () => {
  createEvent(db, mine, randomUUID(), input("wiring", "2026-05-02T08:00"));
  const { id } = listEvents(db, mine, { limit: 1 }).events[0];
  const notFound = expect.objectContaining({ status: 404 });
  const change = input("watering", "2026-05-02T08:00");
  const strangers = [
    { userId: "other", treeId: mine.treeId },
    { userId: "other", treeId: addTree("other") },
    { userId: "me", treeId: addTree("me") },
  ];
  for (const key of strangers) {
    expect(() => getEvent(db, key, id)).toThrow(notFound);
    expect(() => updateEvent(db, key, id, change)).toThrow(notFound);
    expect(() => deleteEvent(db, key, id)).toThrow(notFound);
  }
  expect(() => createEvent(db, strangers[0], randomUUID(), change)).toThrow(notFound);
  expect(() => listEvents(db, strangers[0], { limit: 9 })).toThrow(notFound);
  expect(getEvent(db, mine, id).type).toBe("wiring");
});
