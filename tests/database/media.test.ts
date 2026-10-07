import { PGlite } from "@electric-sql/pglite";
import { readFileSync, existsSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";
import { fixture } from "../fixtures/tour";
import type { PhotoRef } from "../../src/domain/tour";
let db: PGlite;
const owner = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002";
async function user(id: string | null) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    id ?? "",
  ]);
  await db.exec(id ? "set role authenticated" : "set role anon");
}
async function rpc(name: string, args: unknown[]) {
  const r = await db.query<{
    value: {
      status: string;
      revision: number;
      share_id: string;
      length: number;
    };
  }>(
    "select public." +
      name +
      "(" +
      args.map((_, i) => "$" + (i + 1)).join(",") +
      ") as value",
    args,
  );
  return r.rows[0].value;
}
async function service() {
  await db.exec("reset role; set role service_role");
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
 insert into auth.users values('${owner}'),('${other}');`);
  for (const f of [
    "202610060001_core.sql",
    "202610060002_publication.sql",
    "202610060003_draft_read_lock.sql",
    "202610060004_media.sql",
    "202610070005_logical_conflict_status.sql",
  ]) {
    const path = "supabase/migrations/" + f;
    if (existsSync(path)) await db.exec(readFileSync(path, "utf8"));
  }
});
afterAll(async () => {
  await db?.close();
});
it("an upload has one exclusive claim, retries return ready, and other owners cannot claim it", async () => {
  const tour = crypto.randomUUID(),
    id = crypto.randomUUID(),
    attempt = crypto.randomUUID();
  await user(owner);
  await rpc("create_tour", [tour]);
  await expect(rpc("_claim_media", [id, tour, owner, attempt])).rejects.toThrow(
    "permission denied",
  );
  await service();
  const first = await rpc("_claim_media", [id, tour, owner, attempt]);
  expect(first.status).toBe("pending");
  const duplicate = await rpc("_claim_media", [
    id,
    tour,
    owner,
    crypto.randomUUID(),
  ]);
  expect(duplicate.status).toBe("in_progress");
  await expect(
    rpc("_claim_media", [id, tour, other, crypto.randomUUID()]),
  ).rejects.toThrow("forbidden");
  await expect(
    rpc("_finish_media", [id, crypto.randomUUID(), 100, 40, 20]),
  ).rejects.toThrow("claim_lost");
  await rpc("_finish_media", [id, attempt, 100, 40, 20]);
  expect(
    (await rpc("_claim_media", [id, tour, owner, crypto.randomUUID()])).status,
  ).toBe("ready");
  await user(owner);
  await expect(
    db.query("update public.media_assets set status=$1 where id=$2", [
      "failed",
      id,
    ]),
  ).rejects.toThrow("permission denied");
});
it("only ready media for the same tour can be saved, with strict role and caption rules", async () => {
  const tour = crypto.randomUUID(),
    otherTour = crypto.randomUUID(),
    asset = crypto.randomUUID(),
    attempt = crypto.randomUUID();
  await user(owner);
  await rpc("create_tour", [tour]);
  await rpc("create_tour", [otherTour]);
  const content = fixture();
  content.checkpoints = content.checkpoints.map((c) => ({
    ...c,
    id: crypto.randomUUID(),
  }));
  content.checkpoints[0].photos = [
    { assetId: asset, role: "location", description: "Fictional checkpoint" },
  ];
  await service();
  await rpc("_claim_media", [asset, tour, owner, attempt]);
  await user(owner);
  await expect(
    rpc("save_tour", [tour, 1, JSON.stringify(content)]),
  ).rejects.toThrow("media_not_ready");
  await service();
  await rpc("_finish_media", [asset, attempt, 100, 40, 20]);
  await user(owner);
  await expect(
    rpc("save_tour", [otherTour, 1, JSON.stringify(content)]),
  ).rejects.toThrow("media_not_ready");
  for (const photo of [
    { assetId: asset, role: "invalid", description: "" },
    { assetId: asset, role: "location", description: "x".repeat(501) },
    { assetId: asset, role: "location", description: "", objectKey: "private" },
  ]) {
    const invalid = structuredClone(content);
    invalid.checkpoints[0].photos = [photo as unknown as PhotoRef];
    await expect(
      rpc("save_tour", [tour, 1, JSON.stringify(invalid)]),
    ).rejects.toThrow("invalid_content");
  }
  const duplicate = structuredClone(content);
  duplicate.checkpoints[0].photos.push(duplicate.checkpoints[0].photos[0]);
  await expect(
    rpc("save_tour", [tour, 1, JSON.stringify(duplicate)]),
  ).rejects.toThrow("duplicate_photo");
  expect(
    (await rpc("save_tour", [tour, 1, JSON.stringify(content)])).revision,
  ).toBe(2);
});
it("public signing authorizes the exact live snapshot, not draft-only or foreign assets", async () => {
  const tour = crypto.randomUUID(),
    visible = crypto.randomUUID(),
    draftOnly = crypto.randomUUID();
  await user(owner);
  await rpc("create_tour", [tour]);
  for (const id of [visible, draftOnly]) {
    await service();
    const attempt = crypto.randomUUID();
    await rpc("_claim_media", [id, tour, owner, attempt]);
    await rpc("_finish_media", [id, attempt, 100, 40, 20]);
  }
  const content = fixture();
  content.checkpoints = content.checkpoints.map((c) => ({
    ...c,
    id: crypto.randomUUID(),
  }));
  content.checkpoints[0].photos = [
    { assetId: visible, role: "location", description: "" },
  ];
  await user(owner);
  await rpc("save_tour", [tour, 1, JSON.stringify(content)]);
  const publication = await rpc("publish_tour", [tour, 2]);
  await service();
  const request = {
    mode: "public",
    shareId: publication.share_id,
    revision: publication.revision,
    assetIds: [visible],
  };
  expect(
    (await rpc("_authorize_media", [JSON.stringify(request), null])).length,
  ).toBe(1);
  await expect(
    rpc("_authorize_media", [
      JSON.stringify({ ...request, assetIds: [draftOnly] }),
      null,
    ]),
  ).rejects.toThrow("forbidden");
  await expect(
    rpc("_authorize_media", [
      JSON.stringify({ ...request, revision: 999 }),
      null,
    ]),
  ).rejects.toThrow("publication_changed");
  await expect(
    rpc("_authorize_media", [
      JSON.stringify({ mode: "author", tourId: tour, assetIds: [visible] }),
      other,
    ]),
  ).rejects.toThrow("forbidden");
  await user(owner);
  content.checkpoints[0].photos = [];
  await rpc("save_tour", [tour, 2, JSON.stringify(content)]);
  await service();
  expect(
    (await rpc("_authorize_media", [JSON.stringify(request), null])).length,
  ).toBe(1);
  await user(owner);
  await rpc("unpublish_tour", [tour]);
  await service();
  await expect(
    rpc("_authorize_media", [JSON.stringify(request), null]),
  ).rejects.toThrow("publication_changed");
});
it("logical conflicts have a non-retrying HTTP conflict code and preserve the draft", async () => {
  const tour = crypto.randomUUID();
  const content = fixture();
  content.checkpoints.forEach((c) => (c.id = crypto.randomUUID()));
  await user(owner);
  await rpc("create_tour", [tour]);
  await rpc("save_tour", [tour, 1, JSON.stringify(content)]);
  await expect(
    rpc("save_tour", [tour, 1, JSON.stringify(content)]),
  ).rejects.toMatchObject({ code: "PT409", message: "revision_conflict" });
  await expect(rpc("publish_tour", [tour, 1])).rejects.toMatchObject({
    code: "PT409",
    message: "revision_conflict",
  });
  const pub = await rpc("publish_tour", [tour, 2]);
  await service();
  await expect(
    rpc("_authorize_media", [
      JSON.stringify({
        mode: "public",
        shareId: pub.share_id,
        revision: 999,
        assetIds: [],
      }),
      null,
    ]),
  ).rejects.toMatchObject({ code: "PT409", message: "publication_changed" });
  await expect(
    rpc("_finish_media", [
      crypto.randomUUID(),
      crypto.randomUUID(),
      100,
      10,
      10,
    ]),
  ).rejects.toMatchObject({ code: "PT409", message: "claim_lost" });
  await user(owner);
  expect((await rpc("get_draft", [tour])).revision).toBe(2);
});
