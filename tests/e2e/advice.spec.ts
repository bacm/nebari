import { expect, type Page } from "@playwright/test";
import { createTree, fr, input, openPart, part, save, signIn, test, unique } from "./fixtures.ts";

const { advice } = fr;
const { japaneseMaple, Moyogi, pot } = advice.tips;
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const choose = (page: Page, label: string) => page.getByRole("dialog").getByText(label, { exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
});

test("AC-41, AC-42, AC-44: the sheet shows advice for the species, with its certainty and sources", async ({ page }) => {
  await createTree(page, unique("Érable"));
  await expect(page.getByText(advice.unknown)).toBeVisible();

  // From the page of advice, one touch gives the species.
  await page.getByRole("link", { name: advice.whole }).click();
  await page.getByRole("button", { name: advice.guide.japaneseMaple }).click();
  await expect(page.getByText("Acer palmatum")).toBeVisible();
  await expect(heading(page, japaneseMaple.repotting.title)).toBeVisible();
  await expect(page.getByText(advice.noRepotting)).toBeVisible();

  // The journal knows when it was last repotted.
  await page.goto(page.url().replace("/conseils", "/journal/nouveau"));
  await input(page, fr.event.fields.type).selectOption(fr.event.type.repotting);
  await input(page, fr.event.fields.occurredAt).fill("2026-03-03T10:00");
  await save(page);
  // Leaving before the answer would cancel the recording.
  await expect(page).not.toHaveURL(/nouveau/);
  await page.goto(page.url().replace(/(arbres\/[^/]+).*/, "$1/conseils"));
  await expect(page.getByText("Dernier rempotage noté : 3 mars 2026.")).toBeVisible();

  // Kept inside, an outdoor tree gets that advice first, whatever the season.
  await page.getByRole("link", { name: fr.journal.back }).click();
  await openPart(page, "place");
  await choose(page, fr.tree.exposure.indoors);
  await save(page);
  await expect(part(page, "pot")).toContainText("Rempoté le 3 mars 2026");
  const shown = page.getByRole("region", { name: advice.heading }).getByRole("heading", { level: 3 });
  await expect(shown.first()).toHaveText(japaneseMaple.indoors.title);
  expect(await shown.count()).toBeLessThanOrEqual(3);
  const first = page.getByRole("region", { name: advice.heading }).getByRole("listitem").first();
  await expect(first.getByRole("heading")).toHaveText(japaneseMaple.indoors.title);
  await expect(first).toContainText(advice.certainty.established);
  await first.locator("summary").click();
  const source = first.getByRole("link", { name: "Bonsai Empire" });
  await expect(source).toHaveAttribute("href", "https://www.bonsaiempire.com/tree-species/maple");
});

test("AC-41: a name that covers several species is confirmed, an unknown one gets no invented advice", async ({ page }) => {
  await createTree(page, unique("Pin"), "Pin");
  await page.getByRole("link", { name: advice.notThis }).click();
  await expect(page.getByRole("dialog", { name: fr.tree.parts.species })).toBeVisible();
  await page.getByRole("button", { name: fr.tree.sheet.close }).click();
  await page.getByRole("button", { name: advice.confirm.replace("{{species}}", advice.guide.scotsPine) }).click();
  await expect(part(page, "species")).toContainText("Pin sylvestre · Pinus sylvestris");
  await expect(page.getByText(advice.now)).toBeVisible();

  await createTree(page, unique("Chêne"), "Chêne liège");
  await expect(page.getByText(advice.unsupportedShort)).toBeVisible();
});

test("AC-40, AC-43: the pot and the style are chosen by touch, and bring their advice", async ({ page }) => {
  await createTree(page, unique("Vieux pin"), "Pin sylvestre");
  await page.getByRole("link", { name: advice.whole }).click();
  await page.getByRole("link", { name: advice.potAdd }).click();
  const dialog = page.getByRole("dialog", { name: fr.tree.parts.pot });
  await expect(dialog).toBeVisible();
  await choose(page, fr.tree.container.colander);
  await choose(page, fr.tree.substrate.akadama);
  await input(page, fr.tree.fields.potLength).fill("grand");
  await save(page);
  await expect(input(page, fr.tree.fields.potLength)).toHaveAccessibleDescription(fr.tree.errors.invalidSize);
  await input(page, fr.tree.fields.potLength).fill("30");
  await save(page);
  await expect(dialog).toBeHidden();
  await expect(part(page, "pot")).toContainText("Passoire · 30 × – × – cm · Akadama");
  await expect(page).not.toHaveURL(/completer/);

  await openPart(page, "training");
  await choose(page, fr.tree.style.Moyogi);
  await save(page);
  await expect(part(page, "training")).toContainText("Vers Moyogi");
  await page.getByRole("link", { name: advice.whole }).click();
  for (const { title } of [Moyogi.trunk, Moyogi.pot, pot.colander, pot.akadama]) {
    await expect(heading(page, title)).toBeVisible();
  }
});
