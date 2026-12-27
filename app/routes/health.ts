import { sql } from "drizzle-orm";
import { db } from "~/lib/services.server";

export function loader() {
  db.run(sql`select 1`);
  return new Response("ok", { headers: { "cache-control": "no-store" } });
}
