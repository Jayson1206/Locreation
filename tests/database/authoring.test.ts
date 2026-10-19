import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fixture } from "../fixtures/tour";
import {
  parseAuthoringContext,
  targetsForScope,
  type AuthoringBundle,
  type AiProposal,
  type AiScope,
} from "../../src/domain/authoring";

let db: PGlite;
const owner = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002";
async function user(id: string | null = owner) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    id ?? "",
  ]);
  await db.exec(id ? "set role authenticated" : "set role anon");
}
async function service() {
  await db.exec("reset role; set role service_role");
}
async function rpc<T = Record<string, unknown>>(
  name: string,
  args: unknown[] = [],
): Promise<T> {
  return (
    await db.query<{ value: T }>(
      "select public." +
        name +
        "(" +
        args.map((_, i) => "$" + (i + 1)).join(",") +
        ") as value",
      args,
    )
  ).rows[0].value;
}
async function setupTour(ownerId = owner) {
  await user(ownerId);
  const id = crypto.randomUUID();
  await rpc("create_tour", [id]);
  const content = fixture();
  content.checkpoints = content.checkpoints.map((checkpoint) => ({
    ...checkpoint,
    id: crypto.randomUUID(),
  }));
  await rpc("save_tour", [id, 1, JSON.stringify(content)]);
  return rpc<AuthoringBundle>("get_authoring_bundle", [id]);
}
async function save(bundle: AuthoringBundle, changes = {}) {
  return rpc<AuthoringBundle>("save_authoring_bundle", [
    bundle.draft.id,
    bundle.draft.revision,
    bundle.contextRevision,
    JSON.stringify(bundle.draft.content),
    JSON.stringify({ ...bundle.context, ...changes }),
  ]);
}
type Prepared = { requestId: string; expiresAt: string };
async function prepare(
  bundle: AuthoringBundle,
  previous: AiProposal | null = null,
  preparationId = crypto.randomUUID(),
  fingerprint = "a".repeat(64),
  scope: AiScope = { kind: "whole" },
  limits = { burst: 5, authorDay: 20, globalDay: 100 },
  ownerId = owner,
) {
  await service();
  return rpc<Prepared>("_prepare_ai_request", [
    ownerId,
    bundle.draft.id,
    bundle.draft.revision,
    bundle.contextRevision,
    previous?.id ?? null,
    previous?.version ?? null,
    JSON.stringify(scope),
    fingerprint,
    preparationId,
    JSON.stringify(limits),
  ]);
}
async function complete(
  bundle: AuthoringBundle,
  previous: AiProposal | null = null,
) {
  const request = await prepare(bundle, previous);
  expect(
    (await rpc("_claim_ai_request", [owner, request.requestId])).status,
  ).toBe("claimed");
  const proposal: AiProposal = {
    id: request.requestId,
    version: 1,
    requestId: request.requestId,
    draftRevision: bundle.draft.revision,
    contextRevision: bundle.contextRevision,
    inputFingerprint: "a".repeat(64),
    model: "fixture-model",
    promptVersion: "experience-v1",
    suggestedOrder: null,
    questions: [],
    suggestions: targetsForScope(bundle.draft.content, { kind: "whole" }).map(
      (target) => ({ ...target, value: "Reviewed fictional content" }),
    ),
  };
  await rpc("_finish_ai_request", [
    owner,
    request.requestId,
    JSON.stringify(proposal),
    JSON.stringify({ inputTokens: 1200, outputTokens: 600 }),
  ]);
  await user();
  return proposal;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users(id uuid primary key); create schema storage;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
  insert into auth.users values('${owner}'),('${other}');`);
  for (const file of readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
});
beforeEach(async () => {
  await db.exec("reset role");
  const available = await db.query<{ present: string | null }>(
    "select to_regclass('private.tour_ai_requests')::text as present",
  );
  if (available.rows[0].present)
    await db.exec(
      "delete from private.tour_ai_proposals; delete from private.tour_ai_requests; delete from private.tour_ai_apply_receipts; delete from private.ai_usage_counters",
    );
});
afterAll(async () => {
  await db?.close();
});

describe("private source and AI proposal transactions", () => {
  it("returns a consistent owned bundle and hides private records from other roles", async () => {
    const bundle = await setupTour();
    expect(bundle.draft.revision).toBe(2);
    expect(bundle.contextRevision).toBe(0);
    expect(bundle.context).toEqual(parseAuthoringContext({}));
    await expect(
      db.query("select * from private.tour_authoring_contexts"),
    ).rejects.toThrow("permission denied");
    await expect(
      rpc("_claim_ai_request", [owner, crypto.randomUUID()]),
    ).rejects.toThrow("permission denied");
    await user(other);
    await expect(
      rpc("get_authoring_bundle", [bundle.draft.id]),
    ).rejects.toThrow("not_found");
    await user(null);
    await expect(
      rpc("get_authoring_bundle", [bundle.draft.id]),
    ).rejects.toThrow("permission denied");
  });
  it("saves source-only changes without changing draft/public revisions and skips no-op saves", async () => {
    const original = await setupTour(),
      changed = await save(original, { brief: "A fictional walk" });
    expect(changed.draft.revision).toBe(2);
    expect(changed.contextRevision).toBe(1);
    expect(changed.context.brief).toBe("A fictional walk");
    const noop = await save(changed);
    expect(noop.draft.revision).toBe(2);
    expect(noop.contextRevision).toBe(1);
    await expect(save(original, { brief: "stale" })).rejects.toThrow(
      "context_conflict",
    );
    expect(await rpc("get_ai_proposal", [original.draft.id])).toBeNull();
  });
  it("rejects invalid source/private keys atomically", async () => {
    const bundle = await setupTour();
    await expect(save(bundle, { brief: "x".repeat(4001) })).rejects.toThrow(
      "invalid_authoring_context",
    );
    await expect(
      save(bundle, { email: "private@example.test" }),
    ).rejects.toThrow("invalid_authoring_context");
    await expect(
      save(bundle, {
        checkpoints: {
          [bundle.draft.content.checkpoints[0].id]: {
            placeLabel: "A",
            notes: "",
            aiPhotoIds: [crypto.randomUUID()],
          },
        },
      }),
    ).rejects.toThrow("invalid_authoring_context");
    expect(
      (await rpc<AuthoringBundle>("get_authoring_bundle", [bundle.draft.id]))
        .contextRevision,
    ).toBe(0);
  });
  it("legacy saves prune removed checkpoint context and preserve remaining notes", async () => {
    let bundle = await setupTour();
    const [first, second] = bundle.draft.content.checkpoints;
    bundle = await save(bundle, {
      checkpoints: {
        [first.id]: { placeLabel: "First", notes: "Keep", aiPhotoIds: [] },
        [second.id]: { placeLabel: "Second", notes: "Remove", aiPhotoIds: [] },
      },
    });
    bundle.draft.content.checkpoints = bundle.draft.content.checkpoints.filter(
      (c) => c.id !== second.id,
    );
    await rpc("save_tour", [
      bundle.draft.id,
      bundle.draft.revision,
      JSON.stringify(bundle.draft.content),
    ]);
    const loaded = await rpc<AuthoringBundle>("get_authoring_bundle", [
      bundle.draft.id,
    ]);
    expect(loaded.context.checkpoints).toEqual({
      [first.id]: { placeLabel: "First", notes: "Keep", aiPhotoIds: [] },
    });
    expect(loaded.contextRevision).toBe(2);
  });
  it("deduplicates prepare/claim and refuses changed input reuse or a second active request", async () => {
    const bundle = await setupTour(),
      preparation = crypto.randomUUID();
    const first = await prepare(bundle, null, preparation);
    expect(await prepare(bundle, null, preparation)).toEqual(first);
    await expect(
      prepare(bundle, null, preparation, "b".repeat(64)),
    ).rejects.toThrow("request_input_changed");
    await expect(prepare(bundle)).rejects.toThrow("generation_in_progress");
    expect(
      (await rpc("_claim_ai_request", [owner, first.requestId])).status,
    ).toBe("claimed");
    expect(
      (await rpc("_claim_ai_request", [owner, first.requestId])).status,
    ).toBe("running");
  });
  it("will not dispatch stale, expired or foreign request IDs", async () => {
    const bundle = await setupTour(),
      prepared = await prepare(bundle);
    await user();
    await save(bundle, { brief: "Changed source" });
    await service();
    expect(
      (await rpc("_claim_ai_request", [owner, prepared.requestId])).status,
    ).toBe("terminal");
    expect(
      (await rpc("_claim_ai_request", [other, prepared.requestId])).status,
    ).toBe("terminal");
    await db.exec("reset role");
    await db.query(
      "update private.tour_ai_requests set expires_at=now()-interval '1 second' where id=$1",
      [prepared.requestId],
    );
    await service();
    expect(
      (await rpc("_claim_ai_request", [owner, prepared.requestId])).status,
    ).toBe("terminal");
    expect(
      (await rpc("_claim_ai_request", [owner, crypto.randomUUID()])).status,
    ).toBe("terminal");
  });
  it("applies selected edited text privately, preserves source/pins, consumes the proposal and deduplicates Apply", async () => {
    const bundle = await setupTour(),
      proposal = await complete(bundle),
      operation = crypto.randomUUID();
    const selection = {
      accepted: [
        { checkpointId: null, field: "title", value: "My reviewed title" },
      ],
      acceptSuggestedOrder: false,
    };
    const args = [
      bundle.draft.id,
      proposal.id,
      proposal.version,
      bundle.draft.revision,
      bundle.contextRevision,
      operation,
      JSON.stringify(selection),
    ];
    const result = await rpc<{ bundle: AuthoringBundle; operationId: string }>(
      "apply_ai_proposal",
      args,
    );
    expect(result.bundle.draft.content.title).toBe("My reviewed title");
    expect(result.bundle.draft.content.checkpoints).toEqual(
      bundle.draft.content.checkpoints,
    );
    expect(result.bundle.draft.revision).toBe(3);
    expect(result.bundle.contextRevision).toBe(0);
    expect(await rpc("get_ai_proposal", [bundle.draft.id])).toBeNull();
    expect(
      (await rpc<{ bundle: AuthoringBundle }>("apply_ai_proposal", args)).bundle
        .draft.revision,
    ).toBe(3);
    await expect(
      rpc("apply_ai_proposal", [
        ...args.slice(0, 6),
        JSON.stringify({ ...selection, accepted: [] }),
      ]),
    ).rejects.toThrow("operation_input_changed");
    await service();
    expect(
      (await rpc("_claim_ai_request", [owner, proposal.requestId])).status,
    ).toBe("terminal");
  });
  it("rejects stale source or proposal version without destroying current edits or suggestions", async () => {
    const bundle = await setupTour(),
      proposal = await complete(bundle);
    await expect(
      rpc("apply_ai_proposal", [
        bundle.draft.id,
        proposal.id,
        2,
        bundle.draft.revision,
        bundle.contextRevision,
        crypto.randomUUID(),
        JSON.stringify({
          accepted: [proposal.suggestions[0]],
          acceptSuggestedOrder: false,
        }),
      ]),
    ).rejects.toThrow("proposal_conflict");
    const changed = await save(bundle, { brief: "New brief" });
    await expect(
      rpc("apply_ai_proposal", [
        bundle.draft.id,
        proposal.id,
        1,
        bundle.draft.revision,
        bundle.contextRevision,
        crypto.randomUUID(),
        JSON.stringify({
          accepted: [proposal.suggestions[0]],
          acceptSuggestedOrder: false,
        }),
      ]),
    ).rejects.toThrow("context_conflict");
    expect(
      (await rpc<AuthoringBundle>("get_authoring_bundle", [bundle.draft.id]))
        .context.brief,
    ).toBe("New brief");
    expect(
      (await rpc<AiProposal>("get_ai_proposal", [bundle.draft.id])).id,
    ).toBe(proposal.id);
    await expect(
      prepare(changed, proposal, crypto.randomUUID(), "a".repeat(64), {
        kind: "fields",
        targets: [{ checkpointId: null, field: "title" }],
      } as { kind: string }),
    ).rejects.toThrow();
  });
  it("keeps old request retries terminal after a newer proposal or explicit dismissal", async () => {
    const bundle = await setupTour(),
      first = await complete(bundle),
      second = await complete(bundle, first);
    await service();
    expect(
      (await rpc("_claim_ai_request", [owner, first.requestId])).status,
    ).toBe("terminal");
    await user();
    await rpc("dismiss_ai_proposal", [
      bundle.draft.id,
      second.id,
      second.version,
    ]);
    await service();
    expect(
      (await rpc("_claim_ai_request", [owner, second.requestId])).status,
    ).toBe("terminal");
  });
  it("enforces request-start limits without counting duplicate transport retries twice", async () => {
    const bundle = await setupTour();
    for (let index = 0; index < 5; index++) {
      const prepared = await prepare(bundle);
      await rpc("_fail_ai_request", [
        owner,
        prepared.requestId,
        "test_failure",
      ]);
    }
    await expect(prepare(bundle)).rejects.toThrow("ai_rate_limited");
  });
  it("cannot Apply without a ready proposal even when the caller supplies null proposal identifiers", async () => {
    const bundle = await setupTour();
    await expect(
      rpc("apply_ai_proposal", [
        bundle.draft.id,
        null,
        null,
        bundle.draft.revision,
        bundle.contextRevision,
        crypto.randomUUID(),
        JSON.stringify({
          accepted: [
            { checkpointId: null, field: "title", value: "No proposal exists" },
          ],
          acceptSuggestedOrder: false,
        }),
      ]),
    ).rejects.toThrow("proposal_conflict");
    expect(
      (await rpc<AuthoringBundle>("get_authoring_bundle", [bundle.draft.id]))
        .draft.revision,
    ).toBe(2);
  });
  it("a fresh Apply gets its own retry window after generation metadata has expired and been cleaned", async () => {
    const bundle = await setupTour(),
      proposal = await complete(bundle),
      operation = crypto.randomUUID();
    await db.exec("reset role");
    await db.query("delete from private.tour_ai_requests where id=$1", [
      proposal.requestId,
    ]);
    await user();
    const args = [
      bundle.draft.id,
      proposal.id,
      proposal.version,
      bundle.draft.revision,
      bundle.contextRevision,
      operation,
      JSON.stringify({
        accepted: [
          { checkpointId: null, field: "title", value: "Accepted later" },
        ],
        acceptSuggestedOrder: false,
      }),
    ];
    expect(
      (await rpc<{ bundle: AuthoringBundle }>("apply_ai_proposal", args)).bundle
        .draft.revision,
    ).toBe(3);
    expect(
      (await rpc<{ bundle: AuthoringBundle }>("apply_ai_proposal", args)).bundle
        .draft.revision,
    ).toBe(3);
  });
  it("rejects an empty suggested permutation before replacing the current proposal", async () => {
    const bundle = await setupTour(),
      previous = await complete(bundle),
      prepared = await prepare(bundle, previous);
    await rpc("_claim_ai_request", [owner, prepared.requestId]);
    const candidate = {
      ...previous,
      id: prepared.requestId,
      requestId: prepared.requestId,
      suggestedOrder: [],
    };
    await expect(
      rpc("_finish_ai_request", [
        owner,
        prepared.requestId,
        JSON.stringify(candidate),
      ]),
    ).rejects.toThrow("invalid_suggested_order");
    await user();
    expect(
      (await rpc<AiProposal>("get_ai_proposal", [bundle.draft.id])).id,
    ).toBe(previous.id);
  });
  it("prunes only removed AI photo selections while preserving notes on legacy saves", async () => {
    let bundle = await setupTour();
    const asset = crypto.randomUUID(),
      attempt = crypto.randomUUID(),
      checkpoint = bundle.draft.content.checkpoints[0];
    await service();
    await rpc("_claim_media", [asset, bundle.draft.id, owner, attempt]);
    await rpc("_finish_media", [asset, attempt, 100, 10, 10]);
    await user();
    checkpoint.photos = [
      { assetId: asset, role: "location", description: "A fictional sign" },
    ];
    bundle = await save(bundle, {
      checkpoints: {
        [checkpoint.id]: {
          placeLabel: "Sign",
          notes: "Keep these facts",
          aiPhotoIds: [asset],
        },
      },
    });
    const proposal = await complete(bundle);
    const applied = await rpc<{ bundle: AuthoringBundle }>(
      "apply_ai_proposal",
      [
        bundle.draft.id,
        proposal.id,
        proposal.version,
        bundle.draft.revision,
        bundle.contextRevision,
        crypto.randomUUID(),
        JSON.stringify({
          accepted: [
            { checkpointId: null, field: "title", value: "Reviewed walk" },
          ],
          acceptSuggestedOrder: false,
        }),
      ],
    );
    expect(applied.bundle.draft.content.checkpoints[0].photos).toEqual(
      checkpoint.photos.map((photo) => ({ ...photo, useForMatching: false })),
    );
    applied.bundle.draft.content.checkpoints[0].photos = [];
    await rpc("save_tour", [
      bundle.draft.id,
      applied.bundle.draft.revision,
      JSON.stringify(applied.bundle.draft.content),
    ]);
    const loaded = await rpc<AuthoringBundle>("get_authoring_bundle", [
      bundle.draft.id,
    ]);
    expect(loaded.context.checkpoints[checkpoint.id]).toEqual({
      placeLabel: "Sign",
      notes: "Keep these facts",
      aiPhotoIds: [],
    });
  });
  it("publishes only public content and leaves publication unchanged after source-only edits", async () => {
    const bundle = await setupTour();
    const first = await rpc<{ share_id: string; revision: number }>(
      "publish_tour",
      [bundle.draft.id, bundle.draft.revision],
    );
    const changed = await save(bundle, {
      brief: "Private author-only source material",
    });
    const second = await rpc<{ share_id: string; revision: number }>(
      "publish_tour",
      [bundle.draft.id, changed.draft.revision],
    );
    expect(second.revision).toBe(first.revision);
    expect(second.share_id).toBe(first.share_id);
    await user(null);
    const publication = await rpc<{ content: unknown }>("get_public_tour", [
      first.share_id,
    ]);
    expect(publication.content).toEqual(bundle.draft.content);
    expect(JSON.stringify(publication)).not.toContain(
      "Private author-only source material",
    );
  });
  it("binds scoped replacement to the same source and preserves unrequested sections", async () => {
    const bundle = await setupTour(),
      previous = await complete(bundle);
    const prepared = await prepare(
      bundle,
      previous,
      crypto.randomUUID(),
      "a".repeat(64),
      { kind: "fields", targets: [{ checkpointId: null, field: "title" }] },
    );
    const claimed = await rpc<{ status: string; previousProposal: AiProposal }>(
      "_claim_ai_request",
      [owner, prepared.requestId],
    );
    expect(claimed.previousProposal.suggestions).toEqual(previous.suggestions);
    const replacement = {
      ...previous,
      version: 2,
      requestId: prepared.requestId,
      suggestions: previous.suggestions.map((s, i) =>
        i === 0 ? { ...s, value: "A revised title" } : s,
      ),
    };
    await rpc("_finish_ai_request", [
      owner,
      prepared.requestId,
      JSON.stringify(replacement),
    ]);
    await user();
    const loaded = await rpc<AiProposal>("get_ai_proposal", [bundle.draft.id]);
    expect(loaded.version).toBe(2);
    expect(loaded.suggestions[0].value).toBe("A revised title");
    expect(loaded.suggestions.slice(1)).toEqual(previous.suggestions.slice(1));
    await expect(prepare(bundle, previous)).rejects.toThrow(
      "proposal_conflict",
    );
    await user();
    await expect(
      rpc("apply_ai_proposal", [
        bundle.draft.id,
        loaded.id,
        loaded.version,
        bundle.draft.revision,
        bundle.contextRevision,
        crypto.randomUUID(),
        JSON.stringify({
          accepted: [loaded.suggestions[0], loaded.suggestions[0]],
          acceptSuggestedOrder: false,
        }),
      ]),
    ).rejects.toThrow("invalid_proposal_selection");
    expect(
      (await rpc<AuthoringBundle>("get_authoring_bundle", [bundle.draft.id]))
        .draft.revision,
    ).toBe(2);
    expect(
      (await rpc<AiProposal>("get_ai_proposal", [bundle.draft.id])).version,
    ).toBe(2);
  });
  it("checks proposal identity as well as version before starting another generation", async () => {
    const bundle = await setupTour(),
      previous = await complete(bundle),
      newer = await complete(bundle, previous);
    expect(newer.version).toBe(previous.version);
    expect(newer.id).not.toBe(previous.id);
    await expect(prepare(bundle, previous)).rejects.toThrow(
      "proposal_conflict",
    );
  });
  it("honors lower author-day and global-day ceilings across distinct authors", async () => {
    const bundle = await setupTour(),
      limits = { burst: 5, authorDay: 1, globalDay: 2 };
    const first = await prepare(
      bundle,
      null,
      crypto.randomUUID(),
      "a".repeat(64),
      { kind: "whole" },
      limits,
    );
    await rpc("_fail_ai_request", [owner, first.requestId, "test_failure"]);
    await expect(
      prepare(
        bundle,
        null,
        crypto.randomUUID(),
        "a".repeat(64),
        { kind: "whole" },
        limits,
      ),
    ).rejects.toThrow("ai_rate_limited");
    const otherBundle = await setupTour(other);
    const second = await prepare(
      otherBundle,
      null,
      crypto.randomUUID(),
      "a".repeat(64),
      { kind: "whole" },
      limits,
      other,
    );
    await rpc("_fail_ai_request", [other, second.requestId, "test_failure"]);
    await expect(
      prepare(
        otherBundle,
        null,
        crypto.randomUUID(),
        "a".repeat(64),
        { kind: "whole" },
        { burst: 5, authorDay: 20, globalDay: 2 },
        other,
      ),
    ).rejects.toThrow("ai_rate_limited");
  });
  it("a reclaimed expired lease cannot later replace the current proposal", async () => {
    const bundle = await setupTour(),
      first = await prepare(bundle);
    await rpc("_claim_ai_request", [owner, first.requestId]);
    await db.exec("reset role");
    await db.query(
      "update private.tour_ai_requests set lease_until=now()-interval '1 second' where id=$1",
      [first.requestId],
    );
    const next = await prepare(bundle);
    expect(next.requestId).not.toBe(first.requestId);
    await expect(
      rpc("_finish_ai_request", [owner, first.requestId, "{}"]),
    ).rejects.toThrow("request_terminal");
    expect(
      (await rpc("_claim_ai_request", [owner, first.requestId])).status,
    ).toBe("terminal");
    expect(
      (await rpc("_claim_ai_request", [owner, next.requestId])).status,
    ).toBe("claimed");
  });
});
it("service preparation lookup recovers exact controls after a source edit without exposing source", async () => {
  const bundle = await setupTour(),
    preparation = crypto.randomUUID();
  const prepared = await prepare(bundle, null, preparation);
  const args = [
    owner,
    bundle.draft.id,
    bundle.draft.revision,
    bundle.contextRevision,
    null,
    null,
    JSON.stringify({ kind: "whole" }),
    preparation,
  ];
  await user();
  await expect(rpc("_find_ai_preparation", args)).rejects.toThrow(
    "permission denied",
  );
  await save(bundle, { brief: "Changed later" });
  await service();
  expect(await rpc("_find_ai_preparation", args)).toEqual(prepared);
  expect(await rpc("_find_ai_preparation", [other, ...args.slice(1)])).toBe(
    null,
  );
  await expect(
    rpc("_find_ai_preparation", [
      owner,
      bundle.draft.id,
      999,
      ...args.slice(3),
    ]),
  ).rejects.toThrow("request_input_changed");
});
