import { strict as assert } from "node:assert";
import { readBounded } from "../_shared/http.ts";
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
