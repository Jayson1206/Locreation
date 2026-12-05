import { strict as assert } from "node:assert";
import { ImageMagick, MagickFormat } from "npm:@imagemagick/magick-wasm@0.0.44";
import { processImage } from "../_shared/image.ts";
const fixture = (name: string) =>
  Deno.readFile(
    new URL("../../../tests/fixtures/images/" + name, import.meta.url),
  );
Deno.test(
  "JPEG, PNG and WebP are decoded and emitted as bounded metadata-free JPEGs",
  async () => {
    for (const name of [
      "red.jpg",
      "transparent.png",
      "blue.webp",
      "rotated-gps.jpg",
      "near-limit.jpg", "detailed.jpg",
    ]) {
      const result = await processImage(await fixture(name));
      assert(result.bytes.length <= 2_000_000);
      assert(result.width * result.height <= 2_560_000);
      assert.equal(result.bytes[0], 255);
      assert.equal(result.bytes[1], 216);
      ImageMagick.read(result.bytes, MagickFormat.Jpeg, (image) => {
        assert.equal(image.hasAlpha, false);
        assert.deepEqual(image.profileNames, []);
        if (name === "rotated-gps.jpg") {
          assert.equal(image.width, 20);
          assert.equal(image.height, 40);
        }
        if (name === "transparent.png") {
          const pixel = image.getPixels((p) => p.getPixel(0, 0));
          assert(pixel.slice(0, 3).every((value) => value > 245));
        }
      });
    }
  },
);
Deno.test(
  "rejects SVG, disguised input, oversize dimensions, truncation and transport overflow",
  async () => {
    const png = await fixture("transparent.png");
    for (const input of [
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99]),
      png.subarray(0, Math.floor(png.length / 2)),
      await fixture("oversize.png"), await fixture("animated.webp"),
      new Uint8Array(2_000_001),
    ]) {
      await assert.rejects(() => processImage(input));
    }
  },
);
