import { PGlite } from "@electric-sql/pglite";
import { readFileSync, existsSync } from "node:fs";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { fixture } from "../fixtures/tour";
let db: PGlite;
const owner = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002";
async function asUser(id: string | null) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    id ?? "",
  ]);
  await db.exec(id ? "set role authenticated" : "set role anon");
}
async function rpc<T = Record<string, unknown>>(
  name: string,
  args: unknown[] = [],
): Promise<T> {
  const r = await db.query<{ value: T }>(
    "select public." +
      name +
      "(" +
      args.map((_, i) => "$" + (i + 1)).join(",") +
      ") as value",
    args,
  );
  return r.rows[0].value;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
 insert into auth.users values ('${owner}'),('${other}');`);
  for (const file of [
    "202610060001_core.sql",
    "202610060002_publication.sql",
    "202610060003_draft_read_lock.sql",
    "202610060004_media.sql",
    "202610070005_logical_conflict_status.sql",
  ]) {
    const path = "supabase/migrations/" + file;
    if (existsSync(path)) await db.exec(readFileSync(path, "utf8"));
  }
});
afterAll(async () => {
  await db?.close();
});
describe("real PostgreSQL ownership and publication rules, local engine", () => {
  it("creates idempotently and rejects a different owner", async () => {
    const id = crypto.randomUUID();
    await asUser(owner);
    expect((await rpc("create_tour", [id])).revision).toBe(1);
    expect((await rpc("create_tour", [id])).revision).toBe(1);
    await asUser(other);
    await expect(rpc("create_tour", [id])).rejects.toThrow("not_found");
    expect(
      await db.query("select * from public.tours where id=$1", [id]),
    ).toMatchObject({ rows: [] });
  });
  it("atomically saves, checks revisions and denies direct writes", async () => {
    const id = crypto.randomUUID();
    await asUser(owner);
    await rpc("create_tour", [id]);
    const content = fixture();
    const result = await rpc("save_tour", [id, 1, JSON.stringify(content)]);
    expect(result.revision).toBe(2);
    expect(result.content).toEqual(content);
    await expect(
      rpc("save_tour", [id, 1, JSON.stringify({ ...content, title: "stale" })]),
    ).rejects.toThrow("revision_conflict");
    expect((await rpc("get_draft", [id])).content).toEqual(content);
    await expect(
      db.query("update public.tours set title=$1 where id=$2", ["bypass", id]),
    ).rejects.toThrow("permission denied");
    await asUser(other);
    await expect(rpc("get_draft", [id])).rejects.toThrow("not_found");
    await expect(
      rpc("save_tour", [id, 2, JSON.stringify(content)]),
    ).rejects.toThrow("not_found");
    await asUser(null);
    await expect(rpc("get_draft", [id])).rejects.toThrow("permission denied");
  });
  it("rejects malformed content and rolls back invalid checkpoint replacement", async () => {
    const id = crypto.randomUUID();
    await asUser(owner);
    await rpc("create_tour", [id]);
    const original = fixture();
    original.checkpoints = original.checkpoints.map((c) => ({
      ...c,
      id: crypto.randomUUID(),
    }));
    await rpc("save_tour", [id, 1, JSON.stringify(original)]);
    const cases = [
      { ...original, title: null },
      { ...original, title: "x".repeat(161) },
      {
        ...original,
        checkpoints: [original.checkpoints[0], original.checkpoints[0]],
      },
      {
        ...original,
        checkpoints: [
          { ...original.checkpoints[0], coordinates: { lat: 91, lng: 0 } },
        ],
      },
      {
        ...original,
        checkpoints: [{ ...original.checkpoints[0], coordinates: { lat: 0 } }],
      },
      {
        ...original,
        checkpoints: [
          {
            ...original.checkpoints[0],
            photos: [
              {
                assetId: crypto.randomUUID(),
                role: "location",
                description: "",
              },
            ],
          },
        ],
      },
    ];
    for (const content of cases)
      await expect(
        rpc("save_tour", [id, 2, JSON.stringify(content)]),
      ).rejects.toThrow();
    expect((await rpc("get_draft", [id])).content).toEqual(original);
  });
  it("publishes a stable snapshot, isolates edits and keeps a stable link on republish", async () => {
    const id = crypto.randomUUID();
    await asUser(owner);
    await rpc("create_tour", [id]);
    await expect(rpc("publish_tour", [id, 1])).rejects.toThrow(
      "invalid_content",
    );
    const content = fixture();
    content.checkpoints = content.checkpoints.map((c) => ({
      ...c,
      id: crypto.randomUUID(),
    }));
    await rpc("save_tour", [id, 1, JSON.stringify(content)]);
    const first = await rpc("publish_tour", [id, 2]);
    expect(await rpc("publish_tour", [id, 2])).toEqual(first);
    await rpc("save_tour", [
      id,
      2,
      JSON.stringify({ ...content, title: "Private change" }),
    ]);
    await asUser(null);
    expect((await rpc("get_public_tour", [first.share_id])).content).toEqual(
      content,
    );
    await expect(db.query("select * from public.publications")).rejects.toThrow(
      "permission denied",
    );
    await asUser(other);
    await expect(rpc("publish_tour", [id, 3])).rejects.toThrow("not_found");
    await asUser(owner);
    await expect(rpc("publish_tour", [id, 2])).rejects.toThrow(
      "revision_conflict",
    );
    const updated = await rpc("publish_tour", [id, 3]);
    expect(updated.share_id).toBe(first.share_id);
    expect(updated.revision).toBe(2);
    await rpc("unpublish_tour", [id]);
    await asUser(null);
    expect(await rpc("get_public_tour", [first.share_id])).toBe(null);
    await asUser(owner);
    const republished = await rpc("publish_tour", [id, 3]);
    expect(republished.share_id).toBe(first.share_id);
    expect(republished.revision).toBe(3);
  });
});
