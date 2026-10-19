import { readFileSync } from "node:fs";
const file = process.argv[2];
if (!file)
  throw new Error(
    "Run the live checks through the authenticated browser page, download its safe report, then supply the report path. No tokens are exported.",
  );
const r = JSON.parse(readFileSync(file, "utf8"));
const expected = {
  ...{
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
  },
  concurrency: [
    "overlapping HTTP save/save atomic result",
    "overlapping HTTP save/publish atomic result",
    "overlapping HTTP publish/unpublish atomic result",
    "two requests in flight concurrently",
  ],
  foreign: [
    "foreign get_draft RPC denied",
    "foreign save_tour denied",
    "foreign publish_tour denied",
    "foreign unpublish_tour denied",
    "foreign author media signing denied",
  ],
}[r.mode];
const age = Date.now() - Date.parse(r.executedAt);
if (
  r.format !== 1 ||
  r.projectRef !== "uxyejxmhhtwalfhqzuac" ||
  r.passed !== true ||
  !expected ||
  !Array.isArray(r.checks) ||
  r.checks.length !== expected.length ||
  r.checks.some((c) => c?.passed !== true) ||
  expected.some(
    (name) => r.checks.filter((c) => c.name === name).length !== 1,
  ) ||
  !Number.isFinite(age) ||
  age < 0 ||
  age > 86400000
) {
  throw new Error(
    "Missing, incomplete, failed, future-dated or stale live report.",
  );
}
console.log(
  JSON.stringify({
    mode: r.mode,
    executedAt: r.executedAt,
    checks: r.checks.length,
    passed: true,
    limits: r.limits,
  }),
);
