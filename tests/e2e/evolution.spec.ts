import { type Page, expect } from "@playwright/test";
import sharp from "sharp";
import { createTree, fr, input, save, signIn, test, unique } from "./fixtures.ts";

const { compare, measure } = fr;
const HEIC = { path: "tests/photos/iphone.heic", date: "12 mai 2024" };
const ROTATED = { path: "tests/photos/rotated.jpg", date: "1 octobre 2023" };
const UNDATED = { path: "tests/photos/undated.jpg", date: "16 janvier 2025" };

test.use({ timezoneId: "Pacific/Auckland" });

const about = (text: string, values: Record<string, string>) =>
  text.replace(/{{(\w+)}}/g, (_, name) => values[name]);
const gallery = (page: Page) => page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

async function addPhotos(page: Page, ...files: string[]) {
  await page.getByLabel(fr.photo.add).setInputFiles(files);
  await expect(gallery(page)).toHaveCount(files.length);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
  await createTree(page, unique("Olivier"));
  await page.clock.setFixedTime("2025-01-15T22:30:00Z");
});

test("AC-22: a photo is deleted after confirmation, and its addresses no longer answer", async ({ page }) => {
  await addPhotos(page, HEIC.path, ROTATED.path);
  await gallery(page).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/photos\/[^/]+$/);
  const photo = page.url();

  await button(page, fr.photo.delete).click();
  await button(page, fr.form.keep).click();
  await button(page, fr.photo.delete).click();
  await expect(page.getByRole("alert")).toHaveText(fr.photo.confirmDelete);
  await button(page, fr.form.confirmDelete).click();

  await expect(page).toHaveURL(/\/photos$/);
  await expect(page.getByRole("listitem")).toHaveCount(1);
  for (const size of ["", "/miniature", "/ecran", "/original"]) {
    expect((await page.request.get(photo + size)).status(), size).toBe(404);
  }
  // One photo is not enough to compare.
  await expect(link(page, compare.open)).toBeHidden();
  await page.goto(photo.replace(/photos\/.*/, "comparer"));
  await expect(page).toHaveURL(/\/photos$/);
});

const side = (page: Page, name: "before" | "after") =>
  page.getByRole("button", { name: new RegExp(`^${compare[name]} `) });

test("AC-23, AC-24: an oldest and a latest photo are compared at once, in three ways", async ({ page }) => {
  await addPhotos(page, HEIC.path, ROTATED.path, UNDATED.path);
  await link(page, compare.open).click();
  await expect(side(page, "before")).toContainText(ROTATED.date);
  await expect(side(page, "after")).toContainText(UNDATED.date);

  const [before, after] = [compare.before, compare.after].map((name) => page.getByRole("img", { name, exact: true }));
  for (const image of [before, after]) {
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  }

  // A finger on the picture moves the slider.
  const box = (await after.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
  await page.mouse.up();
  await expect(page.getByLabel(compare.position)).toHaveValue("25");

  await page.getByText(compare.mode.overlay, { exact: true }).click();
  await page.getByLabel(compare.opacity, { exact: true }).and(page.getByRole("slider")).fill("80");
  await expect(before.locator("../..")).toHaveCSS("opacity", "0.8");

  await page.getByText(compare.mode.side, { exact: true }).click();
  await expect(page.getByRole("figure")).toHaveText([ROTATED.date, UNDATED.date]);

  await side(page, "before").click();
  await page.getByRole("list", { name: compare.choose.before }).getByRole("link", { name: HEIC.date }).click();
  await expect(side(page, "before")).toContainText(HEIC.date);
  await expect(side(page, "after")).toContainText(UNDATED.date);

  // The oldest of the two always comes first.
  await side(page, "after").click();
  await page.getByRole("list", { name: compare.choose.after }).getByRole("link", { name: ROTATED.date }).click();
  await expect(side(page, "before")).toContainText(ROTATED.date);
  await expect(side(page, "after")).toContainText(HEIC.date);
});

test("AC-23: a photo is compared from its own page", async ({ page }) => {
  await addPhotos(page, HEIC.path, ROTATED.path, UNDATED.path);
  await gallery(page).filter({ hasText: HEIC.date }).getByRole("link").click();
  await link(page, compare.open).click();
  await expect(side(page, "before")).toContainText(ROTATED.date);
  await expect(side(page, "after")).toContainText(HEIC.date);
});

test("AC-25: the older photo is placed with a finger, the keyboard or the sliders", async ({ page }) => {
  await addPhotos(page, HEIC.path, ROTATED.path);
  await link(page, compare.open).click();
  const before = page.getByRole("img", { name: compare.before, exact: true });
  const matrix = () => before.locator("..").evaluate((image) => {
    const { a, b, e, f } = new DOMMatrix(getComputedStyle(image).transform);
    const { offsetWidth, offsetHeight } = image as HTMLElement;
    return [Math.hypot(a, b), e / offsetWidth, f / offsetHeight].map((value) => Math.round(value * 100) / 100);
  });
  await button(page, compare.adjust).click();
  expect(await matrix()).toEqual([1, 0, 0]);

  const stage = page.getByRole("group", { name: compare.adjustKeys });
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 50);
  await page.mouse.down();
  await page.mouse.move(box.x + 50 + box.width / 10, box.y + 50 + box.height / 5);
  await page.mouse.up();
  await expect.poll(matrix).toEqual([1, 0.1, 0.2]);

  await stage.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect.poll(matrix).toEqual([1, 0.09, 0.19]);
  await page.getByLabel(compare.size).fill("1.5");
  await page.getByLabel(compare.angle).fill("10");
  await expect.poll(matrix).toEqual([1.5, 0.09, 0.19]);

  // Kept when comparing, until it is started again.
  await button(page, compare.done).click();
  await expect.poll(matrix).toEqual([1.5, 0.09, 0.19]);
  await button(page, compare.adjust).click();
  await button(page, compare.reset).click();
  await expect.poll(matrix).toEqual([1, 0, 0]);
});

