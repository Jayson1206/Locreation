import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const valid = () => ({
  format: 1,
  projectRef: "uxyejxmhhtwalfhqzuac",
  mode: "concurrency",
  executedAt: new Date().toISOString(),
  passed: true,
  checks: [
    { name: "overlapping HTTP save/save atomic result", passed: true },
    { name: "overlapping HTTP save/publish atomic result", passed: true },
    { name: "overlapping HTTP publish/unpublish atomic result", passed: true },
    { name: "two requests in flight concurrently", passed: true },
  ],
});
function accepted(report) {
  const dir = mkdtempSync(join(tmpdir(), "fyp-report-validation-"));
  try {
    const file = join(dir, "report.json");
    writeFileSync(file, JSON.stringify(report));
    return (
      spawnSync(
        process.execPath,
        [resolve("scripts/verify-hosted-report.mjs"), file],
        { encoding: "utf8" },
      ).status === 0
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
test("complete recent report is accepted", () =>
  assert.equal(accepted(valid()), true));
test("missing and invalid times cannot certify freshness", () => {
  for (const time of [undefined, "invalid"]) {
    const r = valid();
    r.executedAt = time;
    assert.equal(accepted(r), false);
  }
});
test("future and stale reports are rejected", () => {
  for (const offset of [60000, -86401000]) {
    const r = valid();
    r.executedAt = new Date(Date.now() + offset).toISOString();
    assert.equal(accepted(r), false);
  }
});
test("truncated check set cannot certify a mode", () => {
  const r = valid();
  r.checks = r.checks.slice(0, 1);
  assert.equal(accepted(r), false);
});
test("duplicate or unknown mode checks are rejected", () => {
  const r = valid();
  r.checks[3] = r.checks[0];
  assert.equal(accepted(r), false);
  r.mode = "unknown";
  assert.equal(accepted(r), false);
});
test("failed check cannot certify success", () => {
  const r = valid();
  r.checks[0].passed = false;
  assert.equal(accepted(r), false);
});
test("complete new authoring modes are accepted and cannot omit or duplicate checks", () => {
  for (const [mode, names] of Object.entries({
    authoring: [
      "overlapping source saves preserve draft and one context winner",
      "duplicate Apply returns one revision and consumes proposal",
      "changed duplicate Apply input denied",
      "different Apply operations have one whole winner",
      "manual save versus Apply has one whole winner",
      "anonymous authoring RPCs denied",
      "two authoring requests in flight concurrently",
    ],
    "authoring-foreign": [
      "foreign authoring bundle denied",
      "foreign AI proposal denied",
      "foreign authoring save denied",
      "foreign AI Apply denied",
      "foreign AI dismissal denied",
    ],
  })) {
    const r = {
      ...valid(),
      mode,
      checks: names.map((name) => ({ name, passed: true })),
    };
    assert.equal(accepted(r), true);
    r.checks.pop();
    assert.equal(accepted(r), false);
    r.checks = names.map((name) => ({ name, passed: true }));
    r.checks[1] = r.checks[0];
    assert.equal(accepted(r), false);
  }
});
