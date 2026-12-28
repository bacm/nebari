import { type Page, expect } from "@playwright/test";
import { createTree, fr, input, openPart, part, save, signIn, test, unique } from "./fixtures.ts";

const { fields, stage, status } = fr.tree;

const treeLink = (page: Page, name: string) => page.getByRole("link", { name });

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
});

test("AC-03, AC-05: a name is enough to create a tree, and its age is then unknown", async ({ page }) => {
  const name = unique("Olivier");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await input(page, fr.newTree.name).fill(name);
  await page.getByRole("button", { name: fr.newTree.add }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("list", { name: fr.tree.sheet.title }).getByRole("listitem")).toHaveText(
    Object.entries(fr.tree.parts).map(([key, label]) => (key === "age" ? label + fr.tree.age.unknown : label)),
  );

  await page.goto("/");
  await expect(treeLink(page, name)).toBeVisible();
});

test("AC-20: without a key for OpenAI, photos are enough, and the name comes when I want", async ({ page }) => {
  await page.getByRole("link", { name: fr.trees.add }).click();
  await expect(page.getByText(fr.newTree.privacy)).toBeHidden();
  await page.getByLabel(fr.newTree.choose).setInputFiles("tests/photos/rotated.jpg");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(fr.tree.unnamed);
  await expect(page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("button", { name: fr.identify.ask })).toBeHidden();

  // Every part can be completed before the name.
  await openPart(page, "notes");
  await input(page, fields.notes).fill("Reçu ce matin");
  await save(page);
  await expect(part(page, "notes")).toContainText("Reçu ce matin");

  await page.reload();
  const name = unique("Photo");
  await input(page, fr.identify.nameIt).fill(name);
  await input(page, fr.identify.nameIt).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText(fr.identify.nameIt)).toBeHidden();
});

test("AC-04, AC-05, AC-06, AC-21: every part is completed alone, shown, and found again when editing", async ({
  page,
}) => {
  const texts = {
    species: { species: "Érable du Japon", scientificName: "Acer palmatum", cultivar: "Deshojo" },
    origin: { acquiredOn: "2019-03-14", origin: "Pépinière de l’Étang", price: "1234,50" },
    age: { age: "25" },
    place: { location: "Terrasse, étagère du haut" },
    pot: { potLength: "25,5", potWidth: "18", potNotes: "Deux tiers d’akadama" },
    training: { currentStyle: "Moyogi", targetStyle: "Sokan" },
    notes: { notes: "Première ligne\nSeconde ligne <b>& fin</b>" },
  };
  const stages = [stage.nebariDevelopment, stage.ramification];
  const summaries = (age: string) => ({
    species: "Érable du Japon · Acer palmatum · Deshojo",
    origin: "14 mars 2019 · Pépinière de l’Étang · 1 234,50 €",
    age,
    place: `Terrasse, étagère du haut · ${fr.tree.exposure.partialShade}`,
    pot: `${fr.tree.container.bonsaiPot} · ${fr.tree.potShape.oval} · 25,5 × 18 × – cm · ${fr.tree.substrate.akadama}, ${fr.tree.substrate.pumice} · Deux tiers d’akadama`,
    training: `Moyogi · Vers Sokan · ${stages.join(" · ")}`,
    notes: texts.notes.notes,
  });
  const expectSheet = async (name: string, age: string) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    for (const [key, text] of Object.entries(summaries(age))) {
      await expect(part(page, key as keyof typeof texts)).toHaveText(fr.tree.parts[key as keyof typeof texts] + text);
    }
  };
  const name = unique("Érable");
  await createTree(page, name);

  for (const [key, values] of Object.entries(texts)) {
    await openPart(page, key as keyof typeof texts);
    // The age can only be typed once its kind is chosen.
    if (key === "age") await page.getByText(fr.tree.ageKind.estimated, { exact: true }).click();
    if (key === "place") await page.getByText(fr.tree.exposure.partialShade, { exact: true }).click();
    if (key === "pot") {
      for (const label of [fr.tree.container.bonsaiPot, fr.tree.potShape.oval, fr.tree.substrate.akadama, fr.tree.substrate.pumice]) {
        await page.getByText(label, { exact: true }).click();
      }
    }
    if (key === "training") await page.getByText(fr.tree.otherStyle, { exact: true }).click();
    if (key === "training") for (const label of stages) await page.getByText(label, { exact: true }).click();
    for (const [field, text] of Object.entries(values)) {
      await input(page, fields[field as keyof typeof fields]).fill(text);
    }
    await save(page);
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  await expectSheet(name, "Environ 25 ans");

  await page.getByRole("link", { name: fr.tree.edit }).click();
  await expect(input(page, fields.name)).toHaveValue(name);
  for (const values of Object.values(texts)) {
    for (const [field, text] of Object.entries(values)) {
      await expect(input(page, fields[field as keyof typeof fields])).toHaveValue(text);
    }
  }
  await expect(input(page, fr.tree.ageKind.estimated)).toBeChecked();
  await expect(input(page, fr.tree.exposure.partialShade)).toBeChecked();
  for (const label of Object.values(stage)) {
    await expect(input(page, label)).toBeChecked({ checked: stages.includes(label) });
  }

  // Changing one field leaves all the others as they were.
  await page.getByText(fr.tree.ageKind.actual, { exact: true }).click();
  await save(page);
  await expectSheet(name, "25 ans");
});

