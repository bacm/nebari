import { execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, readlinkSync } from "node:fs";
import http from "node:http";
import { buffer } from "node:stream/consumers";
import { promisify } from "node:util";
import { type Page, expect } from "@playwright/test";
import yauzl from "yauzl";
import { createTree, fr, input, save, signIn, test, unique } from "./fixtures.ts";

const HEIC = { path: "tests/photos/iphone.heic", day: "2024-05-12" };
const RESTORED_PORT = 4175;

type Row = Record<string, unknown> & { id: string };
type Content = { exportedAt?: string; trees: Row[]; events: Row[]; photos: Row[]; measures: Row[]; designs: Row[] };

const openData = (page: Page) => page.getByRole("link", { name: fr.data.title }).click();
const downloadLink = (page: Page) => page.getByRole("link", { name: fr.data.download });

/** A tree with one event that has a photo. Leaves the page on its sheet. */
async function addSample(page: Page) {
  const [name, description] = [unique("Érable « du balcon »"), unique("Première branche")];
  await createTree(page, name, "Érable du Japon");
  await page.getByRole("link", { name: fr.journal.add }).click();
  await input(page, fr.event.fields.type).selectOption(fr.event.type.wiring);
  await input(page, fr.event.fields.description).fill(description);
  await page.getByLabel(fr.photo.add).setInputFiles(HEIC.path);
  await expect(page.getByRole("group", { name: fr.photo.heading }).getByRole("img")).toHaveCount(1);
  await save(page);
  await expect(page.getByRole("heading", { name: fr.journal.heading, exact: true })).toBeVisible();
  await page.getByRole("link", { name: fr.measure.add }).click();
  await page.getByLabel(fr.measure.kind.height).fill("42,5");
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name: fr.measure.heading })).toBeVisible();
  await page.getByRole("link", { name: fr.journal.back }).click();
  await expect(page.getByRole("heading", { name: fr.journal.heading, exact: true })).toBeVisible();
  return { name, description };
}

async function downloadTo(page: Page, file: string) {
  const downloading = page.waitForEvent("download");
  await downloadLink(page).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^nebari-\d{4}-\d\d-\d\d\.zip$/);
  await download.saveAs(file);
  return readArchive(file);
}

async function readArchive(file: string) {
  const zip = await yauzl.openPromise(file, { autoClose: false });
  const files = new Map<string, Buffer>();
  for await (const entry of zip.eachEntry()) {
    files.set(entry.fileName, await buffer(await zip.openReadStreamPromise(entry)));
  }
  zip.close();
  const content: Content = JSON.parse(files.get("nebari.json")!.toString("utf8"));
  files.delete("nebari.json");
  return { content, photos: files };
}

test.beforeEach(async ({ page }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(page).toHaveURL("/");
});

test("AC-18: from the home page, I am warned about GPS positions, then download all my data", async ({
  page,
}, testInfo) => {
  const { name, description } = await addSample(page);
  await page.getByRole("link", { name: fr.app.name, exact: true }).click();
  await openData(page);
  await expect(page.getByRole("heading", { level: 1, name: fr.data.title })).toBeVisible();

  // Read together with the button, on the screen as by a screen reader.
  await downloadLink(page).scrollIntoViewIfNeeded();
  await expect(page.getByText(fr.data.gps)).toBeInViewport({ ratio: 1 });
  await expect(downloadLink(page)).toHaveAccessibleDescription(fr.data.gps);

  const { content, photos } = await downloadTo(page, testInfo.outputPath("export.zip"));
  const tree = content.trees.find((row) => row.name === name)!;
  expect(tree).toMatchObject({ species: "Érable du Japon", status: "current" });
  const events = content.events.filter((row) => row.treeId === tree.id);
  expect(events).toMatchObject([{ type: "wiring", description }]);
  expect(content.measures.filter((row) => row.treeId === tree.id)).toMatchObject([{ kind: "height", value: 4250 }]);
  const mine = content.photos.filter((row) => row.treeId === tree.id);
  expect(mine).toMatchObject([{ eventId: events[0].id, takenOn: HEIC.day }]);
  expect(photos.size).toBe(content.photos.length);
  expect(photos.get(`photos/${HEIC.day}-${mine[0].id}.heic`)?.equals(readFileSync(HEIC.path))).toBe(true);
});

test("AC-01, AC-18: my data and its archive give nothing without a session", async ({ page, request }) => {
  for (const path of ["/donnees", "/donnees/export"]) {
    expect((await page.request.get(path)).status(), path).toBe(200);
    const refused = await request.get(path, { maxRedirects: 0 });
    expect(refused.status(), path).toBe(302);
    expect(refused.headers().location, path).toBe("/connexion");
    expect((await refused.body()).length, path).toBe(0);

    const data = await request.get(`${path}.data`, { maxRedirects: 0 });
    expect(await data.text(), path).toContain('"redirect","/connexion"');
    expect(await data.text(), path).not.toContain('"routes/');
  }
});

