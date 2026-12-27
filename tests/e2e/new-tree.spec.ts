import { rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { type Page, expect } from "@playwright/test";
import sharp from "sharp";
import { fr, input, openPart, part, signIn, test, unique } from "./fixtures.ts";

const { newTree } = fr;
const PHOTO = "tests/photos/rotated.jpg";
const JAPANESE = { commonName: "Érable du Japon", scientificName: "Acer palmatum", certainty: "likely" };
const TRIDENT = { commonName: "Érable de Burger", scientificName: "Acer buergerianum", certainty: "possible" };

type Request = { authorization?: string; store: boolean; input: { content: Record<string, string>[] }[] };

/** Takes the place of OpenAI: no test may reach it. */
let openai: Server;
let requests: Request[];
let answer: () => Promise<object | number>;

const completed = (...species: object[]) => ({
  status: "completed",
  output: [
    { type: "reasoning", summary: [] },
    { type: "message", content: [{ type: "output_text", text: JSON.stringify({ species }) }] },
  ],
});

test.use({ baseURL: "http://localhost:4177" });

test.beforeAll(async () => {
  openai = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push({ ...JSON.parse(body), authorization: request.headers.authorization });
    const result = await answer();
    response.writeHead(typeof result === "number" ? result : 200, { "content-type": "application/json" });
    response.end(JSON.stringify(typeof result === "number" ? { error: {} } : result));
  });
  await new Promise<void>((resolve) => openai.listen(4176, resolve));
});
test.afterAll(() => {
  openai.closeAllConnections();
  openai.close();
});

test.beforeEach(async ({ page }) => {
  requests = [];
  answer = async () => completed();
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: fr.trees.add }).click();
  await expect(title(page)).toHaveText(fr.tree.new);
});

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const choosePhoto = (page: Page, file = PHOTO) => page.getByLabel(newTree.choosePhoto).setInputFiles(file);
const add = (page: Page) => page.getByRole("button", { name: newTree.add });
const go = (page: Page) => page.getByRole("button", { name: newTree.continue, exact: true });
const option = (page: Page, name: string) => page.getByRole("radio", { name });

test("AC-20: a photo is enough: the species is proposed, confirmed, and the photo is in the tree", async ({ page }) => {
  answer = async () => completed(JAPANESE, TRIDENT);
  await choosePhoto(page);
  await expect(title(page)).toHaveText(newTree.confirm);
  await expect(title(page)).toBeFocused();
  await expect(page.getByText(newTree.from.photo)).toBeVisible();
  await expect(option(page, `${JAPANESE.commonName} Acer palmatum ${newTree.certainty.likely}`)).toBeChecked();
  await expect(input(page, newTree.name)).toHaveValue(JAPANESE.commonName);

  // The name follows the species until I type mine.
  await option(page, TRIDENT.commonName).check();
  await expect(input(page, newTree.name)).toHaveValue(TRIDENT.commonName);
  const name = unique("Burger");
  await input(page, newTree.name).fill(name);
  await option(page, JAPANESE.commonName).check();
  await expect(input(page, newTree.name)).toHaveValue(name);
  await add(page).click();

  await expect(title(page)).toHaveText(name);
  await expect(part(page, "species")).toContainText("Érable du Japon · Acer palmatum");
  await expect(page.getByRole("list", { name: fr.photo.heading }).locator("time")).toHaveAttribute(
    "datetime",
    "2023-10-01",
  );
});

test("AC-20: only a small copy without metadata leaves the server", async ({ page }) => {
  await choosePhoto(page, "tests/photos/iphone.heic");
  await expect(title(page)).toHaveText(newTree.nothing);
  expect(requests).toHaveLength(1);
  const [{ authorization, store, input: sent }] = requests;
  expect(authorization).toBe("Bearer sk-test");
  expect(store).toBe(false);
  const image = sent[0].content.find(({ type }) => type === "input_image")!.image_url;
  const { format, width, height, exif, xmp, iptc } = await sharp(
    Buffer.from(image.replace("data:image/webp;base64,", ""), "base64"),
  ).metadata();
  expect(format).toBe("webp");
  expect(Math.max(width, height)).toBeLessThanOrEqual(1024);
  expect([exif, xmp, iptc]).toEqual([undefined, undefined, undefined]);
});

test("AC-20: a name is enough too, and an uncertain species is never chosen for me", async ({ page }) => {
  answer = async () => completed(TRIDENT);
  await go(page).click();
  await expect(input(page, newTree.name)).toHaveAccessibleDescription(fr.tree.errors.required);
  await expect(input(page, newTree.name)).toBeFocused();
  expect(requests).toHaveLength(0);

  const name = unique("Érable du balcon");
  await input(page, newTree.name).fill(name);
  await go(page).click();
  await expect(page.getByText(newTree.from.name)).toBeVisible();
  expect(requests[0].input[0].content).toHaveLength(1);
  expect(requests[0].input[0].content[0].text).toContain(name);
  await expect(option(page, newTree.unknown)).toBeChecked();
  await add(page).click();

  await expect(title(page)).toHaveText(name);
  await expect(part(page, "species")).toHaveText(fr.tree.parts.species);
});

