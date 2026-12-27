import { readFileSync } from "node:fs";
import { type Page, expect, test as base } from "@playwright/test";
import { TEST_ACCOUNT } from "./account.ts";

const fr: typeof import("../../app/locales/fr.json") = JSON.parse(
  readFileSync("app/locales/fr.json", "utf8"),
);

// Sign-in is limited to 3 attempts per 10 s and per address, so each test comes from its own.
// The worker index changes when a failure restarts the worker, which resets the counter.
let testCount = 0;
const test = base.extend<{ address: string }>({
  address: async ({}, use, testInfo) => {
    await use(`198.18.${testInfo.workerIndex}.${++testCount}`);
  },
  extraHTTPHeaders: async ({ address }, use) => {
    await use({ "x-forwarded-for": address });
  },
});

async function signIn(page: Page, { email, password } = TEST_ACCOUNT) {
  await page.getByLabel(fr.login.email).fill(email);
  await page.getByLabel(fr.login.password).fill(password);
  await page.getByRole("button", { name: fr.login.submit }).click();
}

const treesHeading = (page: Page) => page.getByRole("heading", { name: fr.trees.title });

// Add the address of each new protected page here, with its .data twin.
for (const path of ["/", "/deconnexion"]) {
  const dataPath = path === "/" ? "/_.data" : `${path}.data`;

  test(`AC-01: ${path} gives nothing without a valid session`, async ({ request }) => {
    const forged = { cookie: "better-auth.session_token=forged.c2lnbmF0dXJl" };
    for (const headers of [undefined, forged]) {
      for (const method of ["GET", "POST"]) {
        const options = { method, headers, maxRedirects: 0 };

        const document = await request.fetch(path, options);
        expect(document.status()).toBe(302);
        expect(document.headers().location).toBe("/connexion");
        expect(await document.text()).toBe("");

        // React Router answers data requests with a redirect described in the body.
        const data = await request.fetch(dataPath, options);
        const body = await data.text();
        expect(data.status()).toBe(202);
        expect(body).toContain('"redirect","/connexion"');
        expect(body).not.toContain('"routes/');
      }
    }
  });
}

test("AC-01: I sign in and stay signed in", async ({ page, context }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/connexion");

  await signIn(page);
  await expect(page).toHaveURL("/");
  await expect(treesHeading(page)).toBeVisible();

  await page.reload();
  await expect(treesHeading(page)).toBeVisible();

  // An expiry date is what keeps the session once the app is closed.
  const [cookie] = await context.cookies();
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 30 * 24 * 3600);
});

test("AC-01: a refused sign-in never tells whether the address exists", async ({ page, request }) => {
  await page.goto("/connexion");
  for (const credentials of [
    { ...TEST_ACCOUNT, password: "un-mauvais-mot-de-passe" },
    { ...TEST_ACCOUNT, email: "inconnu@nebari.example" },
  ]) {
    const answer = page.waitForResponse((response) => response.request().method() === "POST");
    await signIn(page, credentials);
    expect((await answer).status()).toBe(401);
    await expect(page.getByRole("alert")).toHaveText(fr.login.errors.invalid);
    await expect(page).toHaveURL("/connexion");
  }

  // The browser blocks empty fields, a direct request does not.
  const empty = await request.post("/connexion", { form: { email: "", password: "" } });
  expect(empty.status()).toBe(401);
  expect(await empty.text()).toContain(fr.login.errors.invalid);
});

test("AC-01: the fourth quick attempt is refused, even with the right password", async ({
  page,
  request,
  address,
}) => {
  await page.goto("/connexion");
  for (let attempt = 1; attempt <= 3; attempt++) {
    const form = { ...TEST_ACCOUNT, password: "un-mauvais-mot-de-passe" };
    expect((await request.post("/connexion", { form })).status()).toBe(401);
  }

  await signIn(page);
  await expect(page.getByRole("alert")).toHaveText(fr.login.errors.rateLimited);

  // Claiming another address in front of the one added by the proxy changes nothing.
  const spoofed = await request.post("/connexion", {
    form: TEST_ACCOUNT,
    headers: { "x-forwarded-for": `203.0.113.1, ${address}` },
    maxRedirects: 0,
  });
  expect(spoofed.status()).toBe(429);
});

test("AC-01: signing out makes the old cookie useless", async ({ page, context, playwright, baseURL }) => {
  await page.goto("/connexion");
  await signIn(page);
  await expect(treesHeading(page)).toBeVisible();

  // Someone who kept a copy of the cookie.
  const copy = await playwright.request.newContext({
    baseURL,
    storageState: await context.storageState(),
  });
  expect((await copy.get("/", { maxRedirects: 0 })).status()).toBe(200);

  await page.getByRole("button", { name: fr.logout }).click();
  await expect(page).toHaveURL("/connexion");
  expect(await context.cookies()).toEqual([]);
  expect((await copy.get("/", { maxRedirects: 0 })).status()).toBe(302);
  await copy.dispose();

  await page.goBack();
  await expect(page).toHaveURL("/connexion");
  await expect(treesHeading(page)).toBeHidden();
});

test("AC-01: nobody can create an account over HTTP", async ({ request, baseURL }) => {
  const intruder = { name: "Intrus", email: "intrus@nebari.example", password: "un-mot-de-passe-intrus" };
  const headers = { origin: baseURL! };
  for (const path of ["/api/auth/sign-up/email", "/sign-up/email", "/inscription"]) {
    expect((await request.post(path, { data: intruder, headers })).status()).toBe(404);
  }
  const signIn = await request.post("/connexion", { form: intruder, headers, maxRedirects: 0 });
  expect(signIn.status()).toBe(401);
});