test("AC-25: an older photo of another shape is not cut: what is beyond the edges can be brought back", async ({ page }, testInfo) => {
  const wide = testInfo.outputPath("wide.png");
  await sharp({ create: { width: 800, height: 400, channels: 3, background: "red" } }).png().toFile(wide);
  await addPhotos(page, wide, HEIC.path);
  await link(page, compare.open).click();
  // The wide photo has no date: sent today, it is the latest, and the upright one is placed over it.
  const [before, after] = [compare.before, compare.after].map((name) => page.getByRole("img", { name, exact: true }));
  const boxes = async () => [(await before.boundingBox())!, (await after.boundingBox())!];
  await expect
    .poll(async () => {
      const [{ width, height }] = await boxes();
      return Math.round((width / height) * 100) / 100;
    })
    .toBe(0.75);
  // It covers the picture.
  const [first, second] = await boxes();
  expect(first.width).toBeGreaterThanOrEqual(second.width - 1);
  expect(first.height).toBeGreaterThanOrEqual(second.height - 1);
});

const readings = (page: Page, name: string) =>
  page.getByRole("list", { name: about(measure.readings, { name }) }).getByRole("listitem");
const amount = (page: Page, name: string) => page.getByRole("listitem").getByLabel(name);

test("AC-26, AC-29, AC-30: what I measured is recorded in one go, drawn, corrected and deleted", async ({ page }) => {
  await link(page, measure.add).click();
  await expect(input(page, measure.fields.measuredOn)).toHaveValue("2025-01-16");
  await input(page, measure.fields.measuredOn).fill("2023-01-16");
  await amount(page, measure.kind.height).fill("40");
  await amount(page, measure.kind.trunkDiameter).fill("3,2");
  await save(page);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([measure.kind.height, measure.kind.trunkDiameter]);
  await expect(page.getByRole("img")).toHaveCount(0); // A single reading has no curve.

  await link(page, measure.add).click();
  await expect(page.getByRole("listitem").filter({ hasText: measure.kind.height }).first()).toContainText(
    about(measure.last, { value: "40", unit: "cm", date: "16 janvier 2023" }),
  );
  await amount(page, measure.kind.height).fill("46");
  await input(page, measure.fields.method).selectOption(measure.method.photo);
  await save(page);

  await expect(readings(page, measure.kind.height)).toHaveCount(2);
  await expect(readings(page, measure.kind.height).first()).toContainText("≈ 46 cm");
  await expect(readings(page, measure.kind.height).first()).toContainText(measure.method.photo);
  const since = about(measure.changeAbout, { change: "+6", unit: "cm", date: "16 janvier 2023" });
  const pace = about(measure.pace, { change: "+3", unit: "cm" });
  await expect(page.getByText(`${since} ${pace}`)).toBeVisible();
  await expect(page.getByText(measure.hollow)).toBeVisible();
  const curve = page.getByRole("img", { name: about(measure.curve, { name: measure.kind.height }) });
  await expect(curve).toBeVisible();

  // The reminder does not turn an estimate into a measure.
  await link(page, measure.add).click();
  await expect(page.getByText(about(measure.last, { value: "≈ 46", unit: "cm", date: "16 janvier 2025" }))).toBeVisible();
  await link(page, fr.form.cancel).click();

  await readings(page, measure.kind.height).last().getByRole("link").click();
  await input(page, measure.fields.value).fill("beaucoup");
  await save(page);
  await expect(input(page, measure.fields.value)).toHaveAccessibleDescription(measure.errors.invalidValue);
  await input(page, measure.fields.value).fill("41,5");
  await input(page, measure.fields.uncertainty).fill("0,5");
  await save(page);
  await expect(readings(page, measure.kind.height).last()).toContainText("41,5 ± 0,5 cm");

  await readings(page, measure.kind.height).first().getByRole("link").click();
  await button(page, measure.delete).click();
  await button(page, fr.form.confirmDelete).click();
  await expect(readings(page, measure.kind.height)).toHaveCount(1);
  await expect(curve).toBeHidden();

  await link(page, fr.journal.back).click();
  await expect(page.getByRole("list", { name: measure.heading }).getByRole("listitem")).toHaveCount(2);
});

