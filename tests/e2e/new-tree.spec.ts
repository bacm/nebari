import { createServer, type Server } from "node:http";
import { type Page, expect } from "@playwright/test";
import { fr, input, openPart, part, signIn, test, unique } from "./fixtures.ts";

const { newTree, identify } = fr;
const add = (page: Page) => page.getByRole("button", { name: newTree.add });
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
const choose = (page: Page, ...files: string[]) => page.getByLabel(newTree.choose).setInputFiles(files);
const proposal = (page: Page, name: string) => page.getByRole("button", { name });
const photos = (page: Page) => page.getByRole("list", { name: fr.photo.heading }).getByRole("listitem");
const images = ({ input: [{ content }] }: Request) => content.filter(({ type }) => type === "input_image");

test("AC-20: several photos, then one touch: the tree has its photos, its name and its species", async ({ page }) => {
  answer = async () => completed(JAPANESE, TRIDENT);
  await choose(page, PHOTO, "tests/photos/iphone.heic", "tests/photos/undated.jpg", "tests/photos/undated.jpg");
  await expect(title(page)).toHaveText(fr.tree.unnamed);
  await expect(photos(page)).toHaveCount(4);
  await expect(page.getByText(identify.from.photos)).toBeVisible();
  // One question for all the photos, and three of them at most.
  expect(requests).toHaveLength(1);
  expect(images(requests[0])).toHaveLength(3);
  expect(requests[0].authorization).toBe("Bearer sk-test");
  expect(requests[0].store).toBe(false);

  await expect(proposal(page, TRIDENT.commonName)).toContainText(identify.certainty.possible);
  await proposal(page, JAPANESE.commonName).click();
  await expect(title(page)).toHaveText(JAPANESE.commonName);
  await expect(part(page, "species")).toContainText("Érable du Japon · Acer palmatum");
  await expect(page.getByText(identify.confirm)).toBeHidden();

  // Going back does not lead to adding it again.
  await page.goBack();
  await expect(title(page)).toHaveText(fr.trees.title);
});

test("AC-14, AC-20: the camera gives a photo, and another one asks the question again", async ({ page }) => {
  await page.getByLabel(newTree.take).setInputFiles(PHOTO);
  await expect(page.getByText(identify.nothing)).toBeVisible();
  answer = async () => completed(TRIDENT);
  await page.getByLabel(fr.photo.add).setInputFiles("tests/photos/iphone.heic");
  await expect(proposal(page, TRIDENT.commonName)).toBeVisible();
  expect(requests.map((request) => images(request).length)).toEqual([1, 2]);

  // My name is kept with the species I touch. The Enter key saves the name, not a species.
  const name = unique("Burger");
  await input(page, identify.own).fill(name);
  await input(page, identify.own).press("Enter");
  await expect(title(page)).toHaveText(name);
  await expect(part(page, "species")).toHaveText(fr.tree.parts.species);
  await proposal(page, TRIDENT.commonName).click();
  await expect(part(page, "species")).toContainText(TRIDENT.scientificName);
  await expect(title(page)).toHaveText(name);
  expect(requests).toHaveLength(2);
});

test("AC-20: a name is enough too, and I can leave the species unknown", async ({ page }) => {
  answer = async () => completed(TRIDENT);
  await add(page).click();
  await expect(input(page, newTree.name)).toHaveAccessibleDescription(fr.tree.errors.required);
  await expect(input(page, newTree.name)).toBeFocused();

  const name = unique("Érable du balcon");
  await input(page, newTree.name).fill(name);
  await add(page).click();
  await expect(title(page)).toHaveText(name);
  await expect(page.getByText(identify.from.name)).toBeVisible();
  expect(images(requests[0])).toHaveLength(0);
  expect(requests[0].input[0].content[0].text).toContain(name);

  // Coming back does not ask, nor pay, again.
  await page.reload();
  await expect(proposal(page, TRIDENT.commonName)).toBeVisible();
  await page.getByRole("button", { name: identify.later }).click();
  await expect(proposal(page, TRIDENT.commonName)).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: identify.ask })).toBeVisible();
  expect(requests).toHaveLength(1);
  await expect(part(page, "species")).toHaveText(fr.tree.parts.species);
});

test("AC-20: when OpenAI fails, the tree is there all the same and I can ask again", async ({ page }) => {
  answer = async () => 401;
  await choose(page, PHOTO);
  await expect(page.getByText(identify.failed)).toBeVisible();
  await expect(photos(page)).toHaveCount(1);
  answer = async () => completed(JAPANESE);
  await page.getByRole("button", { name: identify.again }).click();
  await expect(proposal(page, JAPANESE.commonName)).toBeVisible();
});

test("AC-14, AC-20: without a network nothing is lost, and nothing is added twice", async ({ page, context }) => {
  const questions: string[] = [];
  page.on("dialog", async (dialog) => {
    questions.push(dialog.message());
    await dialog.dismiss();
  });
  const name = unique("Deux photos");
  await input(page, newTree.name).fill(name);
  await context.setOffline(true);
  await page.getByLabel(newTree.take).setInputFiles(PHOTO);
  await expect(page.getByRole("alert")).toContainText(fr.form.notSaved);
  await page.getByRole("link", { name: fr.form.cancel }).click();
  await expect.poll(() => questions).toEqual([fr.photo.leave]);

  // Another photo joins the first one. Then only the first one goes through.
  await context.setOffline(false);
  let posts = 0;
  await page.route("**/envoi?*", (route) => (++posts === 2 ? route.abort("connectionreset") : route.fallback()));
  await page.getByLabel(newTree.take).setInputFiles("tests/photos/iphone.heic");
  await expect(title(page)).toHaveText(name);
  await expect(page.getByRole("alert")).toContainText(fr.photo.problem.failed.replace("{{name}}", "iphone.heic"));
  await expect(photos(page)).toHaveCount(1);
  await page.getByRole("button", { name: fr.photo.retry }).click();
  await expect(photos(page)).toHaveCount(2);
  await expect(page.getByText(identify.nothing)).toBeVisible();
  // Never asked from the name alone while the photos were on their way.
  expect(images(requests[0])).toHaveLength(1);
  expect(images(requests.at(-1)!)).toHaveLength(2);

  expect(questions).toHaveLength(1);
  await page.goto("/");
  await expect(page.getByRole("link", { name })).toHaveCount(1);
});

test("AC-01, AC-20: once the session has expired, the photos wait until I signed in elsewhere", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await choose(page, PHOTO);
  await expect(page.getByRole("alert")).toContainText(newTree.signedOut);
  const tab = await context.newPage();
  await tab.goto("/connexion");
  await signIn(tab);
  await expect(tab).toHaveURL("/");
  await tab.close();
  await page.getByRole("button", { name: newTree.retry }).click();
  await expect(photos(page)).toHaveCount(1);
  await page.getByRole("button", { name: identify.save, exact: true }).click();
  await expect(input(page, identify.nameIt)).toHaveAccessibleDescription(fr.tree.errors.required);
});

test("AC-21: closing a part asks before losing what was typed", async ({ page }) => {
  await input(page, newTree.name).fill(unique("Distrait"));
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
