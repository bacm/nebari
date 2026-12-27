import { expect, test } from "@playwright/test";
import { TEST_ACCOUNT } from "./account.ts";

test("AC-01: signing in works behind an HTTPS proxy, with a Secure cookie", async ({ request }, testInfo) => {
  const response = await request.post("http://localhost:4174/connexion", {
    form: TEST_ACCOUNT,
    maxRedirects: 0,
    headers: {
      origin: "https://nebari.example",
      "x-forwarded-host": "nebari.example",
      "x-forwarded-proto": "https",
      "x-forwarded-for": `203.0.113.${testInfo.parallelIndex + 1}`,
    },
  });
  expect(response.status()).toBe(302);
  expect(response.headers()["set-cookie"]).toMatch(/^__Secure-.*; Secure/);
});
