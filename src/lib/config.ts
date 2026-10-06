export function readConfig() {
  return {
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
    publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
    maptilerKey: import.meta.env.VITE_MAPTILER_KEY || "",
  };
}
