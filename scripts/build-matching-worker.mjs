import { build } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const result = await build({
  configFile: false,
  logLevel: "warn",
  build: {
    write: false,
    minify: true,
    lib: {
      entry: resolve("src/features/matching/matching-worker.ts"),
      name: "LocreationMatchingWorker",
      formats: ["iife"],
    },
  },
});
const bundles = Array.isArray(result) ? result : [result];
const chunks = bundles.flatMap((bundle) =>
  "output" in bundle
    ? bundle.output.filter((item) => item.type === "chunk")
    : [],
);
if (chunks.length !== 1 || chunks[0].type !== "chunk")
  throw Error("Expected one classic matching worker bundle.");
await mkdir("public/vendor", { recursive: true });
await writeFile("public/vendor/matching-worker.js", chunks[0].code, "utf8");
console.log("Built local photo-comparison worker.");
