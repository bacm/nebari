import { type Page, expect } from "@playwright/test";
import { createTree, fr, input, save, signIn, test, unique } from "./fixtures.ts";

const { design } = fr;
const HEIC = { path: "tests/photos/iphone.heic", date: "12 mai 2024" };
const ROTATED = { path: "tests/photos/rotated.jpg", date: "1 octobre 2023" };

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });
const surface = (page: Page) => page.getByRole("group", { name: design.surface });
const photo = (page: Page) => surface(page).locator("img");
/** The marks on the photo of the page, by pen. */
const marks = (page: Page, pen: string) => page.locator(`[aria-label="${design.surface}"] [data-pen="${pen}"]`);
const futures = (page: Page) => page.getByRole("list", { name: design.heading }).getByRole("listitem");
const content = (page: Page) => page.getByRole("list", { name: design.content }).getByRole("listitem");
const count = (key: keyof typeof design.count, n: number) => design.count[key].replace("{{count}}", String(n));
const pick = (page: Page, tool: keyof typeof design.tool) => page.getByText(design.tool[tool], { exact: true }).click();

/** Draws through points given as parts of the photo. */
async function draw(page: Page, ...points: [number, number][]) {
  const box = (await photo(page).boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps: 4 });
  await page.mouse.up();
}

/** Two fingers that move away from each other, then leave one after the other. */
async function pinch(page: Page) {
  await surface(page).evaluate((element) => {
    element.setPointerCapture = () => {}; // Refuses fingers that are not real.
    const { left, top, width, height } = element.getBoundingClientRect();
    const send = (type: string, pointerId: number, x: number) =>
      element.dispatchEvent(
        new PointerEvent(type, {
          pointerId,
          bubbles: true,
          pointerType: "touch",
          clientX: left + width / 2 + x,
          clientY: top + height / 2,
        }),
      );
    send("pointerdown", 11, -40);
    send("pointermove", 11, -50);
    send("pointerdown", 12, 50);
    send("pointermove", 12, 150);
    send("pointerup", 12, 150);
    send("pointermove", 11, 40); // The finger left behind does not draw.
    send("pointerup", 11, 40);
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
  await createTree(page, unique("Olivier"));
  await expect(link(page, design.first)).toBeHidden(); // Nothing to draw on yet.
  await page.getByLabel(fr.photo.add).setInputFiles([HEIC.path, ROTATED.path]);
  await expect(page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem")).toHaveCount(2);
});

test("AC-32, AC-33, AC-34, AC-36, AC-37: I draw a future, then a variant, and go from one to the other", async ({ page }) => {
  const tree = page.url();
  await link(page, design.first).click();
  await expect(button(page, fr.form.save)).toBeDisabled();

  await draw(page, [0.5, 0.9], [0.5, 0.5], [0.6, 0.3]);
  await expect(marks(page, "keep")).toHaveCount(1);
  await pick(page, "cut");
  await draw(page, [0.5, 0.6], [0.2, 0.55]);
  await draw(page, [0.5, 0.4], [0.8, 0.35]);
  await pick(page, "silhouette");
  await draw(page, [0.2, 0.5], [0.5, 0.1], [0.8, 0.5]);
  await expect(marks(page, "silhouette")).toHaveCount(1);
  await expect(surface(page).locator("[data-veil]")).toHaveCount(1);

  await button(page, design.undo).click();
  await expect(surface(page).locator("[data-veil]")).toHaveCount(0);
  await button(page, design.redo).click();
  await expect(marks(page, "silhouette")).toHaveCount(1);

  await pick(page, "eraser");
  const box = (await photo(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.37);
  await expect(marks(page, "cut")).toHaveCount(1);
  await expect(marks(page, "keep")).toHaveCount(1);

  await save(page);
  await expect(page.getByRole("heading", { level: 1, name: "Futur 1" })).toBeVisible();
  await expect(content(page)).toHaveText([count("keep_one", 1), count("cut_one", 1), count("silhouette_one", 1)]);
  await expect(page.getByText(HEIC.date)).toBeVisible();

  // The drawing can be hidden.
  const drawing = page.getByRole("img", { name: new RegExp(count("keep_one", 1)) });
  await expect(drawing).toBeVisible();
  await button(page, design.bare).click();
  await expect(drawing).toBeHidden();
  await button(page, design.drawn).click();
  await expect(drawing).toBeVisible();

  await link(page, design.variant).click();
  await expect(marks(page, "cut")).toHaveCount(1);
  await pick(page, "wire");
  await draw(page, [0.5, 0.5], [0.8, 0.6]);
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name: "Futur 2" })).toBeVisible();
  await expect(content(page)).toHaveCount(4);

  await futures(page).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Futur 1" })).toBeVisible();
  await expect(content(page)).toHaveCount(3); // The variant did not change it.

  await link(page, design.edit).click();
  await input(page, design.fields.name).fill("");
  await save(page);
  await expect(input(page, design.fields.name)).toHaveAccessibleDescription(design.errors.required);
  await input(page, design.fields.name).fill("Cascade");
  await input(page, design.fields.notes).fill("D’abord le tronc.");
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name: "Cascade" })).toBeVisible();
  await expect(page.getByText("D’abord le tronc.")).toBeVisible();

  await link(page, design.redraw).click();
  await draw(page, [0.4, 0.8], [0.2, 0.8]);
  await save(page);
  await expect(content(page).first()).toHaveText(count("keep_other", 2));

  await button(page, design.delete).click();
  await button(page, fr.form.confirmDelete).click();
  await expect(page).toHaveURL(tree.replace(/\?.*/, ""));
  await expect(futures(page)).toHaveCount(1);
  await expect(futures(page)).toContainText("Futur 2");
});

