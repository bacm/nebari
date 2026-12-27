import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { openDatabase } from "~/lib/db.server";

test("a migration that recreates a table keeps the rows that refer to it", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const now = Date.now();

  const before = openDatabase(dir).$client;
  before.exec(`
    INSERT INTO user (id, name, email, created_at, updated_at) VALUES ('u', 'u', 'u@example.com', ${now}, ${now});
    INSERT INTO account (id, account_id, provider_id, user_id, created_at, updated_at) VALUES ('a', 'u', 'credential', 'u', ${now}, ${now});
  `);
  const { sql } = before.prepare("SELECT sql FROM sqlite_master WHERE name = 'user'").get() as { sql: string };
  before.close();

  // Same shape as what drizzle-kit writes when a column changes.
  const migrations = path.join(dir, "drizzle");
  cpSync("drizzle", migrations, { recursive: true });
  const journalPath = path.join(migrations, "meta/_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  journal.entries.push({ ...journal.entries[0], idx: 999, when: now + 1_000_000, tag: "9999_recreate" });
  writeFileSync(journalPath, JSON.stringify(journal));
  writeFileSync(
    path.join(migrations, "9999_recreate.sql"),
    [
      "PRAGMA foreign_keys=OFF;",
      `${sql.replace(/`user`|"user"|\buser\b/, "`__new_user`")};`,
      "INSERT INTO `__new_user` SELECT * FROM `user`;",
      "DROP TABLE `user`;",
      "ALTER TABLE `__new_user` RENAME TO `user`;",
      "PRAGMA foreign_keys=ON;",
    ].join("--> statement-breakpoint\n"),
  );

  const after = openDatabase(dir, migrations).$client;
  onTestFinished(() => void after.close());
  expect(after.prepare("SELECT count(*) AS n FROM __drizzle_migrations").get()).toEqual({ n: journal.entries.length });
  expect(after.prepare("SELECT id FROM account").all()).toEqual([{ id: "a" }]);
  expect(after.pragma("foreign_keys", { simple: true })).toBe(1);
});
