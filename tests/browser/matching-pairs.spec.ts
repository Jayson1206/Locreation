import { expect, test } from "@playwright/test";
for (const [query, expected] of [
  ["perspective.png", "similarities"],
  ["unrelated.png", "unconfirmed"],
  ["plain.png", "unconfirmed"],
]) {
  test("matching pair " + query + " produces " + expected, async ({ page }) => {
    await page.goto("/tests/browser/matching.html");
    await page
      .locator("#query")
      .setInputFiles("tests/fixtures/matching/" + query);
    await page
      .locator("#references")
      .setInputFiles("tests/fixtures/matching/reference.png");
    await page.getByRole("button", { name: "Prepare fictional photo" }).click();
    await expect(page.locator("#status")).toHaveText("prepared");
    await page.getByRole("button", { name: "Check runtime" }).click();
    await expect(page.locator("#result")).toHaveText(expected, {
      timeout: 25000,
    });
  });
}
test("a visually similar board is recorded as a limitation probe, not a calibrated accuracy claim", async ({
  page,
}) => {
  await page.goto("/tests/browser/matching.html");
  await page
    .locator("#query")
    .setInputFiles("tests/fixtures/matching/lookalike.png");
  await page
    .locator("#references")
    .setInputFiles("tests/fixtures/matching/reference.png");
  await page.getByRole("button", { name: "Prepare fictional photo" }).click();
  await expect(page.locator("#status")).toHaveText("prepared");
  await page.getByRole("button", { name: "Check runtime" }).click();
  await expect(page.locator("#result")).toHaveText(
    /^(similarities|unconfirmed)$/,
    { timeout: 25000 },
  );
  test.info().annotations.push({
    type: "lookalike-result",
    description: await page.locator("#result").innerText(),
  });
  console.log(
    "Invented lookalike-board result:",
    await page.locator("#result").innerText(),
  );
});
test("blank references are skipped before checking the next reference", async ({
  page,
}) => {
  await page.goto("/tests/browser/matching.html");
  await page
    .locator("#query")
    .setInputFiles("tests/fixtures/matching/perspective.png");
  await page
    .locator("#references")
    .setInputFiles([
      "tests/fixtures/matching/plain.png",
      "tests/fixtures/matching/reference.png",
    ]);
  await page.getByRole("button", { name: "Prepare fictional photo" }).click();
  await expect(page.locator("#status")).toHaveText("prepared");
  await page.getByRole("button", { name: "Check runtime" }).click();
  await expect(page.locator("#result")).toHaveText("similarities", {
    timeout: 25000,
  });
});
