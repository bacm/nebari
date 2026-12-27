import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const PROXIED_PORT = 4174;
const baseURL = `http://localhost:${PORT}`;

function server(port: number, publicUrl: string, dataDir: string) {
  return {
    command: "node tests/e2e/server.ts",
    url: `http://localhost:${port}/health`,
    reuseExistingServer: false,
    env: {
      PORT: String(port),
      NEBARI_URL: publicUrl,
      NEBARI_SECRET: "test-secret-that-is-long-enough-32",
      NEBARI_DATA_DIR: `./test-results/${dataDir}`,
    },
  };
}

// Tests run against the production build, with a throwaway database.
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // one server, one database, one sign-in rate limit
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, locale: "fr-FR", trace: "retain-on-failure" },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    server(PORT, baseURL, "data"),
    // Configured as in production, behind an HTTPS proxy: see proxy.spec.ts.
    server(PROXIED_PORT, "https://nebari.example", "data-proxied"),
  ],
});
