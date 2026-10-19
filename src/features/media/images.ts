type ImageInfo = {
  format: "jpeg" | "png" | "webp";
  width: number;
  height: number;
};
const text = (bytes: Uint8Array, start: number, length: number) =>
  new TextDecoder().decode(bytes.subarray(start, start + length));
function dimensions(info: ImageInfo, maxPixels = 40_000_000): ImageInfo {
  if (
    info.width < 1 ||
    info.height < 1 ||
    info.width > 20000 ||
    info.height > 20000 ||
    info.width * info.height > maxPixels
  )
    throw Error(
      `This image has too many pixels. Use a smaller photo (up to ${maxPixels / 1000000} megapixels).`,
    );
  return info;
}
function inspectHeader(bytes: Uint8Array): ImageInfo {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const invalid = () => {
    throw Error(
      "This photo could not be read. Choose a JPEG, PNG or WebP image.",
    );
  };
  if (
    bytes.length >= 24 &&
    bytes
      .subarray(0, 8)
      .every((b, i) => b === [137, 80, 78, 71, 13, 10, 26, 10][i])
  ) {
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset);
      if (offset + 12 + length > bytes.length) return invalid();
      if (text(bytes, offset + 4, 4) === "acTL")
        throw Error("Animated images are not supported. Choose a still photo.");
      offset += length + 12;
    }
    return dimensions({
      format: "png",
      width: view.getUint32(16),
      height: view.getUint32(20),
    });
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  ) {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset++] !== 255) return invalid();
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 217 || marker === 218) break;
      if (offset + 2 > bytes.length) return invalid();
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) return invalid();
      if (marker === 226 && text(bytes, offset + 2, 4) === "MPF\0")
        throw Error("Multiple-frame images are not supported.");
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(marker)
      ) {
        if (length < 8) return invalid();
        return dimensions({
          format: "jpeg",
          width: view.getUint16(offset + 5),
          height: view.getUint16(offset + 3),
        });
      }
      offset += length;
    }
    return invalid();
  }
  if (
    bytes.length >= 20 &&
    text(bytes, 0, 4) === "RIFF" &&
    text(bytes, 8, 4) === "WEBP"
  ) {
    if (view.getUint32(4, true) + 8 > bytes.length) return invalid();
    let offset = 12;
    const uint24 = (index: number) =>
      bytes[index] | (bytes[index + 1] << 8) | (bytes[index + 2] << 16);
    while (offset + 8 <= bytes.length) {
      const kind = text(bytes, offset, 4),
        length = view.getUint32(offset + 4, true),
        data = offset + 8;
      if (data + length > bytes.length) return invalid();
      if (kind === "VP8X" && length >= 10) {
        if (bytes[data] & 2)
          throw Error(
            "Animated images are not supported. Choose a still photo.",
          );
        return dimensions({
          format: "webp",
          width: uint24(data + 4) + 1,
          height: uint24(data + 7) + 1,
        });
      }
      if (kind === "VP8 " && length >= 10)
        return dimensions({
          format: "webp",
          width: view.getUint16(data + 6, true) & 16383,
          height: view.getUint16(data + 8, true) & 16383,
        });
      if (kind === "VP8L" && length >= 5) {
        const packed = view.getUint32(data + 1, true);
        return dimensions({
          format: "webp",
          width: (packed & 16383) + 1,
          height: ((packed >>> 14) & 16383) + 1,
        });
      }
      offset = data + length + (length % 2);
    }
    return invalid();
  }
  return invalid();
}
export function inspectImage(
  bytes: Uint8Array,
  limits = { maxPixels: 40_000_000, maxBytes: 10_000_000 },
): ImageInfo {
  if (bytes.length > limits.maxBytes)
    throw Error("Choose a photo smaller than 10 MB.");
  return dimensions(inspectHeader(bytes), limits.maxPixels);
}
export async function validateImageFile(file: File): Promise<ImageInfo> {
  if (file.size > 10_000_000) throw Error("Choose a photo smaller than 10 MB.");
  return inspectImage(new Uint8Array(await file.arrayBuffer()));
}
export async function prepareImage(file: File): Promise<Blob> {
  await validateImageFile(file);
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw Error(
      "This photo could not be decoded. Choose another JPEG, PNG or WebP image.",
    );
  }
  try {
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context)
      throw Error("Photo processing is unavailable in this browser.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.type === "image/jpeg" && blob.size <= 2_000_000)
        return blob;
    }
    throw Error(
      "This photo is too detailed to upload. Choose a smaller image.",
    );
  } finally {
    image.close();
  }
}