test("AC-19: an archive restored on a new server gives back the same trees, events and photos", async ({
  page,
}, testInfo) => {
  const { name, description } = await addSample(page);
  const sheet = new URL(page.url()).pathname;
  await page.goto("/donnees");
  const file = testInfo.outputPath("export.zip");
  const before = await downloadTo(page, file);

  const url = `http://localhost:${RESTORED_PORT}`;
  const env = {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(RESTORED_PORT),
    NEBARI_URL: url,
    NEBARI_SECRET: "another-secret-that-is-long-enough",
    NEBARI_DATA_DIR: testInfo.outputPath("restored"),
  };
  const node = (...args: string[]) => promisify(execFile)(process.execPath, args, { env });
  await node(
    "--input-type=module",
    "--eval",
    `import { saveAccount } from "./app/lib/account.server.ts";
     import { auth, db } from "./app/lib/services.server.ts";
     import { TEST_ACCOUNT } from "./tests/e2e/account.ts";
     await saveAccount(db, auth, TEST_ACCOUNT);`,
  );
  const { trees, events, measures, designs, photos } = before.content;
  expect((await node("scripts/restore.ts", file)).stdout).toContain(
    `Arbres : ${trees.length}, événements : ${events.length}, mesures : ${measures.length}, futurs : ${designs.length}, photos : ${photos.length}.`,
  );

  const server = spawn(process.execPath, ["server/index.ts"], { env, stdio: "inherit" });
  try {
    await expect.poll(() => fetch(`${url}/health`).then((answer) => answer.ok, () => false)).toBe(true);
    await page.goto(`${url}/connexion`);
    await signIn(page);
    await expect(page).toHaveURL(`${url}/`);
    await page.goto(url + sheet);
    await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
    const entry = page.getByRole("listitem").filter({ hasText: description });
    await entry.getByRole("img").scrollIntoViewIfNeeded();
    await expect
      .poll(() => entry.getByRole("img").evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBe(360);

    // Exported again, everything is the same except the time of the export.
    await page.goto(`${url}/donnees`);
    const after = await downloadTo(page, testInfo.outputPath("again.zip"));
    expect({ ...after.content, exportedAt: null }).toEqual({ ...before.content, exportedAt: null });
    expect([...after.photos.keys()]).toEqual([...before.photos.keys()]);
    for (const [path, original] of before.photos) expect(after.photos.get(path)!.equals(original), path).toBe(true);
  } finally {
    server.kill();
  }
});

/** How many original photos the server is reading, according to Linux. */
function openOriginals() {
  let count = 0;
  for (const pid of readdirSync("/proc").filter((name) => /^\d+$/.test(name))) {
    try {
      for (const fd of readdirSync(`/proc/${pid}/fd`)) {
        try {
          if (readlinkSync(`/proc/${pid}/fd/${fd}`).includes("/test-results/data/photos/originals/")) count++;
        } catch {} // Closed in the meantime.
      }
    } catch {} // Ended in the meantime, or belongs to someone else.
  }
  return count;
}

test("AC-18: downloads abandoned in the middle of a photo leave the server working", async ({
  page,
  baseURL,
}, testInfo) => {
  test.skip(process.platform !== "linux", "Reads the files opened by the server in /proc");
  await createTree(page, unique("Olivier"));
  // Too large to wait entirely between the server and a phone that has stopped reading.
  const large = Buffer.concat([readFileSync("tests/photos/undated.jpg"), randomBytes(30_000_000)]);
  const sent = await page.request.post(`${page.url()}/photos/${randomUUID()}/envoi?jour=2025-01-16`, { data: large });
  expect(sent.status()).toBe(200);
  await page.goto("/donnees");
  const cookie = (await page.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; ");

  for (let attempt = 1; attempt <= 3; attempt++) {
    const answer = await new Promise<http.IncomingMessage>((resolve, reject) => {
      http.get(`${baseURL}/donnees/export`, { headers: { cookie }, agent: false }, resolve).on("error", reject);
    });
    answer.on("error", () => {}); // Our own cut.
    expect(answer.statusCode).toBe(200);
    expect(Number(answer.headers["content-length"])).toBeGreaterThan(large.length);
    // Nobody reads the answer: the server stops in the middle of a photo, and stays there.
    await expect.poll(openOriginals).toBe(1);
    await page.waitForTimeout(300);
    expect(openOriginals()).toBe(1);

    answer.destroy();
    await expect.poll(openOriginals).toBe(0);
  }

  const { photos } = await downloadTo(page, testInfo.outputPath("export.zip"));
  expect([...photos.values()].some((photo) => photo.equals(large))).toBe(true);
});
