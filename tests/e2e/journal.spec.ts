import { type Page, expect } from "@playwright/test";
import { createTree, fr, input, save, signIn, test, unique } from "./fixtures.ts";

const { fields, type, errors } = fr.event;

// The phone is in New Zealand: neither its hour nor its day are those of the server.
test.use({ timezoneId: "Pacific/Auckland" });
const PHONE_CLOCK = { instant: "2025-01-15T22:30:00Z", local: "2025-01-16T11:30" };

const entries = (page: Page) =>
  page.getByRole("listitem").filter({ hasNot: page.getByRole("button") });
const water = (page: Page) => page.getByRole("button", { name: fr.journal.water });
const openForm = (page: Page) => page.getByRole("link", { name: fr.journal.add }).click();
const openJournal = (page: Page) => page.getByRole("link", { name: fr.journal.whole }).click();

/** Exactly these entries, in this order: with a list, toContainText alone would accept others in between. */
async function expectEntries(page: Page, texts: string[]) {
  await expect(entries(page)).toHaveCount(texts.length);
  await expect(entries(page)).toContainText(texts);
}

/** From the sheet of a tree, and back to it. */
async function addEvent(page: Page, label: string, occurredAt: string, description = "") {
  await openForm(page);
  await input(page, fields.type).selectOption(label);
  await input(page, fields.occurredAt).fill(occurredAt);
  await input(page, fields.description).fill(description);
  await save(page);
  await expect(page.getByRole("heading", { name: fr.journal.heading, exact: true })).toBeVisible();
}

/** The server receives and handles the next submission, but its answer never reaches the phone. */
async function loseNextAnswer(page: Page) {
  let lost = false;
  await page.route("**/*.data*", async (route) => {
    if (lost || route.request().method() !== "POST") return route.fallback();
    lost = true;
    await route.fetch({ maxRedirects: 0 });
    await route.abort("connectionreset");
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
  await createTree(page, unique("Olivier"));
});

test("AC-09: one tap on the sheet records a watering, at the time of the phone", async ({ page }) => {
  await page.clock.setFixedTime(PHONE_CLOCK.instant);
  await expect(page.getByText(fr.journal.empty)).toBeVisible();

  await water(page).click();

  await expect(page.getByRole("status").filter({ hasText: fr.journal.watered })).toBeVisible();
  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page)).toContainText(type.watering);
  await expect(entries(page)).toContainText("16 janvier 2025");
  await expect(entries(page).locator("time")).toHaveAttribute("datetime", PHONE_CLOCK.local);
});

test("AC-09: a double tap records a single watering", async ({ page }) => {
  await water(page).dblclick();
  await expect(page.getByRole("status").filter({ hasText: fr.journal.watered })).toBeVisible();
  await page.reload();
  await expect(entries(page)).toHaveCount(1);
});

test("AC-10, AC-11: every type is offered, and a type alone is enough at the time of the phone", async ({ page }) => {
  await page.clock.setFixedTime(PHONE_CLOCK.instant);
  await openForm(page);
  await expect(input(page, fields.type).getByRole("option")).toHaveText([fr.event.chooseType, ...Object.values(type)]);
  await expect(input(page, fields.occurredAt)).toHaveValue(PHONE_CLOCK.local);

  await input(page, fields.type).selectOption(type.observation);
  await save(page);
  await expectEntries(page, [type.observation]);
  await expect(entries(page).locator("time")).toHaveAttribute("datetime", PHONE_CLOCK.local);
});

