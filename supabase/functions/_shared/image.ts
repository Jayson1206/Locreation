import {
  AlphaAction,
  initializeImageMagick,
  MagickColors,
  MagickFormat,
  MagickImageCollection,
  MagickReadSettings,
  ResourceLimits,
} from "npm:@imagemagick/magick-wasm@0.0.44";
let ready: Promise<void> | undefined;
function initialize(): Promise<void> {
  return (ready ??= (async () => {
    await initializeImageMagick(
      await Deno.readFile(
        new URL(
          import.meta
            .resolve("npm:@imagemagick/magick-wasm@0.0.44/magick.wasm"),
        ),
      ),
    );
    ResourceLimits.width = 1600n;
    ResourceLimits.height = 1600n;
    ResourceLimits.listLength = 2n;
    ResourceLimits.disk = 0n;
    ResourceLimits.memory = 64n * 1024n * 1024n;
    ResourceLimits.maxProfileSize = 256n * 1024n;
  })());
}
function formatOf(bytes: Uint8Array): MagickFormat {
  if (
    bytes.length >= 3 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  )
    return MagickFormat.Jpeg;
  if (
    bytes.length >= 8 &&
    bytes
      .slice(0, 8)
      .every((b, i) => b === [137, 80, 78, 71, 13, 10, 26, 10][i])
  )
    return MagickFormat.Png;
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  )
    return MagickFormat.WebP;
  throw new Error("unsupported_image");
}
export async function processImage(
  bytes: Uint8Array,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  if (bytes.length === 0 || bytes.length > 2_000_000)
    throw new Error("image_too_large");
  const format = formatOf(bytes);
  await initialize();
  try {
    return MagickImageCollection.use((frames) => {
      const settings = new MagickReadSettings({ format });
      const check = () => {
        if (frames.length !== 1) throw new Error("animated_image");
        const image = frames[0];
        if (
          image.format !== format ||
          image.width < 1 ||
          image.height < 1 ||
          image.width > 1600 ||
          image.height > 1600 ||
          image.width * image.height > 2_560_000
        )
          throw new Error("invalid_dimensions");
      };
      frames.ping(bytes, settings);
      check();
      frames.read(bytes, settings);
      check();
      const image = frames[0];
      image.autoOrient();
      image.backgroundColor = MagickColors.White;
      image.alpha(AlphaAction.Remove);
      image.strip();
      image.quality = 85;
      const output = image.write(MagickFormat.Jpeg, (data) =>
        Uint8Array.from(data),
      );
      if (output.length > 2_000_000)
        throw new Error("processed_image_too_large");
      return { bytes: output, width: image.width, height: image.height };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      [
        "animated_image",
        "invalid_dimensions",
        "processed_image_too_large",
      ].includes(message)
    )
      throw error;
    throw new Error("invalid_image");
  }
}
