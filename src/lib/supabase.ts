import { createClient } from "@supabase/supabase-js";
import { readConfig } from "./config";
const config = readConfig();
export const supabase = createClient(
  config.supabaseUrl || "https://configuration-missing.supabase.co",
  config.publishableKey || "configuration-missing",
  {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);