test("AC-10, AC-11: a mistake keeps what was typed and moves to the field to correct", async ({ page }) => {
  const [occurredAt, description, objective] = ["2024-03-14T09:30", "Première ligne\nSeconde ligne", "Aérer la cime"];
  const expectMistake = async (label: string, error: string) => {
    await expect(input(page, label)).toHaveAccessibleDescription(error);
    await expect(input(page, label)).toBeFocused();
    await expect(input(page, fields.description)).toHaveValue(description);
    await expect(input(page, fields.objective)).toHaveValue(objective);
  };

  await openForm(page);
  await input(page, fields.occurredAt).fill(occurredAt);
  await input(page, fields.description).fill(description);
  await input(page, fields.objective).fill(objective);
  await input(page, fields.type).selectOption(type.custom);
  await save(page);
  await expectMistake(fields.customType, errors.customRequired);
  await expect(input(page, fields.occurredAt)).toHaveValue(occurredAt);

  await input(page, fields.customType).fill("Brossage du tronc");
  await input(page, fields.occurredAt).fill("");
  await save(page);
  await expectMistake(fields.occurredAt, errors.invalidDate);

  await input(page, fields.occurredAt).fill("2999-01-01T00:00");
  await save(page);
  await expectMistake(fields.occurredAt, errors.future);
  await expect(input(page, fields.customType)).toHaveValue("Brossage du tronc");

  await input(page, fields.occurredAt).fill(occurredAt);
  await save(page);
  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page)).toContainText("Brossage du tronc");
  await expect(entries(page)).toContainText("14 mars 2024");
  await expect(entries(page)).toContainText(description, { useInnerText: true });
  await expect(entries(page)).toContainText(objective);
});

test("AC-11: the type is never chosen for me, and leaving it out keeps what was typed", async ({ page }) => {
  await openForm(page);
  await input(page, fields.description).fill("Une longue note");
  await expect(input(page, fields.type)).toHaveValue("");
  await save(page);
  await expect(input(page, fields.type)).toHaveAccessibleDescription(errors.required);
  await expect(input(page, fields.type)).toBeFocused();
  await expect(input(page, fields.description)).toHaveValue("Une longue note");
});

test("AC-12: editing finds every value again and changes only what I change", async ({ page }) => {
  await openForm(page);
  await input(page, fields.type).selectOption(type.custom);
  await input(page, fields.customType).fill("Brossage");
  await input(page, fields.occurredAt).fill("2024-03-14T09:30");
  await input(page, fields.description).fill("Mousse retirée\nau pied");
  await input(page, fields.objective).fill("Dégager le nebari");
  await save(page);
  await entries(page).getByRole("link").click();

  await expect(input(page, fields.type)).toHaveValue("custom");
  await expect(input(page, fields.customType)).toHaveValue("Brossage");
  await expect(input(page, fields.occurredAt)).toHaveValue("2024-03-14T09:30");
  await expect(input(page, fields.description)).toHaveValue("Mousse retirée\nau pied");
  await expect(input(page, fields.objective)).toHaveValue("Dégager le nebari");

  await input(page, fields.occurredAt).fill("2023-11-02T18:05");
  await save(page);
  await expect(page).toHaveURL(/\/journal$/);
  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page)).toContainText("2 novembre 2023");
  await expect(entries(page)).toContainText("Brossage");
  await expect(entries(page)).toContainText("Dégager le nebari");
});

test("AC-12: an event is deleted only once confirmed, never with the Enter key", async ({ page }) => {
  const remove = page.getByRole("button", { name: fr.event.delete });
  await addEvent(page, type.repotting, "2024-03-14T09:30");
  await addEvent(page, type.wiring, "2024-05-20T10:00");
  await entries(page).filter({ hasText: type.repotting }).getByRole("link").click();

  // The second Enter must not land on the button that confirms.
  await remove.press("Enter");
  await expect(page.getByRole("alert")).toHaveText(fr.event.confirmDelete);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: fr.form.keep }).click();

  // Enter in a field saves, even while the confirmation is open.
  await input(page, fields.type).selectOption(type.custom);
  await input(page, fields.customType).fill("Surfaçage");
  await remove.click();
  await input(page, fields.customType).press("Enter");
  await expectEntries(page, [type.wiring, "Surfaçage"]);

  await entries(page).filter({ hasText: "Surfaçage" }).getByRole("link").click();
  await remove.click();
  await page.getByRole("button", { name: fr.form.confirmDelete }).click();
  await expect(page).toHaveURL(/\/journal$/);
  await expectEntries(page, [type.wiring]);
});

