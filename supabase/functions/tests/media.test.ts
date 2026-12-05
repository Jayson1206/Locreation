import { strict as assert } from "node:assert";
import { upload, sign, type MediaPort } from "../_shared/media.ts";
const id = "10000000-0000-4000-8000-000000000001";
function port(overrides: Partial<MediaPort> = {}): MediaPort {
  return {
    authenticate: async () => id,
    claim: async () => ({ status: "pending", objectKey: "opaque.jpg" }),
    process: async () => ({ bytes: new Uint8Array([1]), width: 1, height: 1 }),
    put: async () => {},
    finish: async () => {},
    read: async () => ({ status: "pending" }),
    fail: async () => true,
    remove: async () => {},
    authorize: async () => [{ assetId: id, objectKey: "opaque.jpg" }],
    sign: async () => ["https://example.test/signed"],
    ...overrides,
  };
}
function request() {
  return new Request("https://example.test", {
    method: "POST",
    headers: {
      authorization: "Bearer fictional",
      "x-tour-id": id,
      "x-upload-id": id,
    },
    body: new Uint8Array([1]),
  });
}
Deno.test("unsigned uploads never process an image", async () => {
  let touched = false;
  const p = port({
    authenticate: async () => {
      throw new Error("sign_in_required");
    },
    process: async () => {
      touched = true;
      throw Error();
    },
  });
  assert.equal((await upload(request(), p)).status, 401);
  assert.equal(touched, false);
});
Deno.test(
  "duplicate pending uploads return retryable conflict without writing or compensating",
  async () => {
    let touched = false;
    const p = port({
      claim: async () => ({ status: "in_progress" }),
      put: async () => {
        touched = true;
      },
      remove: async () => {
        touched = true;
      },
    });
    assert.equal((await upload(request(), p)).status, 409);
    assert.equal(touched, false);
  },
);
Deno.test(
  "uncertain finalization reads ready state and never deletes the committed object",
  async () => {
    let removed = false;
    const p = port({
      finish: async () => {
        throw Error("connection_lost");
      },
      read: async () => ({ status: "ready" }),
      remove: async () => {
        removed = true;
      },
    });
    const response = await upload(request(), p);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { assetId: id });
    assert.equal(removed, false);
  },
);
Deno.test(
  "compensation must win the pending claim before removing its own new object",
  async () => {
    const events: string[] = [];
    const p = port({
      finish: async () => {
        throw Error("connection_lost");
      },
      fail: async () => {
        events.push("fail");
        return true;
      },
      remove: async () => {
        events.push("remove");
      },
    });
    assert.equal((await upload(request(), p)).status, 503);
    assert.deepEqual(events, ["fail", "remove"]);
  },
);
Deno.test(
  "a failed readback keeps the object and claim for reconciliation",
  async () => {
    let deleted = false;
    const p = port({
      finish: async () => {
        throw Error("connection_lost");
      },
      read: async () => {
        throw Error("still_offline");
      },
      fail: async () => {
        deleted = true;
        return true;
      },
      remove: async () => {
        deleted = true;
      },
    });
    assert.equal((await upload(request(), p)).status, 503);
    assert.equal(deleted, false);
  },
);
Deno.test(
  "publication change during signing suppresses all generated URLs",
  async () => {
    let checks = 0;
    const p = port({
      authorize: async () => {
        if (++checks === 2) throw Error("publication_changed");
        return [{ assetId: id, objectKey: "opaque.jpg" }];
      },
    });
    const req = new Request("https://example.test", {
      method: "POST",
      body: JSON.stringify({
        mode: "public",
        shareId: id,
        revision: 1,
        assetIds: [id],
      }),
    });
    const response = await sign(req, p);
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: "publication_changed" });
    assert.equal(response.headers.get("cache-control"), "no-store");
  },
);
Deno.test("signed response exposes only asset ID, URL and expiry", async () => {
  const req = new Request("https://example.test", {
    method: "POST",
    body: JSON.stringify({
      mode: "public",
      shareId: id,
      revision: 1,
      assetIds: [id],
    }),
  });
  const response = await sign(req, port());
  const body = await response.json();
  assert.deepEqual(Object.keys(body[0]).sort(), [
    "assetId",
    "expiresAt",
    "url",
  ]);
});
