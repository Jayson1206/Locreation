import {
  authoringBundleSchema,
  aiProposalSchema,
  type AuthoringBundle,
  type AiProposal,
} from "../../src/domain/authoring";
type Reply = { ok: boolean; status: number; data: unknown };
type Call = (
  name: string,
  args: Record<string, unknown>,
  anonymous?: boolean,
) => Promise<Reply>;
type Check = { name: string; passed: boolean };
const canonical = (value: unknown) =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}
const message = (r: Reply) =>
  r.data && typeof r.data === "object" && "message" in r.data
    ? r.data.message
    : "";
function applyArgs(
  bundle: AuthoringBundle,
  p: AiProposal,
  id: string,
  value: string,
) {
  return {
    p_id: bundle.draft.id,
    p_proposal_id: p.id,
    p_expected_proposal_version: p.version,
    p_expected_revision: bundle.draft.revision,
    p_expected_context_revision: bundle.contextRevision,
    p_operation_id: id,
    p_selection: {
      accepted: [{ checkpointId: null, field: "introduction", value }],
      acceptSuggestedOrder: false,
    },
  };
}
export async function authoringChecks(
  call: Call,
  checks: Check[],
  fixtures: { id: string; title: string; testFixture: true }[],
  maxActive: () => number,
) {
  const params = new URL(location.href).searchParams,
    run = params.get("runId") ?? "",
    ids = (params.get("ids") ?? "").split(",");
  assert(
    uuid.test(run) &&
      ids.length === 4 &&
      ids.every((id) => uuid.test(id)) &&
      new Set(ids).size === 4,
    "Four exact seeded fixture IDs and runId required.",
  );
  const scenarios = [
    "context",
    "duplicate-apply",
    "different-apply",
    "save-apply",
  ];
  const bundles: AuthoringBundle[] = [];
  for (let i = 0; i < ids.length; i++) {
    const r = await call("get_authoring_bundle", { p_id: ids[i] });
    assert(r.ok, "Owned fixture unavailable.");
    const b = authoringBundleSchema.parse(r.data),
      title = "[Test] AI race " + run + " " + scenarios[i];
    assert(
      b.draft.content.title === title &&
        b.draft.content.checkpoints.length === 1 &&
        b.draft.content.checkpoints[0].photos.length === 0,
      "Fixture identity or content mismatch.",
    );
    fixtures.push({ id: ids[i], title, testFixture: true });
    bundles.push(b);
  }
  const mark = (name: string) => checks.push({ name, passed: true });
  const get = async (id: string) => {
    const r = await call("get_authoring_bundle", { p_id: id });
    assert(r.ok, "Readback failed.");
    return authoringBundleSchema.parse(r.data);
  };
  const source = bundles[0],
    base = {
      p_id: ids[0],
      p_expected_revision: source.draft.revision,
      p_expected_context_revision: source.contextRevision,
      p_content: source.draft.content,
    };
  const rr = await Promise.all(
    ["A", "B"].map((marker) =>
      call("save_authoring_bundle", {
        ...base,
        p_context: { ...source.context, brief: "Fictional source " + marker },
      }),
    ),
  );
  assert(
    rr.filter((r) => r.ok).length === 1 &&
      rr.filter((r) => message(r) === "context_conflict").length === 1,
    "Source race must have one winner.",
  );
  const after = await get(ids[0]),
    win = authoringBundleSchema.parse(rr.find((r) => r.ok)!.data);
  assert(
    after.draft.revision === source.draft.revision &&
      after.contextRevision === source.contextRevision + 1 &&
      canonical(after.draft.content) === canonical(source.draft.content) &&
      canonical(after.context) === canonical(win.context),
    "Context race changed draft or mixed sources.",
  );
  mark("overlapping source saves preserve draft and one context winner");
  for (let i = 1; i < 4; i++) {
    const b = bundles[i],
      pr = await call("get_ai_proposal", { p_id: ids[i] });
    assert(pr.ok, "Proposal read failed.");
    const p = aiProposalSchema.parse(pr.data);
    assert(
      p.model === "hosted-fixture",
      "Only synthetic hosted proposals may be applied by this harness.",
    );
    const operation = crypto.randomUUID(),
      a = applyArgs(b, p, operation, "Fictional applied introduction A"),
      second = applyArgs(
        b,
        p,
        i === 1 ? operation : crypto.randomUUID(),
        i === 1
          ? "Fictional applied introduction A"
          : "Fictional applied introduction B",
      );
    if (i === 1) {
      const pair = await Promise.all([
        call("apply_ai_proposal", a),
        call("apply_ai_proposal", second),
      ]);
      const receipts = pair.map(
        (r) => r.data as { appliedRevision: number; bundle: unknown },
      );
      const current = await get(ids[i]),
        proposal = await call("get_ai_proposal", { p_id: ids[i] });
      assert(
        pair.every((r) => r.ok) &&
          receipts.every((r) => r.appliedRevision === b.draft.revision + 1) &&
          current.draft.revision === b.draft.revision + 1 &&
          proposal.ok &&
          proposal.data === null &&
          canonical(current.context) === canonical(b.context) &&
          canonical(current.draft.content.checkpoints) ===
            canonical(b.draft.content.checkpoints),
        "Duplicate Apply failed atomic receipt checks.",
      );
      mark("duplicate Apply returns one revision and consumes proposal");
      const changed = await call("apply_ai_proposal", {
        ...a,
        p_selection: {
          ...a.p_selection,
          accepted: [
            {
              checkpointId: null,
              field: "introduction",
              value: "Changed replay",
            },
          ],
        },
      });
      assert(
        !changed.ok &&
          message(changed) === "operation_input_changed" &&
          (await get(ids[i])).draft.revision === current.draft.revision,
        "Changed operation replay was accepted.",
      );
      mark("changed duplicate Apply input denied");
    } else {
      const manual = {
        ...b.draft.content,
        introduction: "Fictional manual winner",
      };
      const pair = await Promise.all([
        call("apply_ai_proposal", a),
        i === 2
          ? call("apply_ai_proposal", second)
          : call("save_tour", {
              p_id: ids[i],
              p_expected_revision: b.draft.revision,
              p_content: manual,
            }),
      ]);
      assert(
        pair.filter((r) => r.ok).length === 1 &&
          pair.filter((r) => !r.ok && r.status === 409).length === 1,
        "Concurrent operations must have one winner.",
      );
      const current = await get(ids[i]),
        winner = pair[0].ok
          ? "Fictional applied introduction A"
          : i === 2
            ? "Fictional applied introduction B"
            : manual.introduction;
      assert(
        current.draft.revision === b.draft.revision + 1 &&
          current.draft.content.introduction === winner &&
          canonical(current.draft.content.checkpoints) ===
            canonical(b.draft.content.checkpoints) &&
          canonical(current.context) === canonical(b.context),
        "Mixed or extra revision after operation race.",
      );
      mark(
        i === 2
          ? "different Apply operations have one whole winner"
          : "manual save versus Apply has one whole winner",
      );
    }
  }
  for (const name of ["get_authoring_bundle", "get_ai_proposal"]) {
    const r = await call(name, { p_id: ids[0] }, true);
    assert(!r.ok, "Anonymous private authoring read succeeded.");
  }
  const anonSave = await call(
    "save_authoring_bundle",
    { ...base, p_context: source.context },
    true,
  );
  assert(!anonSave.ok, "Anonymous source save succeeded.");
  mark("anonymous authoring RPCs denied");
  assert(maxActive() >= 2, "Requests did not overlap.");
  mark("two authoring requests in flight concurrently");
}
export async function authoringForeignChecks(call: Call, checks: Check[]) {
  const params = new URL(location.href).searchParams,
    id = params.get("id") ?? "";
  assert(uuid.test(id), "Exact foreign fixture ID required.");
  const calls: [string, Record<string, unknown>, string][] = [
    ["get_authoring_bundle", { p_id: id }, "foreign authoring bundle denied"],
    ["get_ai_proposal", { p_id: id }, "foreign AI proposal denied"],
    [
      "save_authoring_bundle",
      {
        p_id: id,
        p_expected_revision: 1,
        p_expected_context_revision: 0,
        p_content: {},
        p_context: {},
      },
      "foreign authoring save denied",
    ],
    [
      "apply_ai_proposal",
      {
        p_id: id,
        p_proposal_id: crypto.randomUUID(),
        p_expected_proposal_version: 1,
        p_expected_revision: 1,
        p_expected_context_revision: 0,
        p_operation_id: crypto.randomUUID(),
        p_selection: {},
      },
      "foreign AI Apply denied",
    ],
    [
      "dismiss_ai_proposal",
      { p_id: id, p_proposal_id: crypto.randomUUID(), p_expected_version: 1 },
      "foreign AI dismissal denied",
    ],
  ];
  for (const [name, args, label] of calls) {
    const r = await call(name, args);
    assert(
      !r.ok && message(r) === "not_found",
      "Foreign authoring operation was not denied before content validation.",
    );
    checks.push({ name: label, passed: true });
  }
}
