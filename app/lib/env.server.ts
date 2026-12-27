import path from "node:path";
import { z } from "zod";

const schema = z.object({
  /** Public address of the app, exactly as typed in the browser. */
  NEBARI_URL: z.url({ protocol: /^https?$/ }),
  /** Signs the session cookies. */
  NEBARI_SECRET: z.string().min(32),
  /** Holds everything worth backing up: the database and the photos. */
  NEBARI_DATA_DIR: z.string().min(1).default("./data"),
  /** Optional: without it, Nebari proposes no species. Compose passes an empty text when it is not set. */
  OPENAI_API_KEY: z.string().trim().optional(),
  /** Replaced by the tests only. */
  OPENAI_BASE_URL: z.url({ protocol: /^https?$/ }).default("https://api.openai.com/v1"),
});

export function readEnv(source: NodeJS.ProcessEnv) {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid configuration, see .env.example\n${z.prettifyError(result.error)}`);
  }
  return {
    url: new URL(result.data.NEBARI_URL).origin,
    secret: result.data.NEBARI_SECRET,
    dataDir: path.resolve(result.data.NEBARI_DATA_DIR),
    openai: result.data.OPENAI_API_KEY
      ? { apiKey: result.data.OPENAI_API_KEY, baseUrl: result.data.OPENAI_BASE_URL }
      : null,
  };
}
