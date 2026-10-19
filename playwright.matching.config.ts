import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: /matching-.*\.spec\.ts/,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:5174",
    browserName: "chromium",
    channel: "chrome",
    storageState: { cookies: [], origins: [] },
    permissions: [],
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --port 5174 --strictPort",
    url: "http://127.0.0.1:5174/tests/browser/matching.html",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