test("AC-26, AC-27, AC-28: another measure has its name, unit and reference point, and nothing typed is lost", async ({
  page,
  context,
}) => {
  await link(page, measure.add).click();
  await save(page);
  await expect(amount(page, measure.kind.height)).toHaveAccessibleDescription(measure.errors.nothing);
  await expect(amount(page, measure.kind.height)).toBeFocused();

  await amount(page, measure.kind.height).fill("40");
  await page.getByText(measure.other, { exact: true }).click();
  await expect(input(page, measure.fields.kind).getByRole("option")).toHaveText(Object.values(measure.kind));
  await input(page, measure.fields.value).fill("250");
  await input(page, measure.fields.unit).selectOption("mm");
  await save(page);
  await expect(input(page, measure.fields.label)).toHaveAccessibleDescription(measure.errors.labelRequired);
  await expect(input(page, measure.fields.label)).toBeFocused();
  await expect(amount(page, measure.kind.height)).toHaveValue("40");

  await input(page, measure.fields.label).fill("Longueur du pot");
  await input(page, measure.fields.point).fill("au bord");
  await button(page, measure.another).click();
  await page.getByLabel(measure.fields.kind, { exact: true }).last().selectOption(measure.kind.leafLength);
  await page.getByLabel(measure.fields.value, { exact: true }).last().fill("12");
  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert").filter({ hasText: fr.form.notSaved })).toBeVisible();
  await context.setOffline(false);
  await save(page);
  await expect(readings(page, "Longueur du pot · au bord")).toContainText(["250 mm"]);
  await expect(readings(page, measure.kind.leafLength)).toContainText(["12 mm"]);
  await expect(readings(page, measure.kind.height)).toHaveCount(1);

  // Followed from now on: proposed with the others.
  await link(page, measure.add).click();
  await expect(amount(page, "Longueur du pot · au bord")).toBeVisible();
});

test("AC-01: the measures and the comparison give nothing without a session", async ({ page, request }) => {
  const tree = new URL(page.url()).pathname;
  for (const path of [`${tree}/mesures`, `${tree}/mesures/nouvelles`, `${tree}/comparer`]) {
    const refused = await request.get(path, { maxRedirects: 0 });
    expect(refused.status(), path).toBe(302);
    expect(refused.headers().location, path).toBe("/connexion");
  }
});
