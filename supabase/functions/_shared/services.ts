import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { ApiError } from "./http.ts";
import { processImage } from "./image.ts";
import type { MediaPort } from "./media.ts";
export function services(): MediaPort {
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  async function rpc<T>(
    name: string,
    args: Record<string, unknown>,
  ): Promise<T> {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  return {
    async authenticate(header) {
      const token = header?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) throw new ApiError("sign_in_required", 401);
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) throw new ApiError("sign_in_required", 401);
      return data.user.id;
    },
    claim: (id, tour, owner, attempt) =>
      rpc("_claim_media", {
        p_id: id,
        p_tour_id: tour,
        p_owner_id: owner,
        p_attempt_id: attempt,
      }),
    process: processImage,
    async put(key, bytes) {
      const { error } = await client.storage
        .from("tour-photos")
        .upload(key, bytes, { contentType: "image/jpeg", upsert: false });
      if (error) throw Error("storage_unavailable");
    },
    finish: (id, attempt, bytes, width, height) =>
      rpc("_finish_media", {
        p_id: id,
        p_attempt_id: attempt,
        p_bytes: bytes,
        p_width: width,
        p_height: height,
      }),
    async read(id) {
      const { data, error } = await client
        .from("media_assets")
        .select("status")
        .eq("id", id)
        .single();
      if (error || !data) throw Error("readback_unavailable");
      return data;
    },
    fail: (id, attempt) =>
      rpc("_fail_media", { p_id: id, p_attempt_id: attempt }),
    async remove(key) {
      const { error } = await client.storage.from("tour-photos").remove([key]);
      if (error) throw Error("cleanup_unavailable");
    },
    authorize: (request, owner) =>
      rpc("_authorize_media", { p_request: request, p_owner_id: owner }),
    async sign(keys, expiry) {
      const { data, error } = await client.storage
        .from("tour-photos")
        .createSignedUrls(keys, expiry);
      if (error || !data) throw Error("storage_unavailable");
      return data.map((item) => {
        if (item.error || !item.signedUrl) throw Error("signing_failed");
        return item.signedUrl;
      });
    },
  };
}
