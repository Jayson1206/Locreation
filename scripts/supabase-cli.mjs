import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
const run = promisify(execFile);
export const projectRef = "uxyejxmhhtwalfhqzuac";
export async function cli(args) {
  try {
    return (
      await run(
        process.execPath,
        [resolve("node_modules/supabase/dist/supabase.js"), ...args],
        { maxBuffer: 30_000_000, windowsHide: true },
      )
    ).stdout;
  } catch {
    throw new Error(
      "Supabase CLI action failed. Check login and project availability; no credentials are printed.",
    );
  }
}
export async function query(file) {
  const data = JSON.parse(
    await cli([
      "db",
      "query",
      "--linked",
      "--project-ref",
      projectRef,
      "--file",
      file,
      "--output",
      "json",
    ]),
  );
  if (!Array.isArray(data.rows) || data.rows.length !== 1)
    throw new Error("Unexpected query result.");
  return data.rows[0].data;
}
