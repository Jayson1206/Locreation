import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  writeFile,
  readFile,
  readdir,
  mkdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { backupTables, backupSql } from "../backup-layout.mjs";
const hash = (b) => createHash("sha256").update(b).digest("hex");
test("both backup formats restore exact values including all five private AI tables", async () => {
  const db = new PGlite(),
    root = await mkdtemp(join(tmpdir(), "locreation-backup-roundtrip-"));
  assert.equal(dirname(resolve(root)), resolve(tmpdir()));
  try {
    await db.exec(
      "set timezone='UTC';create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid()to anon,authenticated;",
    );
    const schema = [];
    await mkdir(join(root, "schema"));
    for (const file of (await readdir("supabase/migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      const bytes = await readFile("supabase/migrations/" + file);
      await db.exec(bytes.toString());
      await writeFile(join(root, "schema", file), bytes);
      schema.push({ file: "schema/" + file, sha256: hash(bytes) });
    }
    await db.exec(
      "insert into auth.users values('10000000-0000-4000-8000-000000000001');select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);select public.create_tour('20000000-0000-4000-8000-000000000001');",
    );
    await db.exec(
      "insert into private.tour_authoring_contexts values('20000000-0000-4000-8000-000000000001',2,'{\"brief\":\"Fictional private source\",\"checkpoints\":{}}');insert into private.tour_ai_requests(id,owner_id,tour_id,preparation_id,draft_revision,context_revision,scope,input_fingerprint,checkpoint_ids,target_keys,status) values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,2,'{\"kind\":\"whole\"}',repeat('a',64),'{}','{tour:title}','failed');insert into private.tour_ai_proposals values('20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',1,'30000000-0000-4000-8000-000000000001','{\"suggestions\":[{\"value\":\"Fictional proposal\"}]}');insert into private.ai_usage_counters values('fixture',2,now()+interval '2 days');insert into private.tour_ai_apply_receipts values('60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','fixture-checksum',1,2,now()+interval '24 hours');",
    );
    for (const format of [1, 2]) {
      const data = (await db.query(backupSql(format, "fixture"))).rows[0].data;
      const bytes = JSON.stringify(data);
      await writeFile(join(root, "data.json"), bytes);
      await writeFile(
        join(root, "manifest.json"),
        JSON.stringify({
          format,
          complete: true,
          schema,
          media: [],
          dataSha256: hash(bytes),
          counts: Object.fromEntries(
            backupTables(format).map((t) => [t.name, data[t.name].length]),
          ),
        }),
      );
      const result = spawnSync(
        process.execPath,
        [resolve("scripts/verify-backup.mjs"), root],
        { encoding: "utf8", env: { ...process.env, TZ: "Asia/Kuala_Lumpur" } },
      );
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).localApplicationRoundTrip, true);
    }
  } finally {
    await db.close();
    await rm(root, { recursive: true, force: true });
  }
});
