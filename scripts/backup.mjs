import { Buffer } from "node:buffer";
import {
  readFile,
  writeFile,
  mkdir,
  copyFile,
  readdir,
} from "node:fs/promises";
import { resolve, relative, isAbsolute, join } from "node:path";
import { createHash } from "node:crypto";
import { cli, query, projectRef } from "./supabase-cli.mjs";
import {
  backupSql,
  backupTables,
  validateBackupData,
  privateTableNames,
} from "./backup-layout.mjs";
const args = process.argv.slice(2);
if (args.length !== 2 || args[0] !== "--output")
  throw new Error(
    "Use npm run backup -- --output .private/backups/<unique-name>.",
  );
const root = resolve(".private/backups"),
  destination = resolve(args[1]),
  rel = relative(root, destination);
if (!rel || rel.startsWith("..") || isAbsolute(rel))
  throw new Error(
    "Backup output must be a new directory inside .private/backups.",
  );
await mkdir(root, { recursive: true });
await mkdir(destination); // refuses overwrite
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const discoveryFile = join(destination, "schema-state.sql");
await writeFile(
  discoveryFile,
  "select jsonb_build_object('privateTables',jsonb_build_array(" +
    privateTableNames
      .map((name) => "to_regclass('private." + name + "') is not null")
      .join(",") +
    "),'migrationHistoryPresent',to_regclass('supabase_migrations.schema_migrations') is not null) as data;",
);
const schemaState = await query(discoveryFile);
const present = schemaState.privateTables.filter(Boolean).length;
if (present !== 0 && present !== 5)
  throw new Error("Partial AI schema; backup aborted.");
const format = present === 5 ? 2 : 1;
const sql = backupSql(format, projectRef);
const sqlFile = join(destination, "export.sql");
await writeFile(sqlFile, sql);
const data = await query(sqlFile);
validateBackupData(format, data);
const tables = backupTables(format).map((t) => t.name);
const ready = new Map(
  data.media_assets.filter((m) => m.status === "ready").map((m) => [m.id, m]),
);
const tourIds = new Set(data.tours.map((t) => t.id));
for (const c of data.checkpoints) {
  if (!tourIds.has(c.tour_id)) throw new Error("Dangling checkpoint.");
  for (const p of c.photos) {
    if (ready.get(p.assetId)?.tour_id !== c.tour_id)
      throw new Error("Invalid draft photo reference.");
  }
}
for (const p of data.publications) {
  if (!tourIds.has(p.tour_id)) throw new Error("Dangling publication.");
  for (const c of p.content.checkpoints)
    for (const a of c.photos)
      if (ready.get(a.assetId)?.tour_id !== p.tour_id)
        throw new Error("Invalid published photo reference.");
}
const schema = [];
await mkdir(join(destination, "schema"));
for (const file of (await readdir("supabase/migrations"))
  .filter((f) => /^\d+_[a-z_]+\.sql$/.test(f))
  .sort()) {
  const bytes = await readFile(join("supabase/migrations", file));
  await copyFile(
    join("supabase/migrations", file),
    join(destination, "schema", file),
  );
  schema.push({ file: "schema/" + file, sha256: hash(bytes) });
}
const media = [];
for (const m of ready.values()) {
  if (
    !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/.test(m.object_key) ||
    m.object_key !== m.id + "/" + m.attempt_id + ".jpg"
  )
    throw new Error("Unsafe media object key.");
  const file = "media/" + m.object_key,
    target = join(destination, file);
  await mkdir(join(destination, "media", m.id), { recursive: true });
  await cli([
    "storage",
    "cp",
    "--experimental",
    "--linked",
    "--project-ref",
    projectRef,
    "ss:///tour-photos/" + m.object_key,
    "./" + relative(process.cwd(), target).replaceAll("\\", "/"),
  ]);
  const bytes = await readFile(target);
  if (bytes.length !== m.byte_size)
    throw new Error("Media byte size mismatch.");
  media.push({
    assetId: m.id,
    objectKey: m.object_key,
    file,
    bytes: bytes.length,
    width: m.width,
    height: m.height,
    sha256: hash(bytes),
  });
}
// A second complete read catches changed rows or asset metadata during the copy.
const after = await query(sqlFile);
const stable = (x) => JSON.stringify(tables.map((t) => x[t]));
if (stable(data) !== stable(after))
  throw new Error(
    "Source changed during backup. Preserve this incomplete directory and retry with a new name.",
  );
// Independently download one source object again for hash comparison.
if (media.length) {
  const sample = media[0],
    file = join(destination, "source-check.jpg");
  await cli([
    "storage",
    "cp",
    "--experimental",
    "--linked",
    "--project-ref",
    projectRef,
    "ss:///tour-photos/" + sample.objectKey,
    "./" + relative(process.cwd(), file).replaceAll("\\", "/"),
  ]);
  if (hash(await readFile(file)) !== sample.sha256)
    throw new Error("Independent source hash mismatch.");
}
const dataBytes = Buffer.from(JSON.stringify(data, null, 2));
await writeFile(join(destination, "data.json"), dataBytes);
const manifest = {
  format,
  schemaState,
  schemaFilesAreSourceBundle: true,
  complete: true,
  projectRef,
  exportedAt: data.exportedAt,
  scope:
    "Application tables including private AI records when present, and processed JPEGs; no auth accounts, credentials or original photos. Bundled migrations do not prove applied history.",
  schema,
  counts: Object.fromEntries(tables.map((t) => [t, data[t].length])),
  dataSha256: hash(dataBytes),
  media,
};
await writeFile(
  join(destination, "manifest.json"),
  JSON.stringify(manifest, null, 2),
);
console.log(
  JSON.stringify({
    backup: relative(process.cwd(), destination),
    counts: manifest.counts,
    readyFiles: media.length,
    sourceUnchanged: true,
    independentSourceHashChecked: media.length > 0,
  }),
);
