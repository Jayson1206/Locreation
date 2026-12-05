import { PhotoError } from "../../src/features/media/api";
import { act, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { File as NodeFile } from "node:buffer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  usePhotoMatching,
  type MatchingWorker,
} from "../../src/features/matching/usePhotoMatching";
import type { MatchingIdentity } from "../../src/features/matching/types";
const identity: MatchingIdentity = {
  mode: "public",
  shareId: "share",
  revision: 1,
  checkpointId: "checkpoint",
  assetIds: ["reference"],
};
class FakeWorker {
  onmessage: MatchingWorker["onmessage"] = null;
  onerror: MatchingWorker["onerror"] = null;
  messages: Record<string, unknown>[] = [];
  terminate = vi.fn();
  postMessage(message: Record<string, unknown>) {
    this.messages.push(message);
  }
  emit(type: string, patch: Record<string, unknown> = {}) {
    const source = this.messages.at(-1);
    this.onmessage?.({ data: { ...source, type, ...patch } } as MessageEvent);
  }
}
const png = () =>
  new Uint8Array(readFileSync("tests/fixtures/images/transparent.png"));
const file = (bytes = png()) =>
  new NodeFile([bytes], "test.png", { type: "image/png" }) as unknown as File;
let worker: FakeWorker,
  createWorker: ReturnType<typeof vi.fn<() => MatchingWorker>>,
  revoked: ReturnType<typeof vi.fn<(url: string) => void>>;
beforeEach(() => {
  worker = new FakeWorker();
  createWorker = vi.fn(() => worker);
  revoked = vi.fn<(url: string) => void>();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:fictional-preview");
      static revokeObjectURL = revoked;
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("rejects oversized bytes and decoded-size headers before a worker or decoder sees the file", async () => {
  const hook = renderHook(() => usePhotoMatching(identity, { createWorker }));
  await act(async () => {
    await hook.result.current.prepare(file(new Uint8Array(10000001)));
  });
  expect(createWorker).not.toHaveBeenCalled();
  expect(hook.result.current.state.phase).toBe("error");
  const huge = png();
  new DataView(huge.buffer).setUint32(16, 4001);
  new DataView(huge.buffer).setUint32(20, 4000);
  await act(async () => {
    await hook.result.current.prepare(file(huge));
  });
  expect(createWorker).not.toHaveBeenCalled();
  expect(hook.result.current.state.phase).toBe("error");
});
it("prepares an allowed 16MP header, then cancellation terminates the worker and revokes preview", async () => {
  const bytes = png();
  new DataView(bytes.buffer).setUint32(16, 4000);
  new DataView(bytes.buffer).setUint32(20, 4000);
  const hook = renderHook(() => usePhotoMatching(identity, { createWorker }));
  await act(async () => {
    await hook.result.current.prepare(file(bytes));
  });
  expect(createWorker).toHaveBeenCalledOnce();
  act(() => worker.emit("preview", { blob: new Blob(["fictional preview"]) }));
  expect(hook.result.current.state.phase).toBe("ready");
  expect(hook.result.current.previewUrl).toBe("blob:fictional-preview");
  act(() => hook.result.current.cancel());
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(revoked).toHaveBeenCalledWith("blob:fictional-preview");
  expect(hook.result.current.previewUrl).toBe(null);
});
it("checkpoint and operation changes ignore old worker completions and clear temporary data", async () => {
  const hook = renderHook(
    ({ source }) => usePhotoMatching(source, { createWorker }),
    { initialProps: { source: identity } },
  );
  await act(async () => {
    await hook.result.current.prepare(file());
  });
  const old = worker.messages[0];
  act(() => worker.emit("preview", { blob: new Blob(["preview"]) }));
  hook.rerender({ source: { ...identity, revision: 2 } });
  act(() =>
    worker.onmessage?.({
      data: {
        ...old,
        type: "result",
        status: "similarities",
        methodVersion: "orb-v1",
      },
    } as MessageEvent),
  );
  expect(hook.result.current.result).toBe(null);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(revoked).toHaveBeenCalledOnce();
});
it("the matching deadline terminates work and unmount releases preview URLs", async () => {
  vi.useFakeTimers();
  const hook = renderHook(() =>
    usePhotoMatching(identity, {
      createWorker,
      loadReferences: async () => [
        { assetId: "reference", bytes: new ArrayBuffer(1) },
      ],
    }),
  );
  await act(async () => {
    await hook.result.current.prepare(file());
  });
  act(() => worker.emit("preview", { blob: new Blob(["preview"]) }));
  await act(async () => {
    await hook.result.current.compare();
  });
  act(() => vi.advanceTimersByTime(20001));
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(hook.result.current.state.phase).toBe("error");
  expect(hook.result.current.state.message).toMatch(/too long/i);
  hook.unmount();
  expect(revoked).toHaveBeenCalledOnce();
});
it("retry clears the prior query and a wrong operation cannot display a result", async () => {
  const hook = renderHook(() => usePhotoMatching(identity, { createWorker }));
  await act(async () => {
    await hook.result.current.prepare(file());
  });
  act(() =>
    worker.emit("preview", {
      operationId: "old-operation",
      blob: new Blob(["wrong"]),
    }),
  );
  expect(hook.result.current.previewUrl).toBe(null);
  act(() => worker.emit("preview", { blob: new Blob(["correct"]) }));
  act(() => hook.result.current.retry());
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(hook.result.current.state.phase).toBe("idle");
  expect(revoked).toHaveBeenCalledOnce();
});
it("a blocked worker reports an optional-feature fallback without exposing implementation errors", async () => {
  const hook = renderHook(() =>
    usePhotoMatching(identity, {
      createWorker: () => {
        throw Error("blocked worker constructor");
      },
    }),
  );
  await act(async () => {
    await hook.result.current.prepare(file());
  });
  expect(hook.result.current.state.message).toMatch(/continue exploring/);
  expect(hook.result.current.state.message).not.toMatch(/constructor/);
});
it("changed publication signing clears the query and requests a reload rather than comparing stale references", async () => {
  const hook = renderHook(() =>
    usePhotoMatching(identity, {
      createWorker,
      loadReferences: async () => {
        throw new PhotoError("publication_changed", "Published tour changed");
      },
    }),
  );
  await act(async () => {
    await hook.result.current.prepare(file());
  });
  act(() => worker.emit("preview", { blob: new Blob(["preview"]) }));
  await act(async () => {
    await hook.result.current.compare();
  });
  expect(hook.result.current.state.reloadRequired).toBe(true);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.messages).toHaveLength(1);
  expect(hook.result.current.result).toBe(null);
});
