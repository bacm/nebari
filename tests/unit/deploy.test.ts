import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

const script = readFileSync("scripts/deploy.sh", "utf8");
const saveKey = script.slice(script.indexOf("save_openai_key() {"), script.indexOf("# Bash reads a script"));

let folder: string;
beforeEach(() => (folder = mkdtempSync(path.join(tmpdir(), "nebari-"))));
afterEach(() => rmSync(folder, { recursive: true }));

const save = (key: string) =>
  execFileSync("bash", ["-euo", "pipefail", "-c", `${saveKey}\nsave_openai_key "$1"`, "_", key], {
    cwd: folder,
    encoding: "utf8",
  });
const env = () => path.join(folder, ".env");

test("adds the OpenAI key to .env, replaces it, and never prints it", () => {
  // Without a final line break, as some editors leave it.
  writeFileSync(env(), "NEBARI_URL=https://nebari.example\nNEBARI_SECRET=abc");
  const output = save("sk-first") + save("sk-second_1") + save("sk-second_1");
  expect(readFileSync(env(), "utf8")).toBe(
    "NEBARI_URL=https://nebari.example\nNEBARI_SECRET=abc\nOPENAI_API_KEY=sk-second_1\n",
  );
  expect(statSync(env()).mode & 0o777).toBe(0o600);
  expect(output).not.toContain("sk-");
});
