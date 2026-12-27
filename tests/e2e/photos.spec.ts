import { randomUUID } from "node:crypto";
import { readFileSync, truncateSync, writeFileSync } from "node:fs";
import { type Locator, type Page, expect } from "@playwright/test";
import { createTree, fr, input, save, signIn, test, unique } from "./fixtures.ts";

const { fields, view, problem, errors } = fr.photo;

// The phone is in New Zealand, almost two years ago: its day is never the one of the server.
test.use({ timezoneId: "Pacific/Auckland" });
const PHONE = { instant: "2025-01-15T22:30:00Z", day: "2025-01-16" };

const HEIC = { path: "tests/photos/iphone.heic", day: "2024-05-12" };
const ROTATED = { path: "tests/photos/rotated.jpg", day: "2023-10-01" };
const UNDATED = { path: "tests/photos/undated.jpg", day: PHONE.day };

const choose = (page: Page, ...files: string[]) => page.getByLabel(fr.photo.add).setInputFiles(files);
const gallery = (page: Page) => page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem");
const openGallery = (page: Page) => page.getByRole("link", { name: fr.photo.whole }).click();
const retry = (page: Page) => page.getByRole("button", { name: fr.photo.retry });
const about = (text: string, name: string) => text.replace("{{name}}", name);

const eventForm = (page: Page) => page.getByRole("group", { name: fr.photo.heading });
const openEventForm = (page: Page) => page.getByRole("link", { name: fr.journal.add }).click();
const journalEntries = (page: Page) => page.getByRole("listitem").filter({ hasText: fr.event.type.wiring });
const sheetShown = (page: Page) =>
  expect(page.getByRole("heading", { name: fr.journal.heading, exact: true })).toBeVisible();

/** Exactly the photos of these days, in this order. */
async function expectGallery(page: Page, days: string[]) {
  await expect
    .poll(() => gallery(page).locator("time").evaluateAll((all) => all.map((time) => time.getAttribute("datetime"))))
    .toEqual(days);
}

/** Decoded by the browser at the size of the copy expected, not merely present in the page. */
async function expectShown(image: Locator, width: number) {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(width);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
  await createTree(page, unique("Olivier"));
  await page.clock.setFixedTime(PHONE.instant);
});

test("AC-14, AC-17: photos sent together are sorted by date, and refused files do not stop the others", async ({
  page,
}, testInfo) => {
  const [text, empty, large] = ["notes.jpg", "vide.jpg", "enorme.jpg"].map((name) => testInfo.outputPath(name));
  writeFileSync(text, "Ceci n'est pas une photo.");
  writeFileSync(empty, "");
  writeFileSync(large, "");
  truncateSync(large, 50 * 1024 * 1024 + 1);

  await choose(page, ROTATED.path, text, UNDATED.path, empty, large, HEIC.path);

  await expectGallery(page, [UNDATED.day, HEIC.day, ROTATED.day]);
  await expect(page.getByRole("alert").getByRole("listitem")).toHaveText([
    about(problem.unsupported, "notes.jpg"),
    about(problem.unsupported, "vide.jpg"),
    about(problem.tooLarge, "enorme.jpg"),
  ]);
  // Trying again would change nothing.
  await expect(retry(page)).toBeHidden();

  await openGallery(page);
  await expect(page).toHaveURL(/\/photos$/);
  await expectGallery(page, [UNDATED.day, HEIC.day, ROTATED.day]);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2025", "2024", "2023"]);
});

