const publicTables = [
  ["tours", "id"],
  ["checkpoints", "tour_id,position"],
  ["publications", "tour_id"],
  ["media_assets", "id"],
].map(([name, order]) => ({ schema: "public", name, order }));
const privateTables = [
  ["tour_authoring_contexts", "tour_id"],
  ["tour_ai_requests", "id"],
  ["tour_ai_proposals", "tour_id"],
  ["ai_usage_counters", "key"],
  ["tour_ai_apply_receipts", "apply_operation_id"],
].map(([name, order]) => ({ schema: "private", name, order }));
export function backupTables(format) {
  if (format !== 1 && format !== 2)
    throw new Error("Unsupported backup format.");
  return format === 2 ? [...publicTables, ...privateTables] : publicTables;
}
export function backupSql(format, projectRef) {
  if (!/^[a-z0-9]+$/.test(projectRef))
    throw new Error("Invalid project reference.");
  return (
    "select jsonb_build_object('format'," +
    format +
    ",'projectRef','" +
    projectRef +
    "','exportedAt',now()," +
    backupTables(format)
      .map(
        (t) =>
          "'" +
          t.name +
          "',coalesce((select jsonb_agg(to_jsonb(t) order by " +
          t.order +
          ") from " +
          t.schema +
          "." +
          t.name +
          " t),'[]'::jsonb)",
      )
      .join(",") +
    ") as data;"
  );
}
export function validateBackupData(format, data) {
  for (const { name } of backupTables(format))
    if (!Array.isArray(data[name]))
      throw new Error("Invalid or missing application export: " + name);
}
export const privateTableNames = privateTables.map((t) => t.name);
