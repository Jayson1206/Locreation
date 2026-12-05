import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { query } from "./supabase-cli.mjs";
const args = process.argv.slice(2),
  execute = args.includes("--execute");
if (
  args[0] !== "--manifest" ||
  !args[1] ||
  args.some((a, i) => i > 1 && a !== "--execute")
)
  throw new Error(
    "Use --manifest .private/<safe-report.json> [--execute]. Defaults to dry run.",
  );
const file = resolve(args[1]),
  r = relative(resolve(".private"), file);
if (!r || r.startsWith("..") || isAbsolute(r))
  throw new Error("Use a private local manifest.");
const m = JSON.parse(await readFile(file, "utf8")),
  uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
if (
  m.format !== 1 ||
  m.projectRef !== "uxyejxmhhtwalfhqzuac" ||
  !uuid.test(m.runId) ||
  !Array.isArray(m.fixtures) ||
  !m.fixtures.length
)
  throw new Error("Invalid run-scoped fixture manifest.");
const seen = new Set();
for (const f of m.fixtures) {
  if (
    f.testFixture !== true ||
    !uuid.test(f.id) ||
    seen.has(f.id) ||
    !["save/save", "save/publish", "publish/unpublish"].some(
      (s) => f.title === "[Test] API race " + m.runId + " " + s,
    )
  )
    throw new Error("Unmarked or out-of-scope fixture.");
  seen.add(f.id);
}
const ids = [...seen].map((id) => "'" + id + "'::uuid").join(","),
  sqlFile = resolve(".private/cleanup-" + m.runId + ".sql");
await mkdir(resolve(".private"), { recursive: true });
await writeFile(
  sqlFile,
  `select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'hasMedia',exists(select 1 from public.media_assets a where a.tour_id=t.id))) from public.tours t where t.id in (${ids})),'[]'::jsonb)) as data;`,
);
const data = await query(sqlFile);
for (const row of data.rows) {
  const f = m.fixtures.find((f) => f.id === row.id);
  if (!f || row.title !== f.title || row.hasMedia)
    throw new Error(
      "Fixture title changed or has media. Review manually; no deletion performed.",
    );
}
console.log(
  JSON.stringify({
    dryRun: !execute,
    scopedFixtures: m.fixtures.length,
    existing: data.rows.length,
    mediaDeletion: false,
  }),
);
if (execute) {
  const expected = m.fixtures
    .map((f) => `(t.id='${f.id}'::uuid and t.title='${f.title}')`)
    .join(" or ");
  await writeFile(
    sqlFile,
    `begin; do $$declare t public.tours;begin for t in select * from public.tours where id in (${ids}) order by id for update loop if not(${expected}) or exists(select 1 from public.media_assets a where a.tour_id=t.id) then raise exception 'fixture_scope_changed';end if;end loop;delete from public.tours where id in (${ids});end$$;commit;select jsonb_build_object('remaining',(select count(*) from public.tours where id in (${ids}))) as data;`,
  );
  const result = await query(sqlFile);
  if (result.remaining !== 0) throw new Error("Cleanup verification failed.");
  console.log("Only the recorded text-only race fixtures were removed.");
}
