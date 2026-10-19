/// <reference lib="webworker" />
import { compareReferences, MATCHER_VERSION } from "./matcher";
import { inspectImage } from "../media/images";
import type { Cv, NativeAllocation } from "./opencv-types";
import type { MatchingIdentity } from "./types";
import type { MatchingReference } from "./references";
const scope = self as unknown as DedicatedWorkerGlobalScope & {
  cv?: Cv;
  Module?: Record<string, unknown>;
};
let current: {
  operationId: string;
  identity: MatchingIdentity;
  query: ImageData;
} | null = null;
let runtime: Promise<{ cv: Cv }> | null = null;
function emit(
  type: string,
  value: { operationId: string; identity: MatchingIdentity },
  extra: Record<string, unknown> = {},
) {
  scope.postMessage({
    type,
    operationId: value.operationId,
    identity: value.identity,
    ...extra,
  });
}
function loadCv(): Promise<{ cv: Cv }> {
  if (runtime) return runtime;
  runtime = new Promise((resolve, reject) => {
    const ready = () => {
      const cv = (scope.cv ?? scope.Module) as Cv;
      try {
        const owned: NativeAllocation[] = [];
        try {
          const orb = new cv.ORB();
          owned.push(orb);
          orb.setMaxFeatures(1000);
          const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
          owned.push(matcher);
          const a = new cv.Mat(2, 32, cv.CV_8U);
          owned.push(a);
          a.data.fill(0);
          const b = new cv.Mat(2, 32, cv.CV_8U);
          owned.push(b);
          b.data.fill(1);
          const matches = new cv.DMatchVectorVector();
          owned.push(matches);
          matcher.knnMatch(a, b, matches, 2);
          const points = cv.matFromArray(
            4,
            1,
            cv.CV_32FC2,
            [0, 0, 50, 0, 50, 50, 0, 50],
          );
          owned.push(points);
          const mask = new cv.Mat();
          owned.push(mask);
          const homography = cv.findHomography(
            points,
            points,
            cv.RANSAC,
            3,
            mask,
            2000,
            0.995,
          );
          owned.push(homography);
          if (
            homography.empty() ||
            homography.rows !== 3 ||
            matches.size() !== 2
          )
            throw Error();
        } finally {
          owned.reverse().forEach((value) => value.delete());
        }
        resolve({ cv }); // Never resolve cv itself: the legacy Module is thenable.
      } catch {
        reject(Error("runtime_unavailable"));
      }
    };
    scope.Module = {
      onRuntimeInitialized: ready,
      onAbort: () => reject(Error("runtime_unavailable")),
    };
    try {
      scope.importScripts("/vendor/opencv/4.13.0/opencv.js");
    } catch {
      reject(Error("runtime_unavailable"));
    }
  });
  return runtime;
}
async function pixels(
  blob: Blob,
  maxPixels: number,
  previewNeeded = true,
): Promise<{ image: ImageData; preview: Blob | null }> {
  if (
    typeof createImageBitmap !== "function" ||
    typeof OffscreenCanvas !== "function"
  )
    throw Error("unsupported");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  inspectImage(bytes, { maxPixels, maxBytes: 10_000_000 });
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    throw Error("invalid_image");
  }
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  try {
    if (bitmap.width * bitmap.height > maxPixels) throw Error("invalid_image");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw Error("unsupported");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    return {
      image,
      preview: previewNeeded
        ? await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 })
        : null,
    };
  } finally {
    bitmap.close();
    canvas.width = 1;
    canvas.height = 1;
  }
}
scope.onmessage = async (event) => {
  const message = event.data as {
    type: string;
    operationId: string;
    identity: MatchingIdentity;
    file?: File;
    references?: MatchingReference[];
  };
  try {
    if (message.type === "prepare" && message.file) {
      current = null;
      const prepared = await pixels(message.file, 16_000_000);
      current = {
        operationId: message.operationId,
        identity: message.identity,
        query: prepared.image,
      };
      emit("preview", message, { blob: prepared.preview });
    } else if (
      message.type === "compare" &&
      current &&
      current.operationId === message.operationId &&
      JSON.stringify(current.identity) === JSON.stringify(message.identity)
    ) {
      const references = message.references ?? [];
      if (
        references.length > 5 ||
        references.length !== message.identity.assetIds.length ||
        new Set(references.map((item) => item.assetId)).size !==
          references.length ||
        references.some(
          (item) =>
            !message.identity.assetIds.includes(item.assetId) ||
            item.bytes.byteLength < 1 ||
            item.bytes.byteLength > 2_000_000,
        )
      )
        throw Error("reference_unavailable");
      const { cv } = await loadCv();
      emit("ready", message);
      const query = current.query;
      async function* decodedReferences() {
        for (const reference of references) {
          emit("progress", message);
          const decoded = await pixels(
            new Blob([reference.bytes], { type: "image/jpeg" }),
            2_560_000,
            false,
          );
          yield { assetId: reference.assetId, pixels: decoded.image };
        }
      }
      const result = await compareReferences(query, decodedReferences(), cv);
      current = null;
      emit("result", message, {
        status: result.status,
        methodVersion: MATCHER_VERSION,
      });
    }
  } catch (error) {
    const code =
      error instanceof Error &&
      ["unsupported", "invalid_image", "runtime_unavailable"].includes(
        error.message,
      )
        ? error.message
        : "processing_error";
    emit("error", message, { code });
  }
};
