import { test, expect } from "@playwright/test";
const shareId = process.env.FYP_E2E_MATCHING_SHARE_ID;
test("optional hosted photo comparison uses real references without uploading the query", async ({
  page,
}) => {
  test.skip(
    !shareId,
    "Set an explicitly fictional published matching fixture ID.",
  );
  await page.goto("/t/" + shareId);
  await expect(page.locator(".unlocked-content")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Unlock anyway", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Try photo comparison", exact: true })
    .click();
  const requests: { url: string; method: string; body: string | null }[] = [];
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method(), body: r.postData() }),
  );
  await page
    .getByLabel("Choose or take a checkpoint photo")
    .setInputFiles("tests/fixtures/matching/perspective.png");
  await page
    .getByRole("button", { name: "Compare photo", exact: true })
    .click();
  await expect(
    page.getByText("Visual similarities found", { exact: true }),
  ).toBeVisible({ timeout: 25000 });
  await expect(
    page.getByRole("heading", { name: "Explore this place", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unlock anyway", exact: true }),
  ).toHaveCount(0);
  await page
    .getByText("Visual similarities found", { exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("matching-live.png") });
  for (const request of requests) {
    const url = new URL(request.url);
    if (request.method === "GET") {
      expect(
        url.origin === new URL(process.env.FYP_E2E_URL!).origin ||
          url.hostname === "uxyejxmhhtwalfhqzuac.supabase.co" ||
          url.hostname === "api.maptiler.com",
      ).toBe(true);
    } else {
      expect(request.method).toBe("POST");
      expect(url.pathname).toBe("/functions/v1/sign-photos");
      expect(Object.keys(JSON.parse(request.body!)).sort()).toEqual([
        "assetIds",
        "mode",
        "revision",
        "shareId",
      ]);
      expect(JSON.parse(request.body!).shareId).toBe(shareId);
    }
  }
  expect(
    requests.some((r) => /generate-experience|upload-photo/.test(r.url)),
  ).toBe(false);
  await expect(
    page.getByRole("button", { name: "Next checkpoint", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Next checkpoint", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Fictional second checkpoint",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".unlocked-content")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Unlock anyway", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Explore this place", exact: true }),
  ).toBeVisible();
});
