import { expect, test } from "@playwright/test";
import { fixtureShareId, installAppFixtures } from "./app-fixtures";
for (const width of [1440, 390]) {
  test(
    "optional matching UI and local-only query at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await installAppFixtures(page);
      await page.goto("/t/" + fixtureShareId);
      await expect(page.getByRole("article")).not.toContainText(
        "Explanation for checkpoint 1",
      );
      await expect(
        page.getByRole("button", { name: "Unlock anyway" }),
      ).toBeEnabled();
      await page.getByRole("button", { name: "Start experience" }).click();
      await expect(page.locator("article h2")).toBeFocused();
      await page.getByRole("button", { name: "Try photo comparison" }).click();
      const outbound: { method: string; url: string; body: string | null }[] =
        [];
      page.on("request", (request) =>
        outbound.push({
          method: request.method(),
          url: request.url(),
          body: request.postData(),
        }),
      );
      await page
        .getByLabel("Choose or take a checkpoint photo")
        .setInputFiles("tests/fixtures/matching/perspective.png");
      await expect(
        page.getByRole("button", { name: "Compare photo" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Compare photo" }).click();
      await expect(
        page.getByText("Visual similarities found", { exact: true }),
      ).toBeVisible({ timeout: 25000 });
      expect(
        outbound
          .filter((request) => request.method !== "GET")
          .every(
            (request) =>
              request.method === "POST" &&
              request.url.endsWith("/functions/v1/sign-photos") &&
              Object.keys(JSON.parse(request.body!)).sort().join(",") ===
                "assetIds,mode,revision,shareId",
          ),
      ).toBe(true);
      expect(
        outbound.some((request) =>
          /generate-experience|upload-photo|\/storage\/v1\/object\//.test(
            request.url,
          ),
        ),
      ).toBe(false);
      await expect(page.getByRole("article")).toContainText(
        "Explanation for checkpoint 1",
      );
      await expect(
        page.getByRole("button", { name: "Unlock anyway" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Next checkpoint" }),
      ).toBeEnabled();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page
        .getByRole("heading", { name: "Compare a checkpoint photo" })
        .scrollIntoViewIfNeeded();
      await page.screenshot({
        path: test.info().outputPath("matching-" + width + ".png"),
        fullPage: false,
      });
      await page.getByRole("button", { name: "Next checkpoint" }).click();
      await expect(page.locator("article h2")).toBeFocused();
      await expect(page.getByRole("article")).not.toContainText(
        "Explanation for checkpoint 2",
      );
      await page.getByRole("button", { name: "Unlock anyway" }).click();
      await expect(page.getByRole("article")).toContainText(
        "Explanation for checkpoint 2",
      );
      await page.getByRole("button", { name: "Previous checkpoint" }).click();
      await expect(page.getByRole("article")).toContainText(
        "Explanation for checkpoint 1",
      );
      await page.reload();
      await expect(page.getByRole("article")).toContainText(
        "Explanation for checkpoint 1",
      );
    },
  );
}
test("cancelling during real runtime startup clears the query and leaves navigation available", async ({
  page,
}) => {
  await installAppFixtures(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/vendor/opencv/4.13.0/opencv.js", async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.goto("/t/" + fixtureShareId);
  await page.getByRole("button", { name: "Try photo comparison" }).click();
  await page
    .getByLabel("Choose or take a checkpoint photo")
    .setInputFiles("tests/fixtures/matching/perspective.png");
  await page.getByRole("button", { name: "Compare photo" }).click();
  await page.getByRole("button", { name: "Cancel comparison" }).click();
  release();
  await expect(page.getByAltText("Your comparison photo")).toHaveCount(0);
  await expect(
    page.getByText("Visual similarities found", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Next checkpoint" }),
  ).toBeEnabled();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(
    "manual unlock opens the reading panel with " + reducedMotion + " motion",
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion });
      await installAppFixtures(page);
      await page.goto("/t/" + fixtureShareId);
      const panel = page.locator(".checkpoint-reveal-body");
      await panel.evaluate((element) => {
        element.addEventListener(
          "transitionrun",
          () => {
            element.setAttribute("data-test-transition-started", "true");
          },
          { once: true },
        );
      });
      await page
        .getByRole("button", { name: "Unlock anyway", exact: true })
        .press("Enter");
      await expect(
        page.getByRole("heading", { name: "Explore this place" }),
      ).toBeFocused();
      await expect(
        page.getByText("Explanation for checkpoint 1"),
      ).toBeVisible();
      if (reducedMotion === "reduce") {
        await expect(panel).toHaveCSS("transition-duration", "0s");
      } else {
        await expect(panel).toHaveAttribute(
          "data-test-transition-started",
          "true",
        );
      }
    },
  );
}
