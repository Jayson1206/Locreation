import { ApiError, readBounded } from "./http.ts";
export type ProviderInput = {
  systemInstruction: string;
  text: string;
  images: {
    checkpointLabel: string;
    mimeType: "image/jpeg";
    bytes: Uint8Array;
  }[];
  responseSchema: Record<string, unknown>;
};
export type Usage = { inputTokens: number; outputTokens: number };
function base64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
export async function generateGemini(
  input: ProviderInput,
  options: {
    apiKey: string;
    model: string;
    signal: AbortSignal;
    fetcher: typeof fetch;
  },
): Promise<{ output: unknown; usage: Usage }> {
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(options.model))
    throw new ApiError("ai_not_configured", 503);
  let response: Response;
  try {
    response = await options.fetcher(
      `https://generativelanguage.googleapis.com/v1beta/models/${options.model}:generateContent`,
      {
        method: "POST",
        signal: options.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": options.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemInstruction }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: input.text },
                ...input.images.flatMap((image) => [
                  { text: `Selected photo for ${image.checkpointLabel}` },
                  {
                    inlineData: {
                      mimeType: image.mimeType,
                      data: base64(image.bytes),
                    },
                  },
                ]),
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: input.responseSchema,
            maxOutputTokens: 8000,
          },
        }),
      },
    );
  } catch {
    throw new ApiError(
      options.signal.aborted ? "ai_timeout" : "ai_unavailable",
      503,
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new ApiError(
      response.status === 429 ? "ai_rate_limited" : "ai_unavailable",
      response.status === 429 ? 429 : 503,
    );
  }
  let body;
  try {
    body = JSON.parse(
      new TextDecoder().decode(await readBounded(response, 512000)),
    );
  } catch {
    throw new ApiError("invalid_ai_output", 502);
  }
  if (body.promptFeedback?.blockReason) throw new ApiError("ai_refused", 502);
  const candidate = body.candidates?.[0];
  if (
    ["SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST"].includes(
      candidate?.finishReason,
    )
  )
    throw new ApiError("ai_refused", 502);
  if (candidate?.finishReason !== "STOP")
    throw new ApiError("ai_output_incomplete", 502);
  let output;
  try {
    const parts = candidate.content.parts;
    if (
      !Array.isArray(parts) ||
      parts.some((p) => !p.thought && typeof p.text !== "string")
    )
      throw Error();
    output = JSON.parse(
      parts
        .filter((p) => !p.thought)
        .map((p) => p.text)
        .join(""),
    );
  } catch {
    throw new ApiError("invalid_ai_output", 502);
  }
  const count = (value: unknown) =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0
      ? value
      : 0;
  const usage = body.usageMetadata;
  return {
    output,
    usage: {
      inputTokens: count(usage?.promptTokenCount),
      outputTokens:
        count(usage?.candidatesTokenCount) + count(usage?.thoughtsTokenCount),
    },
  };
}
