import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import type { Db } from "./db.server.ts";
import * as schema from "./schema.server.ts";

export const MIN_PASSWORD_LENGTH = 12;

const DAY = 60 * 60 * 24;

export function createAuth(db: Db, env: { url: string; secret: string }) {
  return betterAuth({
    baseURL: env.url,
    secret: env.secret,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: {
      enabled: true,
      // The account is created on the server with `npm run account`.
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    },
    // Long enough to not sign in again on the phone at each visit to the garden.
    session: { expiresIn: 60 * DAY, updateAge: DAY },
    rateLimit: { enabled: true },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