test("AC-04, AC-21: a mistake keeps what was typed and moves to the field to correct", async ({ page }) => {
  const name = unique("Pin");
  await createTree(page, name);
  await openPart(page, "origin");
  await input(page, fields.origin).fill("Marché");
  await input(page, fields.price).fill("cher");
  await save(page);
  await expect(input(page, fields.price)).toBeFocused();
  await expect(input(page, fields.price)).toHaveAccessibleDescription(fr.tree.errors.invalidPrice);
  await expect(input(page, fields.origin)).toHaveValue("Marché");
  await input(page, fields.price).fill("45");
  await save(page);
  await expect(part(page, "origin")).toContainText("Marché · 45,00");

  // The whole form behaves the same way.
  await page.getByRole("link", { name: fr.tree.edit }).click();
  await input(page, fields.price).fill("cher");
  await input(page, fields.species).fill("Pin sylvestre");
  await page.getByText(stage.cutting, { exact: true }).click();
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.fixErrors);
  await expect(input(page, fields.price)).toBeFocused();
  await expect(input(page, fields.price)).toHaveAccessibleDescription(fr.tree.errors.invalidPrice);
  await expect(input(page, fields.species)).toHaveValue("Pin sylvestre");
  await expect(input(page, stage.cutting)).toBeChecked();
  await input(page, fields.price).fill("50");
  await input(page, fields.name).fill("   ");
  await save(page);
  await expect(input(page, fields.name)).toHaveAccessibleDescription(fr.tree.errors.required);
  await input(page, fields.name).fill(name);
  await save(page);
  await expect(part(page, "species")).toContainText("Pin sylvestre");
});

test("AC-07: the list is filtered by name or species while typing", async ({ page }) => {
  const [first, second] = [unique("Le vieux"), unique("Le petit")];
  const species = unique("Genévrier");
  await createTree(page, first, species);
  await createTree(page, second);
  await page.goto("/");

  // An icon stands for a tree without photos.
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
  await expect(part(page, "species")).toContainText("Ficus retusa");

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

test("AC-03, AC-21: losing the connection while saving keeps everything typed", async ({ page, context }) => {
  const name = unique("Hors réseau");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await input(page, fr.newTree.name).fill(name);
  await context.setOffline(true);
  await page.getByRole("button", { name: fr.newTree.add }).click();
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await expect(input(page, fr.newTree.name)).toHaveValue(name);
  await context.setOffline(false);
  await page.getByRole("button", { name: fr.newTree.add }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);

  await openPart(page, "notes");
  await input(page, fields.notes).fill("Une longue note");
  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await expect(input(page, fields.notes)).toHaveValue("Une longue note");
  await context.setOffline(false);
  await save(page);
  await expect(part(page, "notes")).toContainText("Une longue note");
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

  await page.goBack();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(search).toHaveValue("introuvable");
});
