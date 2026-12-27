import { randomUUID } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import type { Db } from "./db.server.ts";
import { tree } from "./schema.server.ts";
import { normalize, type parseTree, type Status } from "./tree.ts";

type TreeInput = NonNullable<ReturnType<typeof parseTree>["tree"]>;

const owned = (userId: string, treeId: string) => and(eq(tree.id, treeId), eq(tree.userId, userId));

const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

/** Trees still in the collection, or the ones that left it, by name. */
export function listTrees(db: Db, userId: string, { past, query }: { past: boolean; query: string }) {
  const inList = past ? ne(tree.status, "current") : eq(tree.status, "current");
  const words = normalize(query).split(/\s+/);
  return db
    .select()
    .from(tree)
    .where(and(eq(tree.userId, userId), inList))
    .all()
    .filter((row) => {
      const text = normalize([row.name, row.species, row.scientificName, row.cultivar].join(" "));
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => collator.compare(a.name, b.name));
}

export function getTree(db: Db, userId: string, treeId: string) {
  const row = db.select().from(tree).where(owned(userId, treeId)).get();
  if (!row) throw new Response(null, { status: 404 });
  return row;
}

export function createTree(db: Db, userId: string, input: TreeInput) {
  const id = randomUUID();
  const now = new Date();
  db.insert(tree).values({ ...input, id, userId, createdAt: now, updatedAt: now }).run();
  return id;
}

export function updateTree(db: Db, userId: string, treeId: string, changes: TreeInput | { status: Status }) {
  const { changes: updated } = db
    .update(tree)
    .set({ ...changes, updatedAt: new Date() })
    .where(owned(userId, treeId))
    .run();
  if (updated === 0) throw new Response(null, { status: 404 });
}
