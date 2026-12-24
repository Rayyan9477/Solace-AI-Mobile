/**
 * Browser tests, against the built demo as a host would serve it.
 *
 *   npm run build:web -- --demo && npm run test:web
 */
const { defineConfig } = require("@playwright/test");

const PORT = 8091;
const at = (name, width, height) => ({ name, use: { viewport: { height, width } } });

module.exports = defineConfig({
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  projects: [at("phone", 390, 844), at("tablet", 768, 1024), at("desktop", 1440, 900)],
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
  webServer: {
    command: "node scripts/serve-web.js",
    env: { PORT: String(PORT) },
    port: PORT,
    reuseExistingServer: false,
  },
  workers: process.env.CI ? 2 : 4,
});