test("AC-20: when OpenAI fails, the tree is added all the same", async ({ page }) => {
  answer = async () => 401;
  await choosePhoto(page);
  await expect(page.getByText(newTree.failed)).toBeVisible();
  await add(page).click();
  await expect(input(page, newTree.name)).toHaveAccessibleDescription(fr.tree.errors.required);
  const name = unique("Sans espèce");
  await input(page, newTree.name).fill(name);
  await add(page).click();
  await expect(title(page)).toHaveText(name);
  await expect(page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem")).toHaveCount(1);
});

test("AC-20: I do not have to wait for the answer, which then changes nothing", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  answer = async () => {
    await released;
    return completed(JAPANESE);
  };
  await choosePhoto(page);
  await expect(title(page)).toHaveText(newTree.readingPhoto);
  await expect.poll(() => requests.length).toBe(1);
  await page.getByRole("button", { name: newTree.skip }).click();
  await expect(title(page)).toHaveText(newTree.nameIt);
  release();
  const name = unique("Pressé");
  await input(page, newTree.name).fill(name);
  await expect(option(page, JAPANESE.commonName)).toBeHidden();
  await add(page).click();
  await expect(title(page)).toHaveText(name);
  await expect(part(page, "species")).toHaveText(fr.tree.parts.species);
});

test("AC-14, AC-20: a photo that is not sent is never lost silently", async ({ page, context }) => {
  await context.setOffline(true);
  await choosePhoto(page);
  await expect(page.getByRole("alert")).toContainText(fr.photo.problem.failed.replace("{{name}}", "rotated.jpg"));
  await expect(add(page)).toBeDisabled();
  await context.setOffline(false);
  answer = async () => completed(JAPANESE);
  await page.getByRole("button", { name: fr.photo.retry }).click();
  await expect(option(page, JAPANESE.commonName)).toBeChecked();

  // The answer to the first attempt is lost: trying again adds neither a second tree nor a second photo.
  const name = unique("Deux fois");
  await input(page, newTree.name).fill(name);
  await page.route(
    "**/nouveau.data*",
    async (route) => {
      await route.fetch({ maxRedirects: 0 });
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await add(page).click();
  await expect(page.getByRole("alert")).toHaveText(fr.form.notSaved);
  await add(page).click();
  await expect(title(page)).toHaveText(name);
  await expect(page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem")).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByRole("link", { name })).toHaveCount(1);
});

test("AC-20: a file that is not a photo is refused, and I can start again", async ({ page }) => {
  await choosePhoto(page, "tests/photos/README.md");
  await expect(page.getByRole("alert")).toContainText("README.md");
  await expect(page.getByRole("button", { name: fr.photo.retry })).toBeHidden();
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: newTree.restart }).click();
  await expect(title(page)).toHaveText(fr.tree.new);
  await choosePhoto(page);
  await expect(title(page)).toHaveText(newTree.nothing);
});

test("AC-20: a photo waiting for its tree is not lost by leaving or by the server", async ({ page }) => {
  const questions: string[] = [];
  page.on("dialog", async (dialog) => {
    questions.push(dialog.message());
    await dialog.dismiss();
  });
  answer = async () => completed(JAPANESE);
  await choosePhoto(page);
  await expect(title(page)).toHaveText(newTree.confirm);
  await page.getByRole("link", { name: fr.app.name, exact: true }).click();
  await expect.poll(() => questions).toEqual([newTree.leave]);
  await expect(title(page)).toHaveText(newTree.confirm);

  // The server no longer has it: nothing is saved without it, and it is sent again.
  rmSync(`${test.info().config.rootDir}/../../test-results/data-proposing/photos/drafts`, { recursive: true });
  const name = unique("Retrouvé");
  await input(page, newTree.name).fill(name);
  await add(page).click();
  await expect(page.getByRole("alert")).toContainText("rotated.jpg");
  await page.getByRole("button", { name: fr.photo.retry }).click();
  await expect(page.getByText(newTree.from.both)).toBeVisible();
  await add(page).click();
  await expect(title(page)).toHaveText(name);
  await expect(page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem")).toHaveCount(1);
  expect(questions).toHaveLength(1);
});

test("AC-21: closing a part asks before losing what was typed", async ({ page }) => {
  await input(page, newTree.name).fill(unique("Distrait"));
  await go(page).click();
  await add(page).click();
  await openPart(page, "notes");
  await input(page, fr.tree.fields.notes).fill("Une longue note");
  const questions: string[] = [];
  page.once("dialog", async (dialog) => {
    questions.push(dialog.message());
    await dialog.dismiss();
  });
  await page.mouse.click(5, 5);
  await expect.poll(() => questions).toEqual([fr.form.leave]);
  await expect(input(page, fr.tree.fields.notes)).toHaveValue("Une longue note");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: fr.tree.sheet.close }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(part(page, "notes")).toHaveText(fr.tree.parts.notes);
});
