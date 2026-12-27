import { randomUUID } from "node:crypto";
import { type Page, expect } from "@playwright/test";
import { fr, signIn, test } from "./fixtures.ts";

const { fields, stage, status } = fr.tree;

// Both projects share one database: names are unique and the list is never assumed to be empty.
const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

const input = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const treeLink = (page: Page, name: string) => page.getByRole("link", { name });
const save = (page: Page) => page.getByRole("button", { name: fr.tree.save }).click();

async function createTree(page: Page, name: string, species = "") {
  await page.goto("/arbres/nouveau");
  await input(page, fields.name).fill(name);
  await input(page, fields.species).fill(species);
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
});

test("AC-03, AC-05: a name is enough to create a tree, and its age is then unknown", async ({ page }) => {
  const name = unique("Olivier");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await input(page, fields.name).fill(name);
  await save(page);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("term")).toHaveText([fields.ageKind]);
  await expect(page.getByRole("definition")).toHaveText([fr.tree.ageKind.unknown]);

  await page.goto("/");
  await expect(treeLink(page, name)).toBeVisible();
});

test("AC-04, AC-05, AC-06: every field is saved, shown, and found again when editing", async ({ page }) => {
  const texts = {
    name: unique("Érable"),
    species: "Érable du Japon",
    scientificName: "Acer palmatum",
    cultivar: "Deshojo",
    age: "25",
    acquiredOn: "2019-03-14",
    origin: "Pépinière de l’Étang",
    price: "1234,50",
    location: "Terrasse, étagère du haut",
    currentStyle: "Moyogi",
    targetStyle: "Sokan",
    notes: "Première ligne\nSeconde ligne <b>& fin</b>",
  };
  const stages = [stage.nebariDevelopment, stage.ramification];
  const facts = (age: string) => [
    texts.species,
    texts.scientificName,
    texts.cultivar,
    age,
    "14 mars 2019",
    texts.origin,
    "1 234,50 €",
    texts.location,
    fr.tree.exposure.partialShade,
    texts.currentStyle,
    texts.targetStyle,
  ];
  const expectSheet = async (age: string) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(texts.name);
    await expect(page.getByRole("definition")).toHaveText(facts(age));
    await expect(page.getByRole("list", { name: fields.stages }).getByRole("listitem")).toHaveText(stages);
    await expect(page.getByText(texts.notes)).toBeVisible();
  };

  await page.getByRole("link", { name: fr.trees.add }).click();
  // The age can only be typed once its kind is chosen.
  await input(page, fields.ageKind).selectOption(fr.tree.ageKind.estimated);
  await input(page, fields.exposure).selectOption(fr.tree.exposure.partialShade);
  for (const [field, text] of Object.entries(texts)) {
    await input(page, fields[field as keyof typeof texts]).fill(text);
  }
  for (const label of stages) await input(page, label).check();
  await save(page);
  await expectSheet("Environ 25 ans");

  await page.getByRole("link", { name: fr.tree.edit }).click();
  for (const [field, text] of Object.entries(texts)) {
    await expect(input(page, fields[field as keyof typeof texts])).toHaveValue(text);
  }
  await expect(input(page, fields.ageKind)).toHaveValue("estimated");
  await expect(input(page, fields.exposure)).toHaveValue("partialShade");
  for (const label of Object.values(stage)) {
    await expect(input(page, label)).toBeChecked({ checked: stages.includes(label) });
  }

  // Changing one field leaves all the others as they were.
  await input(page, fields.ageKind).selectOption(fr.tree.ageKind.actual);
  await save(page);
  await expectSheet("25 ans");
});

test("AC-03, AC-04: a mistake keeps what was typed and moves to the field to correct", async ({ page }) => {
  const name = unique("Pin");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await input(page, fields.name).fill("   ");
  await input(page, fields.species).fill("Pin sylvestre");
  await input(page, fields.price).fill("cher");
  await input(page, stage.cutting).check();
  await save(page);

  await expect(page.getByRole("alert")).toHaveText(fr.tree.fixErrors);
  await expect(input(page, fields.name)).toBeFocused();
  await expect(input(page, fields.name)).toHaveAccessibleDescription(`${fr.tree.hints.name} ${fr.tree.errors.required}`);
  await expect(input(page, fields.species)).toHaveValue("Pin sylvestre");
  await expect(input(page, fields.price)).toHaveValue("cher");
  await expect(input(page, stage.cutting)).toBeChecked();

  await input(page, fields.name).fill(name);
  await save(page);
  await expect(input(page, fields.price)).toBeFocused();
  await expect(input(page, fields.price)).toHaveAccessibleDescription(fr.tree.errors.invalidPrice);
  await expect(input(page, fields.name)).toHaveValue(name);

  await input(page, fields.price).fill("45");
  await save(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("definition").first()).toHaveText("Pin sylvestre");
});

