import { expect, test } from "vitest";
import { readEnv } from "~/lib/env.server";

const valid = { NEBARI_URL: "https://nebari.example/", NEBARI_SECRET: "x".repeat(32) };

test("keeps only the origin of the address", () => {
  expect(readEnv(valid).url).toBe("https://nebari.example");
});

test("refuses to start without an address or with a weak secret", () => {
  expect(() => readEnv({ ...valid, NEBARI_URL: undefined })).toThrow("NEBARI_URL");
  expect(() => readEnv({ ...valid, NEBARI_SECRET: "short" })).toThrow("NEBARI_SECRET");
});

test("AC-20: OpenAI is used only when there is a key", () => {
  expect(readEnv(valid).openai).toBeNull();
  // Compose passes an empty text when the key is not in .env.
  expect(readEnv({ ...valid, OPENAI_API_KEY: "" }).openai).toBeNull();
  expect(readEnv({ ...valid, OPENAI_API_KEY: "sk-test" }).openai).toEqual({
    apiKey: "sk-test",
    baseUrl: "https://api.openai.com/v1",
  });
});
