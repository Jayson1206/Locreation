import {
  ApiError,
  readBounded,
  responseHeaders,
  errorResponse,
} from "./http.ts";
type Claim = {
  status: "pending" | "ready" | "in_progress";
  objectKey?: string;
};
export type Asset = { assetId: string; objectKey: string };
export interface MediaPort {
  authenticate(header: string | null): Promise<string>;
  claim(
    id: string,
    tour: string,
    owner: string,
    attempt: string,
  ): Promise<Claim>;
  process(
    bytes: Uint8Array,
  ): Promise<{ bytes: Uint8Array; width: number; height: number }>;
  put(key: string, bytes: Uint8Array): Promise<void>;
  finish(
    id: string,
    attempt: string,
    bytes: number,
    width: number,
    height: number,
  ): Promise<void>;
  read(id: string): Promise<{ status: string }>;
  fail(id: string, attempt: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  authorize(
    request: Record<string, unknown>,
    owner: string | null,
  ): Promise<Asset[]>;
  sign(keys: string[], expiry: number): Promise<string[]>;
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(value: string | null): string {
  if (!value || !uuid.test(value)) throw new ApiError("invalid_request");
  return value;
}
function success(value: unknown, headers: Headers) {
  return new Response(JSON.stringify(value), { headers });
}
export async function upload(
  request: Request,
  port: MediaPort,
): Promise<Response> {
  let headers = new Headers({ "Cache-Control": "no-store" });
  try {
    headers = responseHeaders(request);
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (request.method !== "POST")
      throw new ApiError("method_not_allowed", 405);
    const owner = await port.authenticate(request.headers.get("authorization"));
    const tour = id(request.headers.get("x-tour-id")),
      asset = id(request.headers.get("x-upload-id")),
      attempt = crypto.randomUUID();
    const claim = await port.claim(asset, tour, owner, attempt);
    if (claim.status === "ready") return success({ assetId: asset }, headers);
    if (claim.status === "in_progress")
      throw new ApiError("upload_in_progress", 409);
    if (!claim.objectKey) throw Error("missing_object_key");
    const objectKey = claim.objectKey;
    let stored = false;
    try {
      const image = await port.process(await readBounded(request, 2_000_000));
      await port.put(objectKey, image.bytes);
      stored = true;
      try {
        await port.finish(
          asset,
          attempt,
          image.bytes.length,
          image.width,
          image.height,
        );
      } catch (error) {
        // A lost response can conceal a committed transaction. Never delete until a
        // readback and an atomic transition prove this pending claim cannot finish.
        const current = await port.read(asset);
        if (current.status === "ready")
          return success({ assetId: asset }, headers);
        const cancelled = await port.fail(asset, attempt);
        if (cancelled) await port.remove(objectKey);
        else if ((await port.read(asset)).status === "ready")
          return success({ assetId: asset }, headers);
        throw error;
      }
      return success({ assetId: asset }, headers);
    } catch (error) {
      // Failure to release stays pending until the ten-minute lease expires.
      if (!stored) {
        try {
          await port.fail(asset, attempt);
        } catch {
          /* Reconciliation preserves the row and object. */
        }
      }
      throw error;
    }
  } catch (error) {
    return errorResponse(error, headers);
  }
}
export async function sign(
  request: Request,
  port: MediaPort,
): Promise<Response> {
  let headers = new Headers({ "Cache-Control": "no-store" });
  try {
    headers = responseHeaders(request);
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (request.method !== "POST")
      throw new ApiError("method_not_allowed", 405);
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(
        new TextDecoder().decode(await readBounded(request, 40_000)),
      );
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError("invalid_request");
    }
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new ApiError("invalid_request");
    const owner =
      input.mode === "author"
        ? await port.authenticate(request.headers.get("authorization"))
        : null;
    const assets = await port.authorize(input, owner);
    const urls = assets.length
      ? await port.sign(
          assets.map((a) => a.objectKey),
          900,
        )
      : [];
    if (urls.length !== assets.length || urls.some((url) => !url))
      throw Error("signing_failed");
    await port.authorize(input, owner);
    const expiresAt = new Date(Date.now() + 900_000).toISOString();
    return success(
      assets.map((asset, i) => ({
        assetId: asset.assetId,
        url: urls[i],
        expiresAt,
      })),
      headers,
    );
  } catch (error) {
    return errorResponse(error, headers);
  }
}
