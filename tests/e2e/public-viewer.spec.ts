import { expect, test, type Page, type Response } from "@playwright/test";

const shareId = process.env.FYP_E2E_SHARE_ID;
if (!shareId) throw new Error("FYP_E2E_SHARE_ID is required.");
const tourPath = `/t/${shareId}`;

function expectNoIndex(response: Response | null) {
  expect(response, "The document should return a response").not.toBeNull();
  expect(response!.status()).toBe(200);
  expect(response!.headers()["x-robots-tag"]).toMatch(/\bnoindex\b/i);
}

async function expectNoHorizontalOverflow(page: Page) {
  const size = await page.evaluate(() => ({
    viewport: window.innerWidth,
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.viewport).toBe(page.viewportSize()!.width);
  expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
}

test("a signed-out author is sent to Google sign-in", async ({ page }) => {
  expectNoIndex(await page.goto("/author"));
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fauthor$/);
  await expect(
    page.getByRole("heading", { name: "Create with Locreation", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toBeEnabled();
  await expectNoHorizontalOverflow(page);
});

test("the published single-checkpoint tour opens directly and survives reload", async ({
  page,
}) => {
  expectNoIndex(await page.goto(tourPath));
  const title = page.getByRole("heading", {
    name: "[Test] Manual authoring check",
    exact: true,
  });
  await expect(title).toBeVisible();
  const checkpoint = page.locator(".checkpoint-list button");
  await expect(checkpoint).toHaveCount(1);
  await expect(checkpoint).toBeEnabled();
  if (page.viewportSize()!.width <= 960) {
    const selector = page.getByRole("combobox", {
      name: "Choose a checkpoint",
    });
    await expect(selector).toBeVisible();
    const onlyCheckpoint = selector.locator("option").first();
    await expect(onlyCheckpoint).toContainText("Start · Finish");
    await selector.selectOption(
      (await onlyCheckpoint.getAttribute("value")) as string,
    );
  } else {
    await expect(
      page.getByRole("heading", { name: "Your route", exact: true }),
    ).toBeVisible();
    await expect(
      checkpoint.getByText("Start · Finish", { exact: true }),
    ).toBeVisible();
    await checkpoint.click();
  }
  await expect(checkpoint).toHaveAttribute("aria-current", "step");
  await expect(
    page.getByRole("heading", { name: "Finding this checkpoint", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Unlock anyway", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Explore this place", exact: true }),
  ).toBeVisible();
  const checkpointTitle = await page
    .locator("article")
    .getByRole("heading", { level: 2 })
    .innerText();
  const explanation = await page
    .locator(".unlocked-content > section")
    .filter({
      has: page.getByRole("heading", {
        name: "Explore this place",
        exact: true,
      }),
    })
    .locator("p")
    .innerText();
  expect(explanation.trim()).not.toBe("");
  await expect(
    page.getByRole("button", { name: "Previous checkpoint", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Next checkpoint", exact: true }),
  ).toBeDisabled();
  await expectNoHorizontalOverflow(page);

  expectNoIndex(await page.reload());
  await expect(title).toBeVisible();
  await expect(
    page.locator("article").getByRole("heading", { level: 2 }),
  ).toHaveText(checkpointTitle);
  await expect(page.locator("article")).toContainText(explanation);
  await expectNoHorizontalOverflow(page);
});

test("an unknown tour link is unavailable without requiring sign-in", async ({
  page,
}) => {
  expectNoIndex(await page.goto("/t/00000000-0000-0000-0000-000000000000"));
  await expect(
    page.getByRole("heading", {
      name: "This tour is not available",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/t\/00000000-0000-0000-0000-000000000000$/);
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});
