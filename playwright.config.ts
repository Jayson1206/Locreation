import { defineConfig } from "@playwright/test";

const baseURL = process.env.FYP_E2E_URL;
const shareId = process.env.FYP_E2E_SHARE_ID;

if (!baseURL || !shareId) {
  throw new Error(
    "Hosted smoke tests require FYP_E2E_URL and FYP_E2E_SHARE_ID. Use an explicitly published test tour.",
  );
}

const url = new URL(baseURL);
if (
  !["http:", "https:"].includes(url.protocol) ||
  url.username ||
  url.password
) {
  throw new Error(
    "FYP_E2E_URL must be an HTTP(S) website URL without credentials.",
  );
}
if (
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    shareId,
  )
) {
  throw new Error(
    "FYP_E2E_SHARE_ID must be the UUID of a published test tour.",
  );
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: url.origin,
    browserName: "chromium",
    channel: "chrome",
    storageState: { cookies: [], origins: [] },
    permissions: [],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "narrow", use: { viewport: { width: 390, height: 844 } } },
  ],
});
