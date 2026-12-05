import { build } from "vite";
import { resolve } from "node:path";
await build({
  configFile: false,
  envDir: process.cwd(),
  publicDir: false,
  build: {
    outDir: ".private/live-checks-build",
    emptyOutDir: true,
    rollupOptions: { input: resolve("tests/hosted/live-checks.html") },
  },
});
