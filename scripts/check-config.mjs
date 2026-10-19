import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
const env = {
  ...(existsSync(".env.local")
    ? parseEnv(readFileSync(".env.local", "utf8"))
    : {}),
  ...process.env,
};
const required = [
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_MAPTILER_KEY",
];
const missing = required.filter((k) => !env[k] || env[k].includes("your-"));
if (missing.length) {
  console.error("Missing public configuration: " + missing.join(", "));
  process.exit(1);
}
if (
  !env.VITE_SUPABASE_URL.startsWith("https://") ||
  !env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")
) {
  console.error("Use an HTTPS Supabase URL and a publishable key.");
  process.exit(1);
}
console.log(
  "Public configuration is present. This does not verify provider connectivity.",
);
if (
  env.VITE_ENABLE_PHOTO_MATCHING !== undefined &&
  !["true", "false"].includes(env.VITE_ENABLE_PHOTO_MATCHING)
) {
  console.error("VITE_ENABLE_PHOTO_MATCHING must be true or false.");
  process.exit(1);
}
