import { createAuth } from "./auth.server.ts";
import { openDatabase } from "./db.server.ts";
import { readEnv } from "./env.server.ts";

const env = readEnv(process.env);

export const { dataDir, openai } = env;
export const db = openDatabase(dataDir);
export const auth = createAuth(db, env);

/** Calls a Better Auth endpoint over its HTTP handler, so its rate limits and origin checks apply. */
export function callAuth(request: Request, path: string, body: object) {
  const headers = new Headers({ "content-type": "application/json" });
  for (const name of ["cookie", "origin", "user-agent", "x-forwarded-for"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return auth.handler(
    new Request(`${env.url}/api/auth${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}
