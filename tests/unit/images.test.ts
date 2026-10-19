// @vitest-environment node
import { readFileSync } from "node:fs";
import { File } from "node:buffer";
import { it, expect } from "vitest";
import {
  inspectImage,
  validateImageFile,
} from "../../src/features/media/images";
const bytes = (name: string) =>
  new Uint8Array(readFileSync("tests/fixtures/images/" + name));
it("reads real supported image dimensions from signatures, regardless of claimed MIME or extension", async () => {
  for (const name of [
    "red.jpg",
    "transparent.png",
    "blue.webp",
    "rotated-gps.jpg",
  ]) {
    expect(inspectImage(bytes(name))).toMatchObject({ width: 40, height: 20 });
    const file = new File([bytes(name)], "wrong.svg", { type: "text/plain" });
    await expect(
      validateImageFile(file as unknown as globalThis.File),
    ).resolves.toMatchObject({ width: 40, height: 20 });
  }
});
it("rejects malformed headers, unsupported formats, source byte overflow and decompression-sized dimensions", async () => {
  for (const data of [
    new TextEncoder().encode("<svg/>"),
    bytes("red.jpg").subarray(0, 10),
    new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99]),
  ])
    expect(() => inspectImage(data)).toThrow();
  const huge = bytes("transparent.png").slice();
  new DataView(huge.buffer).setUint32(16, 40000);
  new DataView(huge.buffer).setUint32(20, 40000);
  expect(() => inspectImage(huge)).toThrow("too many pixels");
  const file = new File([new Uint8Array(10_000_001)], "big.jpg");
  await expect(
    validateImageFile(file as unknown as globalThis.File),
  ).rejects.toThrow("10 MB");
});
it("matching can impose a 16MP and 10MB header limit without changing upload defaults", () => {
  const data = bytes("transparent.png").slice(),
    view = new DataView(data.buffer);
  view.setUint32(16, 5000);
  view.setUint32(20, 4000);
  expect(inspectImage(data).width).toBe(5000);
  expect(() =>
    inspectImage(data, { maxPixels: 16000000, maxBytes: 10000000 }),
  ).toThrow("16");
  expect(() =>
    inspectImage(new Uint8Array(10000001), {
      maxPixels: 16000000,
      maxBytes: 10000000,
    }),
  ).toThrow("10 MB");
});
