import { beforeEach, expect, it, vi } from "vitest";
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("../../src/lib/supabase", () => ({
  supabase: { functions: { invoke } },
}));
import { prepareGeneration } from "../../src/features/ai/api";
const bundle = {
  draft: { id: "10000000-0000-4000-8000-000000000001", revision: 2 },
  contextRevision: 1,
};
const prepare = () =>
  prepareGeneration(
    bundle,
    { kind: "whole" },
    null,
    null,
    "10000000-0000-4000-8000-000000000002",
  );
beforeEach(() => vi.clearAllMocks());
it("accepts PostgreSQL ISO expiry timestamps with timezone offsets as well as Z", async () => {
  for (const expiresAt of [
    "2026-10-20T17:10:00+00:00",
    "2026-10-21T01:10:00+08:00",
    "2026-10-20T17:10:00Z",
  ]) {
    invoke.mockResolvedValue({
      data: { requestId: "10000000-0000-4000-8000-000000000003", expiresAt },
      error: null,
    });
    await expect(prepare()).resolves.toMatchObject({ expiresAt });
  }
});
it("shows a safe preparation response error instead of raw schema diagnostics", async () => {
  invoke.mockResolvedValue({
    data: { requestId: "invalid", expiresAt: "invalid" },
    error: null,
  });
  await expect(prepare()).rejects.toThrow(
    "The AI request response was invalid. Your draft has not changed. Check the same request before trying again.",
  );
});
