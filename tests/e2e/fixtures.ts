import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { type Page, expect, test as base } from "@playwright/test";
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

// Both projects share one database: names are unique and the list is never assumed to be empty.
export const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

// A part of the sheet often has the name of its main field.
export const input = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).and(page.locator("input, select, textarea"));
export const save = (page: Page) => page.getByRole("button", { name: fr.form.save }).click();

export async function createTree(page: Page, name: string, species = "") {
  await page.goto("/arbres/nouveau");
  await input(page, fr.newTree.name).fill(name);
  await page.getByRole("button", { name: fr.newTree.add }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
  if (species) {
    await openPart(page, "species");
    await input(page, fr.tree.fields.species).fill(species);
    await save(page);
    await expect(part(page, "species")).toContainText(species);
  }
}

/** One line of the sheet of a tree. */
export const part = (page: Page, name: keyof typeof fr.tree.parts) =>
  page.getByRole("list", { name: fr.tree.sheet.title }).getByRole("button", { name: fr.tree.parts[name] });

export async function openPart(page: Page, name: keyof typeof fr.tree.parts) {
  // The page may still be starting: a click then does nothing.
  await expect(page.getByRole("button", { name: fr.journal.water })).toBeEnabled();
  await part(page, name).click();
  await expect(page.getByRole("dialog", { name: fr.tree.parts[name] })).toBeVisible();
}
