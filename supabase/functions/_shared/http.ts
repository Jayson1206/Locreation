export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}
export async function readBounded(
  request: Pick<Request, "headers" | "body">,
  limit: number,
): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length"));
  if (declared > limit) throw new ApiError("request_too_large", 413);
  if (!request.body) throw new ApiError("empty_request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new ApiError("request_too_large", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
const origins = new Set([
  "https://locreation.pages.dev",
  "https://fyp-educational-tours.pages.dev",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
export function responseHeaders(request: Request): Headers {
  const headers = new Headers({
    "Cache-Control": "no-store",
    Vary: "Origin",
    "Content-Type": "application/json",
  });
  const origin = request.headers.get("origin");
  if (origin && !origins.has(origin))
    throw new ApiError("origin_not_allowed", 403);
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  headers.set(
    "Access-Control-Allow-Headers",
    "authorization, apikey, content-type, x-client-info, x-tour-id, x-upload-id",
  );
  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  return headers;
}
export function errorResponse(error: unknown, headers: Headers): Response {
  const code = error instanceof Error ? error.message : "";
  const statuses: Record<string, number> = {
    forbidden: 403,
    sign_in_required: 401,
    publication_changed: 409,
    upload_in_progress: 409,
    claim_lost: 409,
  };
  const known = [
    "unsupported_image",
    "invalid_image",
    "invalid_dimensions",
    "animated_image",
    "image_too_large",
    "processed_image_too_large",
    "invalid_request",
    ...Object.keys(statuses),
  ];
  const status =
    error instanceof ApiError
      ? error.status
      : (statuses[code] ?? (known.includes(code) ? 400 : 503));
  const safe =
    error instanceof ApiError
      ? error.code
      : known.includes(code)
        ? code
        : "temporarily_unavailable";
  return new Response(JSON.stringify({ error: safe }), { status, headers });
}