test("AC-12, AC-13: a backdated event takes its place, and the journal is filtered by type", async ({ page }) => {
  await addEvent(page, type.repotting, "2024-03-14T09:30");
  await addEvent(page, type.watering, "2024-06-01T08:00", "Le plus récent");
  await addEvent(page, type.watering, "2023-07-01T08:00", "Le plus ancien");
  await addEvent(page, type.wiring, "2024-03-14T09:31");
  const all = ["Le plus récent", type.wiring, type.repotting, "Le plus ancien"];
  await expectEntries(page, all);

  await openJournal(page);
  await expectEntries(page, all);

  const filter = page.getByLabel(fr.journal.filter);
  await filter.selectOption(type.watering);
  await expectEntries(page, ["Le plus récent", "Le plus ancien"]);
  await page.reload();
  await expect(filter).toHaveValue("watering");
  await expectEntries(page, ["Le plus récent", "Le plus ancien"]);

  await filter.selectOption(type.grafting);
  await expect(page.getByRole("status")).toHaveText(fr.journal.noMatch);
  await filter.selectOption(fr.journal.all);
  await expectEntries(page, all);
});

test("AC-13: the journal ends with the acquisition, unless an event is older", async ({ page }) => {
  const acquired = page.getByRole("paragraph").filter({ hasText: fr.journal.acquired });
  await page.getByRole("link", { name: fr.tree.edit }).click();
  await input(page, fr.tree.fields.acquiredOn).fill("2024-03-14");
  await save(page);
  await addEvent(page, type.wiring, "2024-03-14T09:30");
  await expect(acquired).toContainText("14 mars 2024");
  await openJournal(page);
  await expect(acquired).toContainText("14 mars 2024");

  await page.getByRole("link", { name: fr.journal.back }).click();
  await expect(water(page)).toBeVisible();
  await addEvent(page, type.repotting, "2023-03-14T09:30");
  await expectEntries(page, [type.wiring, type.repotting]);
  await expect(acquired).toBeHidden();
});

test("AC-09: watering without a network says so, and trying again records it once", async ({ page, context }) => {
  await context.setOffline(true);
  await water(page).click();
  await expect(page.getByRole("alert")).toHaveText(fr.tree.actionFailed);

  await context.setOffline(false);
  await water(page).click();
  await expect(page.getByRole("status").filter({ hasText: fr.journal.watered })).toBeVisible();
  await expect(entries(page)).toHaveCount(1);
});

test("AC-11: adding without a network keeps everything typed, and trying again records it once", async ({
  page,
  context,
}) => {
  await openForm(page);
  await input(page, fields.type).selectOption(type.custom);
  await input(page, fields.customType).fill("Brossage");
  await input(page, fields.occurredAt).fill("2024-03-14T09:30");
  await input(page, fields.description).fill("Une longue note");

  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await expect(input(page, fields.type)).toHaveValue("custom");
  await expect(input(page, fields.customType)).toHaveValue("Brossage");
  await expect(input(page, fields.occurredAt)).toHaveValue("2024-03-14T09:30");
  await expect(input(page, fields.description)).toHaveValue("Une longue note");

  await context.setOffline(false);
  await save(page);
  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page)).toContainText("Une longue note");
});

test("AC-09: a watering whose answer was lost is not recorded twice when I try again", async ({ page }) => {
  await loseNextAnswer(page);
  await water(page).click();
  await expect(page.getByRole("alert")).toHaveText(fr.tree.actionFailed);

  await water(page).click();
  await expect(page.getByRole("status").filter({ hasText: fr.journal.watered })).toBeVisible();
  await expect(entries(page)).toHaveCount(1);
});

test("AC-11: an event whose answer was lost is not recorded twice when I try again", async ({ page }) => {
  await openForm(page);
  await input(page, fields.type).selectOption(type.repotting);
  await loseNextAnswer(page);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);

  await save(page);
  await expect(page.getByRole("heading", { name: fr.journal.heading, exact: true })).toBeVisible();
  await expect(entries(page)).toHaveCount(1);
});

test("AC-12: the address of an event that does not exist gives a clear 404", async ({ page }) => {
  const sheet = new URL(page.url()).pathname;
  for (const path of [`${sheet}/journal/inconnu`, "/arbres/inconnu/journal", "/arbres/inconnu/journal/nouveau"]) {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByText(fr.errors.notFound)).toBeVisible();
  }
});
