export function readConfig() {
  return {
    enablePhotoMatching: import.meta.env.VITE_ENABLE_PHOTO_MATCHING === "true",
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
    publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
    maptilerKey: import.meta.env.VITE_MAPTILER_KEY || "",
  };
}
