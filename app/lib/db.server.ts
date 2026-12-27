import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema.server.ts";

/** Opens the database and brings it to the latest schema. */
export function openDatabase(dataDir: string, migrationsFolder = path.resolve("drizzle")) {
  mkdirSync(dataDir, { recursive: true });
  const sqlite = new Database(path.join(dataDir, "nebari.db"));
  sqlite.pragma("journal_mode = WAL");
  const db = drizzle(sqlite, { schema });

  // SQLite changes some columns by dropping and recreating the table. With foreign
  // keys on, that drop would silently delete every row that refers to it.
  sqlite.pragma("foreign_keys = OFF");
  migrate(db, { migrationsFolder });
  const broken = sqlite.pragma("foreign_key_check") as unknown[];
  if (broken.length > 0) {
    sqlite.close();
    throw new Error(`The database has ${broken.length} broken references after migration.`);
  }
  sqlite.pragma("foreign_keys = ON");
  return db;
}

export type Db = ReturnType<typeof openDatabase>;
