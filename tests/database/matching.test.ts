import { beforeAll, beforeEach, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fixture } from "../fixtures/tour";
import { proposalFixture } from "../fixtures/authoring";
import type { AuthoringBundle } from "../../src/domain/authoring";
import type { TourContent } from "../../src/domain/tour";
let db: PGlite;
const owner = "10000000-0000-4000-8000-000000000001";
async function user() {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner,
  ]);
  await db.exec("set role authenticated");
}
async function service() {
  await db.exec("reset role;set role service_role");
}
async function rpc<T>(name: string, args: unknown[] = []): Promise<T> {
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
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key);create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
    insert into auth.users values('${owner}');`);
  for (const file of readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
});
beforeEach(async () => {
  await db.exec(
    "reset role;delete from private.tour_ai_proposals;delete from private.tour_ai_requests;delete from private.ai_usage_counters;",
  );
});
afterAll(async () => {
  await db?.close();
});
async function setup() {
  await user();
  const id = crypto.randomUUID();
  await rpc("create_tour", [id]);
  const content: TourContent = fixture();
  content.checkpoints = content.checkpoints.map((item) => ({
    ...item,
    id: crypto.randomUUID(),
  }));
  const asset = crypto.randomUUID(),
    attempt = crypto.randomUUID();
  await service();
  await rpc("_claim_media", [asset, id, owner, attempt]);
  await rpc("_finish_media", [asset, attempt, 100, 40, 20]);
  await user();
  content.checkpoints[0].photos = [
    {
      assetId: asset,
      role: "location",
      description: "Fictional reference",
      useForMatching: true,
    },
  ];
  const saved = await rpc<{ revision: number; content: TourContent }>(
    "save_tour",
    [id, 1, JSON.stringify(content)],
  );
  return { id, asset, content: saved.content, revision: saved.revision };
}
it("legacy omission preserves only the same checkpoint and asset while explicit false clears it", async () => {
  const s = await setup(),
    old = structuredClone(s.content);
  delete old.checkpoints[0].photos[0].useForMatching;
  const preserved = await rpc<{ revision: number; content: TourContent }>(
    "save_tour",
    [s.id, s.revision, JSON.stringify(old)],
  );
  expect(preserved.content.checkpoints[0].photos[0].useForMatching).toBe(true);
  expect(preserved.revision).toBe(s.revision);
  old.checkpoints[0].photos[0].useForMatching = false;
  const cleared = await rpc<{ content: TourContent }>("save_tour", [
    s.id,
    s.revision,
    JSON.stringify(old),
  ]);
  expect(cleared.content.checkpoints[0].photos[0].useForMatching).toBe(false);
});
it("moving an omitted reference or changing it to an illustration clears the flag", async () => {
  const s = await setup(),
    old = structuredClone(s.content);
  delete old.checkpoints[0].photos[0].useForMatching;
  old.checkpoints[1].photos = [old.checkpoints[0].photos[0]];
  old.checkpoints[0].photos = [];
  const moved = await rpc<{ revision: number; content: TourContent }>(
    "save_tour",
    [s.id, s.revision, JSON.stringify(old)],
  );
  expect(moved.content.checkpoints[1].photos[0].useForMatching).toBe(false);
  moved.content.checkpoints[1].photos[0].useForMatching = true;
  const flagged = await rpc<{ revision: number; content: TourContent }>(
    "save_tour",
    [s.id, moved.revision, JSON.stringify(moved.content)],
  );
  const photo = flagged.content.checkpoints[1].photos[0];
  delete photo.useForMatching;
  photo.role = "illustration";
  const illustration = await rpc<{ content: TourContent }>("save_tour", [
    s.id,
    flagged.revision,
    JSON.stringify(flagged.content),
  ]);
  expect(illustration.content.checkpoints[1].photos[0].useForMatching).toBe(
    false,
  );
});
it("explicit true plus illustration, non-booleans and unknown photo keys are rejected", async () => {
  const s = await setup();
  for (const patch of [
    { role: "illustration" },
    { useForMatching: "yes" },
    { unexpected: true },
  ]) {
    const content = structuredClone(s.content);
    Object.assign(content.checkpoints[0].photos[0], patch);
    await expect(
      rpc("save_tour", [s.id, s.revision, JSON.stringify(content)]),
    ).rejects.toThrow("invalid_content");
  }
});
it("bundle saves preserve legacy references and publication keeps its own saved flags", async () => {
  const s = await setup();
  const published = await rpc<{ share_id: string; content: TourContent }>(
    "publish_tour",
    [s.id, s.revision],
  );
  const bundle = await rpc<AuthoringBundle>("get_authoring_bundle", [s.id]);
  const old = structuredClone(bundle.draft.content);
  delete old.checkpoints[0].photos[0].useForMatching;
  const saved = await rpc<AuthoringBundle>("save_authoring_bundle", [
    s.id,
    bundle.draft.revision,
    bundle.contextRevision,
    JSON.stringify(old),
    JSON.stringify({ ...bundle.context, brief: "Private source notes" }),
  ]);
  expect(saved.draft.content.checkpoints[0].photos[0].useForMatching).toBe(
    true,
  );
  saved.draft.content.checkpoints[0].photos[0].useForMatching = false;
  await rpc("save_tour", [
    s.id,
    saved.draft.revision,
    JSON.stringify(saved.draft.content),
  ]);
  const publicTour = await rpc<{ content: TourContent }>("get_public_tour", [
    published.share_id,
  ]);
  expect(publicTour.content.checkpoints[0].photos[0].useForMatching).toBe(true);
  expect(JSON.stringify(publicTour)).not.toContain("Private source notes");
});
it("AI text Apply preserves opted-in matching flags and photo identities", async () => {
  const s = await setup(),
    bundle = await rpc<AuthoringBundle>("get_authoring_bundle", [s.id]);
  await service();
  const prepared = await rpc<{ requestId: string }>("_prepare_ai_request", [
    owner,
    s.id,
    bundle.draft.revision,
    bundle.contextRevision,
    null,
    null,
    JSON.stringify({ kind: "whole" }),
    "a".repeat(64),
    crypto.randomUUID(),
  ]);
  await rpc("_claim_ai_request", [owner, prepared.requestId]);
  const proposal = {
    ...proposalFixture(bundle),
    id: prepared.requestId,
    requestId: prepared.requestId,
    draftRevision: bundle.draft.revision,
    contextRevision: bundle.contextRevision,
  };
  await rpc("_finish_ai_request", [
    owner,
    prepared.requestId,
    JSON.stringify(proposal),
  ]);
  await user();
  const applied = await rpc<{ bundle: AuthoringBundle }>("apply_ai_proposal", [
    s.id,
    proposal.id,
    1,
    bundle.draft.revision,
    bundle.contextRevision,
    crypto.randomUUID(),
    JSON.stringify({
      accepted: [proposal.suggestions[0]],
      acceptSuggestedOrder: false,
    }),
  ]);
  expect(applied.bundle.draft.content.checkpoints[0].photos).toEqual(
    bundle.draft.content.checkpoints[0].photos,
  );
});