test("AC-07, AC-15: a photo of the iPhone is shown everywhere and downloaded exactly as it was", async ({ page }) => {
  const name = await page.getByRole("heading", { level: 1 }).innerText();
  await choose(page, HEIC.path);
  await expectShown(gallery(page).locator("img"), 360);
  await expectShown(page.locator('main img[src$="/ecran"]'), 600);

  await gallery(page).getByRole("link").click();
  await expectShown(page.getByRole("img", { name: fr.photo.one }), 600);
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: fr.photo.original.split(" (")[0] }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^2024-05-12-.*\.heic$/);
  expect(readFileSync(await download.path()).equals(readFileSync(HEIC.path))).toBe(true);

  await page.getByRole("link", { name: fr.app.name, exact: true }).click();
  const tree = page.getByRole("listitem").filter({ hasText: name });
  await expect(tree.locator("img")).toHaveAttribute("src", /\/miniature$/);
  await expectShown(tree.locator("img"), 360);
});

test("AC-16, AC-17: the day of the phone is proposed, then corrected with a view", async ({ page, context }) => {
  await choose(page, UNDATED.path, HEIC.path);
  await expectGallery(page, [UNDATED.day, HEIC.day]);
  // Only the date that was not read in the file is to be checked.
  await expect(gallery(page).filter({ hasText: fr.photo.checkDate })).toHaveCount(1);
  await gallery(page).filter({ hasText: fr.photo.checkDate }).getByRole("link").click();

  await expect(input(page, fields.takenOn)).toHaveValue(PHONE.day);
  await expect(input(page, fields.takenOn)).toHaveAccessibleDescription(fr.photo.hints.takenOn);
  await expect(input(page, fields.view).getByRole("option")).toHaveText([fr.photo.noView, ...Object.values(view)]);
  await input(page, fields.view).selectOption(view.nebari);

  for (const [day, error] of [["", errors.invalidDate], ["2999-01-01", errors.future]]) {
    await input(page, fields.takenOn).fill(day);
    await save(page);
    await expect(input(page, fields.takenOn)).toHaveAccessibleDescription(new RegExp(error));
    await expect(input(page, fields.takenOn)).toBeFocused();
    await expect(input(page, fields.view)).toHaveValue("nebari");
  }

  await input(page, fields.takenOn).fill("2019-04-02");
  await context.setOffline(true);
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await context.setOffline(false);
  await save(page);

  await expect(page).toHaveURL(/\/photos$/);
  await expectGallery(page, [HEIC.day, "2019-04-02"]);
  await expect(gallery(page).last()).toContainText(view.nebari);
  await expect(page.getByText(fr.photo.checkDate)).toBeHidden();

  await gallery(page).last().getByRole("link").click();
  await expect(input(page, fields.takenOn)).toHaveValue("2019-04-02");
  await expect(input(page, fields.view)).toHaveValue("nebari");
});

test("AC-11: an event cannot be saved before its photos are sent, and a mistake keeps them", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/envoi?*", async (route) => {
    await released;
    await route.fallback();
  });

  await openEventForm(page);
  await input(page, fr.event.fields.type).selectOption(fr.event.type.custom);
  await choose(page, HEIC.path);
  // More photos, chosen while the first one is on its way.
  await choose(page, ROTATED.path);
  await expect(page.getByRole("status")).toHaveText(
    fr.photo.sending.replace("{{current}}", "1").replace("{{total}}", "2"),
  );
  await expect(page.getByRole("button", { name: fr.photo.wait })).toBeDisabled();
  await input(page, fr.event.fields.customType).press("Enter");
  await expect(page.getByRole("alert")).toBeHidden();

  release();
  await expect(eventForm(page).getByRole("img")).toHaveCount(2);
  await save(page);
  await expect(input(page, fr.event.fields.customType)).toHaveAccessibleDescription(fr.event.errors.customRequired);
  await expect(eventForm(page).getByRole("img")).toHaveCount(2);

  await input(page, fr.event.fields.type).selectOption(fr.event.type.wiring);
  await save(page);
  await sheetShown(page);
  await expect(journalEntries(page).getByRole("img")).toHaveCount(2);
  await expectShown(journalEntries(page).getByRole("img").first(), 360);
});

