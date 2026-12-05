import { readFile } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { backupTables, validateBackupData } from "./backup-layout.mjs";
const root = resolve(process.argv[2] || "");
if (!process.argv[2]) throw new Error("Supply a backup directory.");
const safe = (file) => {
  const target = resolve(root, file),
    r = relative(root, target);
  if (!r || r.startsWith("..") || isAbsolute(r))
    throw new Error("Unsafe backup path.");
  return target;
};
const hash = (b) => createHash("sha256").update(b).digest("hex");
const manifest = JSON.parse(await readFile(safe("manifest.json"), "utf8"));
if (![1, 2].includes(manifest.format) || manifest.complete !== true)
  throw new Error("Incomplete backup.");
const bytes = await readFile(safe("data.json"));
if (hash(bytes) !== manifest.dataSha256) throw new Error("Data hash mismatch.");
const data = JSON.parse(bytes);
validateBackupData(manifest.format, data);
const tables = backupTables(manifest.format);
if (data.format !== manifest.format) throw new Error("Backup format mismatch.");
for (const f of [...manifest.schema, ...manifest.media]) {
  const b = await readFile(safe(f.file));
  if (hash(b) !== f.sha256 || ("bytes" in f && b.length !== f.bytes))
    throw new Error("Backup file mismatch.");
}
const db = new PGlite();
try {
  await db.exec("set timezone = 'UTC'");
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid()to anon,authenticated;`,
  );
  for (const f of manifest.schema)
    await db.exec(await readFile(safe(f.file), "utf8"));
  for (const id of new Set(
    tables.flatMap((t) =>
      data[t.name].map((row) => row.owner_id).filter(Boolean),
    ),
  ))
    await db.query("insert into auth.users values($1)", [id]);
  for (const { name, schema, order } of tables) {
    await db.query(
      `insert into ${schema}.${name} select * from jsonb_populate_recordset(null::${schema}.${name},$1::jsonb)`,
      [JSON.stringify(data[name])],
    );
    const result = await db.query(
      `select count(*)::int as n from ${schema}.${name}`,
    );
    if (result.rows[0].n !== manifest.counts[name])
      throw new Error("Restore count mismatch.");
    const rows = (
      await db.query(
        "select coalesce(jsonb_agg(to_jsonb(t) order by " +
          order +
          "),'[]'::jsonb) as rows from " +
          schema +
          "." +
          name +
          " t",
      )
    ).rows[0].rows;
    const canonical = (value) =>
      JSON.stringify(value, (_key, v) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? Object.fromEntries(
              Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
            )
          : v,
      );
    if (canonical(rows) !== canonical(data[name]))
      throw new Error("Restore value mismatch: " + name);
  }
  const r = await db.query(
    "select count(*)::int as n from public.media_assets where status='ready'",
  );
  if (r.rows[0].n !== manifest.media.length)
    throw new Error("Ready file count mismatch.");
  console.log(
    JSON.stringify({
      localApplicationRoundTrip: true,
      counts: manifest.counts,
      verifiedFiles: manifest.media.length,
      hostedRestore: false,
    }),
  );
} finally {
  await db.close();
}
