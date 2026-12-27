import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { saveAccount } from "~/lib/account.server";
import { createAuth, type Auth } from "~/lib/auth.server";
import { openDatabase, type Db } from "~/lib/db.server";

let dir: string;
let db: Db;
let auth: Auth;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "nebari-"));
  db = openDatabase(dir);
  auth = createAuth(db, { url: "http://localhost", secret: "x".repeat(32) });
});

afterEach(() => {
  db.$client.close();
  rmSync(dir, { recursive: true });
});

const signIn = (email: string, password: string) =>
  auth.api.signInEmail({ body: { email, password } });

describe("saveAccount", () => {
  test("creates an account that can sign in", async () => {
    expect(await saveAccount(db, auth, { email: "Me@Example.com", password: "first-password" })).toBe("created");
    expect((await signIn("me@example.com", "first-password")).user.email).toBe("me@example.com");
  });

  test("changes the password and signs out every device", async () => {
    await saveAccount(db, auth, { email: "me@example.com", password: "first-password" });
    const { token } = await signIn("me@example.com", "first-password");
    const ctx = await auth.$context;
    expect(await ctx.internalAdapter.findSession(token)).not.toBeNull();

    expect(await saveAccount(db, auth, { email: "me@example.com", password: "second-password" })).toBe("updated");

    expect(await ctx.internalAdapter.findSession(token)).toBeNull();
    await expect(signIn("me@example.com", "first-password")).rejects.toThrow();
    await expect(signIn("me@example.com", "second-password")).resolves.toBeTruthy();
  });

  test("refuses a second account and a short password", async () => {
    await expect(saveAccount(db, auth, { email: "me@example.com", password: "short" })).rejects.toThrow();
    await saveAccount(db, auth, { email: "me@example.com", password: "first-password" });
    await expect(saveAccount(db, auth, { email: "other@example.com", password: "first-password" })).rejects.toThrow();
  });
});

test("AC-01: nobody can sign up through the API", async () => {
  await expect(
    auth.api.signUpEmail({ body: { email: "a@example.com", password: "long-enough-pw", name: "a" } }),
  ).rejects.toThrow();
});
