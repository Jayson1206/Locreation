import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
test("runtime artifact matches the pinned official bytes", () => {
  const manifest = JSON.parse(
    readFileSync("public/vendor/opencv/4.13.0/manifest.json", "utf8"),
  );
  expect(
    createHash("sha256")
      .update(readFileSync("public/vendor/opencv/4.13.0/opencv.js"))
      .digest("hex"),
  ).toBe(manifest.sha256);
});
test("runtime worker normalizes a photo and executes the real ORB, KNN and homography bindings", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/tests/browser/matching.html");
  await page.getByRole("button", { name: "Prepare fictional photo" }).click();
  await expect(page.locator("#status")).toHaveText("prepared");
  await expect(page.locator("#preview")).toHaveJSProperty("naturalWidth", 1024);
  expect(requests.some((url) => url.includes("/vendor/opencv/"))).toBe(false);
  await page.getByRole("button", { name: "Check runtime" }).click();
  await expect(page.locator("#runtime")).toContainText("runtime ready", {
    timeout: 25000,
  });
  await expect(page.locator("#result")).toHaveText("unconfirmed");
  expect(
    requests.some((url) => url.includes("/vendor/opencv/4.13.0/opencv.js")),
  ).toBe(true);
});
test("runtime photo preparation honors EXIF orientation and emits a normalized JPEG preview", async ({
  page,
}) => {
  await page.goto("/tests/browser/matching.html");
  await page
    .locator("#query")
    .setInputFiles("tests/fixtures/images/rotated-gps.jpg");
  await page.getByRole("button", { name: "Prepare fictional photo" }).click();
  await expect(page.locator("#status")).toHaveText("prepared");
  await expect(page.locator("#preview")).toHaveJSProperty("naturalWidth", 20);
  await expect(page.locator("#preview")).toHaveJSProperty("naturalHeight", 40);
});