test("AC-07: the list is filtered by name or species while typing", async ({ page }) => {
  const [first, second] = [unique("Le vieux"), unique("Le petit")];
  const species = unique("Genévrier");
  await createTree(page, first, species);
  await createTree(page, second);
  await page.goto("/");

  // The photo of AC-07 comes with step 4: until then, each tree has an icon.
  await expect(treeLink(page, first).locator("img")).toBeVisible();
  await expect(treeLink(page, second)).toBeVisible();

  // Typed key by key: losing the focus after a refresh would lose the next letters.
  const search = page.getByRole("searchbox", { name: fr.trees.search });
  await search.pressSequentially(species);
  await expect(treeLink(page, second)).toBeHidden();
  await expect(treeLink(page, first)).toBeVisible();
  await expect(search).toHaveValue(species);
  await expect(search).toBeFocused();

  await search.fill(second);
  await expect(treeLink(page, first)).toBeHidden();
  await expect(treeLink(page, second)).toBeVisible();

  const nothing = unique("introuvable");
  await search.fill(nothing);
  await expect(page.getByRole("status")).toHaveText(fr.trees.noMatch.replace("{{query}}", nothing));

  await search.fill("");
  await expect(treeLink(page, first)).toBeVisible();
  await expect(treeLink(page, second)).toBeVisible();
});

test("AC-08: a tree leaves the collection, keeps its sheet, and can come back", async ({ page }) => {
  const name = unique("Ficus");
  await createTree(page, name, "Ficus retusa");
  const sheet = page.url();

  const change = async (label: string) => {
    await page.getByLabel(fr.tree.status.label).selectOption(label);
    await page.getByRole("button", { name: status.change }).click();
  };

  for (const label of [status.sold, status.given, status.lost, status.archived]) {
    await change(label);
    await expect(page.getByRole("paragraph").filter({ hasText: label })).toBeVisible();
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { name: fr.trees.title })).toBeVisible();
  await expect(treeLink(page, name)).toBeHidden();

  await page.getByRole("link", { name: fr.trees.past }).click();
  await expect(treeLink(page, name)).toContainText(status.archived);
  await treeLink(page, name).click();
  await expect(page).toHaveURL(sheet);
  await expect(page.getByRole("definition").first()).toHaveText("Ficus retusa");

  await change(status.current);
  await expect(page.getByRole("paragraph").filter({ hasText: status.archived })).toBeHidden();
  await page.goto("/");
  await expect(treeLink(page, name)).toBeVisible();
});

test("AC-04: the address of a tree that does not exist gives a clear 404", async ({ page }) => {
  for (const path of ["/arbres/inconnu", "/arbres/inconnu/modifier"]) {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByText(fr.errors.notFound)).toBeVisible();
  }
});

test("AC-03: losing the connection while saving keeps everything typed", async ({ page, context }) => {
  const name = unique("Hors réseau");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await input(page, fields.name).fill(name);
  await input(page, fields.notes).fill("Une longue note");

  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.tree.notSaved);
  await expect(input(page, fields.notes)).toHaveValue("Une longue note");

  await context.setOffline(false);
  await save(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText("Une longue note")).toBeVisible();
});

test("AC-07: the search field always matches the list", async ({ page }) => {
  const name = unique("Charme");
  await createTree(page, name);
  const home = page.getByRole("link", { name: fr.app.name, exact: true });
  await home.click();

  const search = page.getByRole("searchbox");
  await search.fill("introuvable");
  await expect(page.getByRole("status")).toBeVisible();
  await home.click();
  await expect(treeLink(page, name)).toBeVisible();
  await expect(search).toHaveValue("");
});
