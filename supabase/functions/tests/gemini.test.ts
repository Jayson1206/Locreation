import { strict as assert } from "node:assert";
import { generateGemini } from "../_shared/gemini.ts";
const input = {
  systemInstruction: "Use only supplied facts.",
  text: "A fictional checkpoint.",
  images: [
    {
      checkpointLabel: "checkpoint_1",
      mimeType: "image/jpeg" as const,
      bytes: new Uint8Array([1, 2, 3]),
    },
  ],
  responseSchema: { type: "object" },
};
const output = { suggestions: [], suggestedOrder: null, questions: [] };
function reply(value = output, finishReason = "STOP") {
  return new Response(
    JSON.stringify({
      candidates: [
        { finishReason, content: { parts: [{ text: JSON.stringify(value) }] } },
      ],
      usageMetadata: {
        promptTokenCount: 23,
        candidatesTokenCount: 15,
        thoughtsTokenCount: 7,
      },
    }),
  );
}
Deno.test(
  "Gemini adapter sends selected bytes and structured output settings without putting a credential in the URL",
  async () => {
    let capturedUrl = "",
      capturedHeaders = new Headers(),
      payload: Record<string, unknown> = {};
    const fetcher = (async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = new Headers(init?.headers);
      payload = JSON.parse(String(init?.body));
      return reply();
    }) as typeof fetch;
    const result = await generateGemini(input, {
      apiKey: "fictional-key",
      model: "gemini-3.5-flash-lite",
      signal: new AbortController().signal,
      fetcher,
    });
    assert.equal(
      capturedUrl,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    );
    assert.equal(capturedUrl.includes("fictional-key"), false);
    assert.equal(capturedHeaders.get("x-goog-api-key"), "fictional-key");
    assert.equal("tools" in payload, false);
    assert.deepEqual(payload.generationConfig, {
      responseMimeType: "application/json",
      responseJsonSchema: input.responseSchema,
      maxOutputTokens: 8000,
    });
    assert.match(JSON.stringify(payload), /AQID/);
    assert.deepEqual(result.output, output);
    assert.deepEqual(result.usage, { inputTokens: 23, outputTokens: 22 });
  },
);
Deno.test(
  "Gemini refuses incomplete, blocked, malformed and oversized replies rather than inventing a complete proposal",
  async () => {
    for (const [response, expected] of [
      [reply(output, "MAX_TOKENS"), "ai_output_incomplete"],
      [
        new Response(
          JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }),
        ),
        "ai_refused",
      ],
      [
        new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: "STOP",
                content: { parts: [{ text: "not JSON" }] },
              },
            ],
          }),
        ),
        "invalid_ai_output",
      ],
      [new Response("x".repeat(512001)), "invalid_ai_output"],
    ] as const) {
      await assert.rejects(
        () =>
          generateGemini(input, {
            apiKey: "fictional-key",
            model: "gemini-3.5-flash-lite",
            signal: new AbortController().signal,
            fetcher: (async () => response) as typeof fetch,
          }),
        { message: expected },
      );
    }
  },
);
Deno.test(
  "provider failures never expose their response body or automatically retry",
  async () => {
    for (const status of [429, 503]) {
      let calls = 0;
      await assert.rejects(
        () =>
          generateGemini(input, {
            apiKey: "fictional-key",
            model: "gemini-3.5-flash-lite",
            signal: new AbortController().signal,
            fetcher: (async () => {
              calls++;
              return new Response("sensitive upstream diagnostic", { status });
            }) as typeof fetch,
          }),
        { message: status === 429 ? "ai_rate_limited" : "ai_unavailable" },
      );
      assert.equal(calls, 1);
    }
  },
);
