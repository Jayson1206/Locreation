import { test } from "node:test";
import assert from "node:assert/strict";
import {
  backupTables,
  backupSql,
  validateBackupData,
} from "../backup-layout.mjs";
test("baseline and AI exports retain all private operational tables", () => {
  const tables = backupTables(2);
  assert.equal(tables.length, 9);
  for (const name of [
    "tour_authoring_contexts",
    "tour_ai_requests",
    "tour_ai_proposals",
    "ai_usage_counters",
    "tour_ai_apply_receipts",
  ]) {
    assert.ok(tables.some((t) => t.name === name && t.schema === "private"));
    assert.match(backupSql(2, "fixture"), new RegExp("private[.]" + name));
  }
  assert.equal(backupTables(1).length, 4);
});
test("format two cannot silently omit any private table", () => {
  const data = Object.fromEntries(backupTables(2).map((t) => [t.name, []]));
  validateBackupData(2, data);
  for (const t of backupTables(2)) {
    const broken = { ...data };
    delete broken[t.name];
    assert.throws(() => validateBackupData(2, broken));
  }
  assert.throws(() => backupTables(3));
});