test("AC-34: two fingers enlarge the photo, and neither draw nor erase", async ({ page }) => {
  await link(page, design.first).click();
  await draw(page, [0.2, 0.5], [0.8, 0.5]);
  await expect(marks(page, "keep")).toHaveCount(1);
  await pinch(page);
  await expect(marks(page, "keep")).toHaveCount(1);
  page.once("dialog", (dialog) => void dialog.accept()); // Not saved.
  await page.reload();

  await draw(page, [0.2, 0.5], [0.8, 0.5]);
  await expect(marks(page, "keep")).toHaveCount(1);
  await pick(page, "eraser");
  const before = (await photo(page).boundingBox())!;
  await pinch(page);
  await expect.poll(async () => (await photo(page).boundingBox())!.width / before.width).toBeCloseTo(2, 1);
  await expect(marks(page, "keep")).toHaveCount(1);

  // Drawn where the finger is, on the enlarged photo.
  await pick(page, "cut");
  const area = (await surface(page).boundingBox())!;
  const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 3 });
  await page.mouse.up();
  const drawn = (await marks(page, "cut").boundingBox())!;
  expect(Math.abs(drawn.x + drawn.width / 2 - (x + 30))).toBeLessThan(3);
  expect(Math.abs(drawn.y + drawn.height / 2 - y)).toBeLessThan(3);
});

test("AC-35: a drawing survives a lost connection, is saved once, and is not left by mistake", async ({ page, context }) => {
  const tree = page.url();
  await link(page, design.first).click();
  await draw(page, [0.2, 0.2], [0.4, 0.2]);

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe(design.leave);
    void dialog.dismiss();
  });
  await link(page, design.quit).click();
  await expect(marks(page, "keep")).toHaveCount(1);

  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(design.notSaved);
  await expect(marks(page, "keep")).toHaveCount(1);
  await context.setOffline(false);
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name: "Futur 1" })).toBeVisible();
  await page.goto(tree);
  await expect(futures(page)).toHaveCount(1);
});

test("AC-35: while saving, nothing can be drawn, and an expired session does not lose the drawing", async ({ page, context }) => {
  await link(page, design.first).click();
  await draw(page, [0.2, 0.2], [0.4, 0.2]);
  const cookies = await context.cookies();
  await context.clearCookies();
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(design.signedOut);
  await context.addCookies(cookies);

  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(/avenir\/nouveau/, async (route) => {
    await held;
    await route.continue();
  });
  await save(page);
  await expect(button(page, fr.form.saving)).toBeVisible();
  await draw(page, [0.2, 0.6], [0.4, 0.6]);
  await expect(marks(page, "keep")).toHaveCount(1);
  answer();
  await expect(content(page)).toHaveText([count("keep_one", 1)]);
});

test("AC-32, AC-38: I draw on a chosen photo, and deleting it says that the future goes too", async ({ page }) => {
  const tree = page.url();
  await page.getByRole("list", { name: fr.photo.heading }).getByRole("link", { name: ROTATED.date }).click();
  await expect(page).toHaveURL(/\/photos\/[^/]+$/);
  const chosen = page.url();
  await link(page, design.drawHere).click();
  await draw(page, [0.2, 0.2], [0.4, 0.2]);
  await save(page);
  await expect(page.getByText(ROTATED.date)).toBeVisible();

  await page.goto(chosen);
  await button(page, fr.photo.delete).click();
  await expect(page.getByRole("alert")).toContainText(fr.photo.confirmDeleteDesigns);
  await button(page, fr.form.confirmDelete).click();
  await expect(page).toHaveURL(/\/photos$/);
  await page.goto(tree);
  await expect(link(page, design.first)).toBeVisible();
});

test("AC-01: the drawings give nothing without a session", async ({ page, request }) => {
  const tree = new URL(page.url()).pathname;
  for (const path of [`${tree}/avenir/nouveau`, `${tree}/avenir/x`, `${tree}/avenir/x/dessin`]) {
    const refused = await request.get(path, { maxRedirects: 0 });
    expect(refused.status(), path).toBe(302);
    expect(refused.headers().location, path).toBe("/connexion");
  }
});
