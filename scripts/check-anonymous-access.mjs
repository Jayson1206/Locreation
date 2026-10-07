import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const env = parseEnv(readFileSync(".env.local", "utf8"));
const url = env.VITE_SUPABASE_URL,
  key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const operations = [
  [
    "missing public tour",
    "/rest/v1/rpc/get_public_tour",
    "POST",
    { p_share_id: "99999999-9999-4999-8999-999999999999" },
  ],
  ["anonymous draft listing", "/rest/v1/tours?select=id", "GET"],
  [
    "anonymous private draft",
    "/rest/v1/rpc/get_draft",
    "POST",
    { p_id: "99999999-9999-4999-8999-999999999999" },
  ],
];
for (const [name, path, method, body] of operations) {
  const response = await fetch(url + path, {
    method,
    headers: { apikey: key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  console.log(
    JSON.stringify({ check: name, status: response.status, result: data }),
  );
}
