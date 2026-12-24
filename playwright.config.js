/**
 * Browser tests, against the built demo as a host would serve it.
 *
 *   npm run build:web -- --demo
 *   npm run build:web -- --test-accounts
 *   npm run test:web
 */
const { defineConfig, devices } = require("@playwright/test");

const PORT = Number(process.env.WEB_TEST_PORT ?? 8091);
const ACCOUNTS_PORT = PORT + 1;
const ACCOUNTS = "**/accounts.spec.ts";
const at = (name, width, height) => ({
  name,
  testIgnore: ACCOUNTS,
  use: { viewport: { height, width } },
});
const serve = (port, folder) => ({
  command: "node scripts/serve-web.js",
  env: { DIST: folder, PORT: String(port) },
  port,
  reuseExistingServer: false,
});

module.exports = defineConfig({
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  projects: [
    at("phone", 390, 844),
    at("tablet", 768, 1024),
    at("desktop", 1440, 900),
    // A phone with a finger instead of a mouse. In Chromium: its engine is tested apart.
    {
      name: "touch",
      testMatch: "**/journeys.spec.ts",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    {
      name: "accounts",
      testMatch: ACCOUNTS,
      use: { baseURL: `http://localhost:${ACCOUNTS_PORT}`, viewport: { height: 900, width: 1440 } },
    },
  ],
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  retries: 0,
  testDir: "./tests/web",
  timeout: 45_000,
  use: {
    actionTimeout: 10_000,
    baseURL: `http://localhost:${PORT}`,
    launchOptions: {
      // Where another version of the browser is installed.
      executablePath: process.env.CHROMIUM_PATH || undefined,
    },
    testIdAttribute: "data-testid",
    trace: "retain-on-failure",
  },
  webServer: [serve(PORT, "dist"), serve(ACCOUNTS_PORT, "dist-accounts")],
  workers: process.env.CI ? 2 : 4,
});
