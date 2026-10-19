import { describe, it, expect } from "vitest";
import { validateContent } from "../../src/domain/validation";
import { fixture } from "../fixtures/tour";
describe("tour validation", () => {
  it("allows incomplete drafts but rejects empty publications", () => {
    const c = { title: "", introduction: "", checkpoints: [] };
    expect(validateContent(c, "draft")).toEqual([]);
    expect(validateContent(c, "publish").length).toBeGreaterThan(0);
  });
  it("accepts latitude and longitude zero", () =>
    expect(validateContent(fixture(), "publish")).toEqual([]));
  it.each([NaN, Infinity, 91, -91])("rejects invalid latitude %s", (lat) => {
    const c = fixture();
    c.checkpoints[0].coordinates.lat = lat;
    expect(
      validateContent(c, "draft").some((x) => x.path.includes("coordinates")),
    ).toBe(true);
  });
  it("requires valid pins for publication", () => {
    const c = fixture();
    (c.checkpoints[0] as { coordinates: unknown }).coordinates = null;
    expect(
      validateContent(c, "publish").some((x) => x.path.includes("coordinates")),
    ).toBe(true);
  });
  it("rejects duplicate checkpoint ids", () => {
    const c = fixture();
    c.checkpoints[1].id = c.checkpoints[0].id;
    expect(validateContent(c, "draft").length).toBeGreaterThan(0);
  });
  it("rejects more than 100 checkpoints", () => {
    const c = fixture();
    c.checkpoints = Array.from({ length: 101 }, (_, i) => ({
      ...c.checkpoints[0],
      id: crypto.randomUUID(),
      title: String(i),
    }));
    expect(validateContent(c, "draft").length).toBeGreaterThan(0);
  });
  it("rejects six photos and invalid roles", () => {
    const c = fixture();
    (c.checkpoints[0] as { photos: unknown }).photos = Array.from(
      { length: 6 },
      () => ({ assetId: crypto.randomUUID(), role: "other", description: "" }),
    );
    expect(validateContent(c, "draft").length).toBeGreaterThan(0);
  });
  it("rejects whitespace-only required content", () => {
    const c = fixture();
    c.checkpoints[0].explanation = "  \n ";
    expect(validateContent(c, "publish").length).toBeGreaterThan(0);
  });
});
it("compatible photo readers preserve omitted flags and restrict matching to real opted-in photos", async () => {
  const { contentSchema } = await import("../../src/domain/validation");
  const { eligibleMatchingPhotos } =
    await import("../../src/features/matching/types");
  const content: import("../../src/domain/tour").TourContent = fixture();
  const photo = {
    assetId: "40000000-0000-4000-8000-000000000001",
    role: "location" as const,
    description: "",
  };
  content.checkpoints[0].photos = [photo];
  expect(
    contentSchema.parse(content).checkpoints[0].photos[0],
  ).not.toHaveProperty("useForMatching");
  expect(eligibleMatchingPhotos(content.checkpoints[0])).toEqual([]);
  const opted = { ...photo, useForMatching: true };
  content.checkpoints[0].photos = [opted];
  expect(contentSchema.safeParse(content).success).toBe(true);
  expect(eligibleMatchingPhotos(content.checkpoints[0])).toEqual([opted]);
  content.checkpoints[0].photos = [{ ...opted, role: "illustration" }];
  expect(contentSchema.safeParse(content).success).toBe(false);
  expect(eligibleMatchingPhotos(content.checkpoints[0])).toEqual([]);
});