test("AC-11: a photo is added to an event and another taken off it, but both stay in the gallery", async ({ page }) => {
  await openEventForm(page);
  await input(page, fr.event.fields.type).selectOption(fr.event.type.wiring);
  await choose(page, HEIC.path);
  await expect(eventForm(page).getByRole("img")).toHaveCount(1);
  await save(page);
  await sheetShown(page);

  await journalEntries(page).getByRole("link").click();
  await expect(eventForm(page).getByRole("img")).toHaveCount(1);
  await choose(page, ROTATED.path);
  await expect(eventForm(page).getByRole("img")).toHaveCount(2);
  const kept = await eventForm(page).getByRole("img").last().getAttribute("src");
  await page.getByRole("button", { name: fr.event.removePhoto.replace("{{number}}", "1") }).click();
  await save(page);

  await expect(page).toHaveURL(/\/journal$/);
  await expect(journalEntries(page).getByRole("img")).toHaveCount(1);
  await expect(journalEntries(page).getByRole("img")).toHaveAttribute("src", kept!);

  await page.getByRole("link", { name: fr.journal.back }).click();
  await expectGallery(page, [HEIC.day, ROTATED.day]);
  // The photo that stayed leads back to its event, the other one no longer does.
  await gallery(page).first().getByRole("link").click();
  await expect(input(page, fields.takenOn)).toHaveValue(HEIC.day);
  await expect(page.getByRole("link", { name: fr.photo.event })).toBeHidden();
  await page.getByRole("link", { name: fr.photo.back }).click();
  await gallery(page).last().getByRole("link").click();
  await page.getByRole("link", { name: fr.photo.event }).click();
  await expect(eventForm(page).getByRole("img")).toHaveCount(1);
});

