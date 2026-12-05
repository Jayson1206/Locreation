import { expect, test, type Page } from "@playwright/test";
const id = process.env.FYP_E2E_MEDIA_SHARE_ID;
if (!id || !/^[a-f0-9-]{36}$/i.test(id))
  throw new Error(
    "FYP_E2E_MEDIA_SHARE_ID must identify the published fictional three-point photo tour.",
  );
async function open(page: Page) {
  await page.goto("/t/" + id);
  await expect(
    page.getByRole("heading", {
      name: "[Test] Photos and map guidance",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".checkpoint-list button")).toHaveCount(3);
}
async function jump(page: Page) {
  if (page.viewportSize()!.width <= 960) {
    const selector = page.getByRole("combobox", {
      name: "Choose a checkpoint",
    });
    await expect(selector).toBeVisible();
    const finish = selector.locator("option").nth(2);
    await expect(finish).toContainText("Fictional finish");
    await selector.selectOption((await finish.getAttribute("value")) as string);
  } else {
    await page
      .locator(".checkpoint-list")
      .getByRole("button", { name: /Fictional finish/ })
      .click();
  }
  await expect(page.locator("article h2")).toHaveText("Fictional finish");
  await expect(
    page.getByRole("navigation", { name: "Suggested order" }),
  ).toContainText("3 of 3");
  await page
    .getByRole("button", { name: "Previous checkpoint", exact: true })
    .click();
  await expect(page.locator("article h2")).toHaveText("Fictional middle point");
}
test("published illustration unlocks with map attribution and unrestricted navigation", async ({
  page,
}) => {
  await open(page);
  // The published portrait fixture is a learning illustration.
  await expect(page.locator("article img")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Unlock anyway", exact: true })
    .click();
  const photo = page.locator("article img");
  await expect(photo).toHaveCount(1);
  await expect(photo).toHaveAttribute("alt", /Hosted photo check/);
  await expect
    .poll(() =>
      photo.evaluate((img: HTMLImageElement) => ({
        complete: img.complete,
        w: img.naturalWidth,
        h: img.naturalHeight,
      })),
    )
    .toEqual({ complete: true, w: 20, h: 40 });
  await expect(
    page.getByRole("button", { name: "Fit checkpoints", exact: true }),
  ).toBeEnabled({ timeout: 25_000 });
  await expect(page.locator(".map-canvas .checkpoint-map-marker")).toHaveCount(
    3,
  );
  await expect(
    page.getByRole("link", { name: "MapTiler", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "© OpenStreetMap contributors",
      exact: true,
    }),
  ).toBeVisible();
  const canvas = await page.locator(".map-canvas canvas").elementHandle();
  await jump(page);
  expect(
    await page.locator(".map-canvas canvas").elementHandle(),
  ).not.toBeNull();
  expect(await canvas?.evaluate((c) => c.isConnected)).toBe(true);
  const size = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
});
test("denied GPS keeps the full route accessible and never starts background tracking", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition(
          _ok: unknown,
          fail: (error: { code: number }) => void,
        ) {
          fail({ code: 1 });
        },
        watchPosition() {
          throw new Error("Background tracking must not be used");
        },
      },
    });
  });
  await open(page);
  await expect(
    page.getByRole("button", { name: "Show my location", exact: true }),
  ).toBeEnabled({ timeout: 25_000 });
  await page
    .getByRole("button", { name: "Show my location", exact: true })
    .click();
  await expect(
    page.getByText(
      "Location permission was denied. All checkpoints remain available.",
      { exact: true },
    ),
  ).toBeVisible();
  await jump(page);
});
test("blocked map requests leave photos and checkpoint text usable", async ({
  page,
}) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await open(page);
  // The published portrait fixture is a learning illustration.
  await expect(page.locator("article img")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Unlock anyway", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Retry map", exact: true }),
  ).toBeVisible({ timeout: 25_000 });
  await expect(page.locator("article img")).toBeVisible();
  await jump(page);
});
test("photo-service failure leaves descriptions and direct checkpoint access usable", async ({
  page,
}) => {
  await page.route("**/functions/v1/sign-photos", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "temporarily_unavailable" }),
    }),
  );
  await open(page);
  // The published portrait fixture is a learning illustration.
  await expect(page.locator("article img")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Unlock anyway", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reload photos", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article")).toContainText(
    "fictional red checkpoint photo",
  );
  await jump(page);
});

async function expectReaderAheadOfMap(page: Page) {
  const reader = await page.locator(".reader-panel").boundingBox();
  const map = await page.locator(".viewer-map").boundingBox();
  expect(
    reader,
    "Selected checkpoint content should have a visible reading area",
  ).not.toBeNull();
  expect(
    map,
    "The map should remain available after the content",
  ).not.toBeNull();
  expect(reader!.y + reader!.height).toBeLessThanOrEqual(map!.y + 1);
}

test("the responsive route control reaches checkpoint content without placing the map first", async ({
  page,
}) => {
  await open(page);
  const selector = page.getByRole("combobox", { name: "Choose a checkpoint" });
  if (page.viewportSize()!.width <= 960) {
    await expect(selector).toBeVisible();
    await expect(page.locator(".checkpoint-list")).toBeHidden();
    await expectReaderAheadOfMap(page);
  } else {
    await expect(selector).toBeHidden();
    await expect(page.locator(".checkpoint-list")).toBeVisible();
  }
  await jump(page);
  await expect(page.locator("article")).toContainText("Fictional middle point");
  const size = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
});

test("tablet readers can jump freely with content before the map and no horizontal overflow", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "The tablet width is covered once.",
  );
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page);
  await expect(
    page.getByRole("combobox", { name: "Choose a checkpoint" }),
  ).toBeVisible();
  await expect(page.locator(".checkpoint-list")).toBeHidden();
  await expectReaderAheadOfMap(page);
  await jump(page);
  await expect(page.locator("article h2")).toHaveText("Fictional middle point");
  const size = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
});
