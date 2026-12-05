import { signPhotos } from "../media/api";
import type { MatchingIdentity } from "./types";
export type MatchingReference = { assetId: string; bytes: ArrayBuffer };
export async function loadMatchingReferences(
  identity: MatchingIdentity,
  signal: AbortSignal,
): Promise<MatchingReference[]> {
  const signed = await signPhotos(
    identity.mode === "public"
      ? {
          mode: "public",
          shareId: identity.shareId,
          revision: identity.revision,
          assetIds: identity.assetIds,
        }
      : {
          mode: "author",
          tourId: identity.tourId,
          assetIds: identity.assetIds,
        },
    signal,
  );
  signal.throwIfAborted();
  if (
    signed.length !== identity.assetIds.length ||
    new Set(signed.map((item) => item.assetId)).size !==
      identity.assetIds.length
  )
    throw Error("reference_unavailable");
  const result: MatchingReference[] = [];
  for (const assetId of identity.assetIds) {
    const entry = signed.find((item) => item.assetId === assetId);
    if (!entry) throw Error("reference_unavailable");
    const response = await fetch(entry.url, {
      method: "GET",
      signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (
      !response.ok ||
      Number(response.headers.get("content-length")) > 2_000_000 ||
      !response.body
    )
      throw Error("reference_unavailable");
    const reader = response.body.getReader();
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 2_000_000) {
          await reader.cancel();
          throw Error("reference_unavailable");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (!size) throw Error("reference_unavailable");
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    result.push({ assetId, bytes: bytes.buffer });
  }
  return result;
}