test("AC-11: an event whose answer was lost keeps its photo and is not recorded twice", async ({ page }) => {
  await openEventForm(page);
  await input(page, fr.event.fields.type).selectOption(fr.event.type.wiring);
  await choose(page, HEIC.path);
  await expect(eventForm(page).getByRole("img")).toHaveCount(1);

  await page.route(
    "**/nouveau.data*",
    async (route) => {
      await route.fetch({ maxRedirects: 0 });
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await save(page);
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await save(page);

  await sheetShown(page);
  await expect(journalEntries(page)).toHaveCount(1);
  await expect(journalEntries(page).getByRole("img")).toHaveCount(1);
  await expectGallery(page, [HEIC.day]);
});

test("AC-14: without a network the photos are kept, and trying again sends them", async ({ page, context }) => {
  await context.setOffline(true);
  await choose(page, HEIC.path, ROTATED.path);
  await expect(page.getByRole("alert").getByRole("listitem")).toHaveText([
    about(problem.failed, "iphone.heic"),
    about(problem.failed, "rotated.jpg"),
  ]);

  await context.setOffline(false);
  await retry(page).click();
  await expectGallery(page, [HEIC.day, ROTATED.day]);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("AC-14: a network lost between two photos leaves the page and the second photo to send again", async ({
  page,
}) => {
  let [posts, online] = [0, false];
  await page.route(/\/envoi\?|\.data/, async (route) => {
    const first = route.request().method() === "POST" && ++posts === 1;
    if (online || first) await route.fallback();
    else await route.abort("connectionreset");
  });
  await choose(page, HEIC.path, ROTATED.path);
  await expect.poll(() => posts).toBe(2);
  await expect(page.getByRole("alert")).toContainText(about(problem.failed, "rotated.jpg"));

  online = true;
  await retry(page).click();
  await expectGallery(page, [HEIC.day, ROTATED.day]);
});

test("AC-11, AC-14: a photo that does not go through can be stopped, and is never lost silently", async ({ page }) => {
  await openEventForm(page);
  await input(page, fr.event.fields.type).selectOption(fr.event.type.wiring);
  let blocked = true;
  await page.route("**/envoi?*", async (route) => {
    // Never answered, as on a network that hangs.
    if (!blocked) await route.fallback();
  });
  await choose(page, HEIC.path);
  await page.getByRole("button", { name: fr.photo.stop }).click();
  await expect(page.getByRole("alert")).toContainText(about(problem.stopped, "iphone.heic"));

  const questions: string[] = [];
  page.on("dialog", async (dialog) => {
    questions.push(dialog.message());
    await dialog.dismiss();
  });
  await save(page);
  await expect.poll(() => questions).toEqual([fr.photo.leave]);
  await page.getByRole("link", { name: fr.form.cancel }).click();
  await expect.poll(() => questions).toEqual([fr.photo.leave, fr.photo.leave]);
  await expect(input(page, fr.event.fields.type)).toHaveValue("wiring");

  blocked = false;
  await retry(page).click();
  await expect(eventForm(page).getByRole("img")).toHaveCount(1);
  await save(page);
  await sheetShown(page);
  await expect(journalEntries(page).getByRole("img")).toHaveCount(1);
  expect(questions).toHaveLength(2);
});

test("AC-09, AC-14: a photo sent does not hide that a watering was not saved", async ({ page }) => {
  await page.route("**/*.data*", (route) => route.abort("connectionreset"));
  await page.getByRole("button", { name: fr.journal.water }).click();
  await expect(page.getByRole("alert")).toHaveText(fr.tree.actionFailed);
  await choose(page, HEIC.path);
  await expectGallery(page, [HEIC.day]);
  await expect(page.getByRole("alert")).toHaveText(fr.tree.actionFailed);
});

test("AC-14: a photo whose answer was lost is not added twice when I try again", async ({ page }) => {
  let received = 0;
  await page.route(
    "**/envoi?*",
    async (route) => {
      // Playwright does not always see the content of a file sent as a body: it is given again.
      const answer = await route.fetch({ postData: readFileSync(UNDATED.path), maxRedirects: 0 });
      received = answer.status();
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await choose(page, UNDATED.path);
  await expect(page.getByRole("alert")).toContainText(about(problem.failed, "undated.jpg"));
  expect(received).toBe(200);

  await retry(page).click();
  await expect(page.getByRole("alert")).toBeHidden();
  await expectGallery(page, [UNDATED.day]);
  await page.reload();
  await expectGallery(page, [UNDATED.day]);
});

test("AC-01, AC-14: once the session has expired, I sign in elsewhere and send the photo again", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await choose(page, HEIC.path);
  await expect(page.getByRole("alert")).toContainText(about(problem.signedOut, "iphone.heic"));

  const tab = await context.newPage();
  await tab.goto("/connexion");
  await signIn(tab);
  await expect(tab).toHaveURL("/");
  await tab.close();

  await retry(page).click();
  await expectGallery(page, [HEIC.day]);
});

test("AC-01: the addresses of a real photo give nothing without a session", async ({ page, request }) => {
  await choose(page, HEIC.path);
  await expectGallery(page, [HEIC.day]);
  await gallery(page).getByRole("link").click();
  await expect(page).toHaveURL(/\/photos\/[^/]+$/);
  const photo = new URL(page.url()).pathname;
  const photos = photo.slice(0, photo.lastIndexOf("/"));

  for (const path of [photos, photo, `${photo}/miniature`, `${photo}/ecran`, `${photo}/original`]) {
    expect((await page.request.get(path)).status(), path).toBe(200);
    const refused = await request.get(path, { maxRedirects: 0 });
    expect(refused.status(), path).toBe(302);
    expect(refused.headers().location, path).toBe("/connexion");
    expect((await refused.body()).length, path).toBe(0);

    const data = await request.get(`${path}.data`, { maxRedirects: 0 });
    expect(await data.text(), path).toContain('"redirect","/connexion"');
    expect(await data.text(), path).not.toContain('"routes/');
  }

  const sent = await request.post(`${photos}/${randomUUID()}/envoi?jour=${PHONE.day}`, {
    data: readFileSync(ROTATED.path),
    maxRedirects: 0,
  });
  expect(sent.status()).toBe(302);
  await page.goto(photos);
  await expectGallery(page, [HEIC.day]);
});
