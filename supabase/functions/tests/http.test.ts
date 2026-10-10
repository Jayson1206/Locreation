import { strict as assert } from "node:assert";
import { readBounded, responseHeaders } from "../_shared/http.ts";
Deno.test(
  "bounded reader enforces actual bytes even without or with a false length header",
  async () => {
    for (const headers of [
      new Headers(),
      new Headers({ "content-length": "1" }),
    ]) {
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new Uint8Array(4));
          c.enqueue(new Uint8Array(4));
          c.close();
        },
      });
      const req = new Request("https://example.test", {
        method: "POST",
        headers,
        body: stream,
      });
      await assert.rejects(() => readBounded(req, 7), /request_too_large/);
    }
    const req = new Request("https://example.test", {
      method: "POST",
      body: new Uint8Array([1, 2, 3]),
    });
    assert.deepEqual(await readBounded(req, 3), new Uint8Array([1, 2, 3]));
  },
);

Deno.test(
  "photo endpoints accept the exact Locreation origin and reject lookalikes",
  () => {
    for (const origin of [
      "https://locreation.pages.dev",
      "https://fyp-educational-tours.pages.dev",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ]) {
      const request = new Request("https://example.test", {
        method: "OPTIONS",
        headers: { Origin: origin },
      });
      const headers = responseHeaders(request);
      assert.equal(headers.get("Access-Control-Allow-Origin"), origin);
      assert.equal(headers.get("Vary"), "Origin");
    }
    for (const origin of [
      "https://locreation.pages.dev.evil.test",
      "https://untrusted.pages.dev",
      "http://locreation.pages.dev",
    ]) {
      assert.throws(
        () =>
          responseHeaders(
            new Request("https://example.test", {
              headers: { Origin: origin },
            }),
          ),
        /origin_not_allowed/,
      );
    }
    assert.equal(
      responseHeaders(new Request("https://example.test")).get(
        "Access-Control-Allow-Origin",
      ),
      null,
    );
  },
);
