import { readFileSync } from "node:fs";
import { type Page, test as base } from "@playwright/test";
import { TEST_ACCOUNT } from "./account.ts";

export const fr: typeof import("../../app/locales/fr.json") = JSON.parse(
  readFileSync("app/locales/fr.json", "utf8"),
);

// Sign-in is limited to 3 attempts per 10 s and per address, so each test comes from its own.
// The worker index changes when a failure restarts the worker, which resets the counter.
let testCount = 0;
export const test = base.extend<{ address: string }>({
  address: async ({}, use, testInfo) => {
    await use(`198.18.${testInfo.workerIndex}.${++testCount}`);
  },
  extraHTTPHeaders: async ({ address }, use) => {
    await use({ "x-forwarded-for": address });
  },
});

export async function signIn(page: Page, { email, password } = TEST_ACCOUNT) {
  await page.getByLabel(fr.login.email).fill(email);
  await page.getByLabel(fr.login.password).fill(password);
  await page.getByRole("button", { name: fr.login.submit }).click();
}
