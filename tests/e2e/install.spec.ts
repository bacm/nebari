import { type APIRequestContext, expect, test } from "@playwright/test";

// Everything here is read without a session: the phone fetches these files on its own.

/** Reads the size and colour type written in the header of a served PNG file. */
async function fetchPng(request: APIRequestContext, url: string) {
  const response = await request.get(url, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const file = await response.body();
  expect(file.subarray(1, 4).toString()).toBe("PNG");
  return { size: `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, colorType: file[25] };
}

test("AC-02: the manifest opens Nebari full screen, with real icons", async ({ page, request }) => {
  await page.goto("/connexion");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const response = await request.get(href!, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/manifest+json");

  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: "Nebari",
    short_name: "Nebari",
    display: "standalone",
    start_url: "/",
    scope: "/",
  });

  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const icon of manifest.icons) {
    expect((await fetchPng(request, icon.src)).size).toBe(icon.sizes);
  }
});

test("AC-02: the page carries what iOS needs for the home screen", async ({ page, request }) => {
  await page.goto("/connexion");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Nebari");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /width=device-width.*viewport-fit=cover/);

  // iOS shows transparent pixels in black, so the icon must be opaque (colour type 2 is RGB).
  const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect(await fetchPng(request, href!)).toEqual({ size: "180x180", colorType: 2 });
});
