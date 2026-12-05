import { expect, test } from "@playwright/test";
import { installAppFixtures } from "./app-fixtures";
for (const width of [1440, 390]) {
  test(
    "mocked whole generation, edited selective Apply and preview at " +
      width +
      "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const fixtures = await installAppFixtures(page, { author: true });
      const original = structuredClone(
        fixtures.getBundle().draft.content.checkpoints,
      );
      await page.goto("/author/tours/" + fixtures.getBundle().draft.id);
      await expect(
        page.getByLabel("Tour title", { exact: true }),
      ).toBeVisible();
      await page
        .getByLabel(
          "I am 18 or older and will use only non-sensitive test content that I may send to Gemini Free.",
        )
        .check();
      await page
        .getByRole("button", { name: "Save and generate suggestions" })
        .click();
      await expect(
        page.getByRole("heading", { name: "Review your suggestions" }),
      ).toBeVisible();
      await page
        .getByRole("heading", { name: "Develop your experience with AI" })
        .scrollIntoViewIfNeeded();
      await page.screenshot({
        path: test.info().outputPath("author-review-" + width + ".png"),
        fullPage: false,
      });
      await page
        .getByRole("button", { name: "Select none", exact: true })
        .click();
      await page.getByLabel("Use Experience title", { exact: true }).check();
      await page
        .getByRole("textbox", {
          name: "Suggestion for Experience title",
          exact: true,
        })
        .fill("My edited experience title");
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      await expect(
        page.getByRole("heading", {
          name: "My edited experience title",
          exact: true,
        }),
      ).toHaveCount(0);
      await page
        .getByRole("button", { name: "Return to editing", exact: true })
        .click();
      await expect(
        page.getByRole("textbox", {
          name: "Suggestion for Experience title",
          exact: true,
        }),
      ).toHaveValue("My edited experience title");
      await page
        .getByRole("button", { name: "Apply selected changes", exact: true })
        .click();
      await expect(page.getByLabel("Tour title", { exact: true })).toHaveValue(
        "My edited experience title",
      );
      expect(fixtures.getBundle().draft.content.checkpoints).toEqual(original);
      expect(
        fixtures.calls.some((call) => call.path.endsWith("/publish_tour")),
      ).toBe(false);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    },
  );
}
