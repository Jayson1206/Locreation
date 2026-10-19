import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.117.2";
import { authoringBundleSchema } from "../../../src/domain/authoring.ts";
import { ApiError } from "./http.ts";
import type { AiPort, PrepareControl } from "./ai.ts";
import { generateGemini } from "./gemini.ts";
const safeErrors: Record<string, number> = {
  not_found: 404,
  revision_conflict: 409,
  context_conflict: 409,
  proposal_conflict: 409,
  proposal_source_changed: 409,
  request_input_changed: 409,
  request_expired: 409,
  generation_in_progress: 409,
  request_terminal: 409,
  request_missing: 409,
  ai_rate_limited: 429,
  ai_checkpoint_limit: 400,
  invalid_source_selection: 400,
};
export function aiServices(): AiPort {
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const config = {
    apiKey: Deno.env.get("GEMINI_API_KEY") ?? "",
    model: Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite",
    authorIds: (Deno.env.get("AI_DEVELOPMENT_AUTHOR_IDS") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
    limits: { burst: 5, authorDay: 20, globalDay: 100 },
  };
  const create = (key: string, signal?: AbortSignal, authorization?: string) =>
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        headers: authorization ? { Authorization: authorization } : {},
        fetch: (input, init) =>
          fetch(input, { ...init, signal: signal ?? init?.signal }),
      },
    });
  const admin = create(serviceKey);
  let userClient: SupabaseClient | null = null,
    verifiedOwner = "";
  async function rpc<T>(
    name: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<T> {
    const { data, error } = await admin.rpc(name, args).abortSignal(signal);
    if (error)
      throw new ApiError(
        safeErrors[error.message] ? error.message : "ai_unavailable",
        safeErrors[error.message] ?? 503,
      );
    return data as T;
  }
  const controls = (owner: string, control: PrepareControl) => ({
    p_owner_id: owner,
    p_tour_id: control.tourId,
    p_expected_revision: control.draftRevision,
    p_expected_context_revision: control.contextRevision,
    p_expected_proposal_id: control.proposalId,
    p_expected_proposal_version: control.proposalVersion,
    p_scope: control.scope,
    p_preparation_id: control.preparationId,
  });
  async function assets(
    owner: string,
    tour: string,
    ids: string[],
    signal: AbortSignal,
  ) {
    if (!ids.length) return [];
    const { data, error } = await admin
      .from("media_assets")
      .select("id,object_key,byte_size,width,height")
      .eq("owner_id", owner)
      .eq("tour_id", tour)
      .eq("status", "ready")
      .in("id", ids)
      .abortSignal(signal);
    if (error) throw new ApiError("ai_unavailable", 503);
    if (
      data.length !== ids.length ||
      data.some(
        (row) =>
          !Number.isInteger(row.byte_size) ||
          row.byte_size < 1 ||
          row.byte_size > 2000000 ||
          row.width < 1 ||
          row.width > 1600 ||
          row.height < 1 ||
          row.height > 1600 ||
          !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/i.test(row.object_key),
      )
    )
      throw new ApiError("invalid_source_selection");
    return data;
  }
  return {
    config,
    async authenticate(header, signal) {
      const token = header?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) throw new ApiError("sign_in_required", 401);
      const authClient = create(anonKey, signal);
      const { data, error } = await authClient.auth.getUser(token);
      if (error || !data.user) throw new ApiError("sign_in_required", 401);
      verifiedOwner = data.user.id;
      userClient = create(anonKey, signal, `Bearer ${token}`);
      return verifiedOwner;
    },
    findPreparation: (owner, control, signal) =>
      rpc("_find_ai_preparation", controls(owner, control), signal),
    async readBundle(owner, tour, signal) {
      if (!userClient || owner !== verifiedOwner)
        throw new ApiError("sign_in_required", 401);
      const { data, error } = await userClient
        .rpc("get_authoring_bundle", { p_id: tour })
        .abortSignal(signal);
      if (error)
        throw new ApiError(
          error.message === "not_found" ? "not_found" : "ai_unavailable",
          error.message === "not_found" ? 404 : 503,
        );
      return authoringBundleSchema.parse(data);
    },
    async inspectPhotos(owner, tour, photos, signal) {
      return (
        await assets(
          owner,
          tour,
          photos.map((photo) => photo.assetId),
          signal,
        )
      ).map((row) => ({ assetId: row.id, bytes: row.byte_size }));
    },
    async readSelectedPhotos(owner, tour, photos, signal) {
      const rows = await assets(
        owner,
        tour,
        photos.map((photo) => photo.assetId),
        signal,
      );
      const images = [];
      const storage = create(serviceKey, signal).storage.from("tour-photos");
      let bytes = 0;
      for (const photo of photos) {
        signal.throwIfAborted();
        const row = rows.find((row) => row.id === photo.assetId);
        if (!row) throw new ApiError("invalid_source_selection");
        const { data, error } = await storage.download(row.object_key);
        if (error || !data) throw new ApiError("ai_unavailable", 503);
        bytes += data.size;
        if (data.size !== row.byte_size || bytes > 6000000)
          throw new ApiError("ai_image_byte_limit");
        images.push({
          checkpointLabel: photo.checkpointLabel,
          mimeType: "image/jpeg" as const,
          bytes: new Uint8Array(await data.arrayBuffer()),
        });
      }
      return images;
    },
    prepare: (owner, control, fingerprint, signal) =>
      rpc(
        "_prepare_ai_request",
        {
          ...controls(owner, control),
          p_input_fingerprint: fingerprint,
          p_limits: config.limits,
        },
        signal,
      ),
    claim: (owner, request, signal) =>
      rpc(
        "_claim_ai_request",
        { p_owner_id: owner, p_request_id: request },
        signal,
      ),
    complete: (owner, request, proposal, usage, signal) =>
      rpc(
        "_finish_ai_request",
        {
          p_owner_id: owner,
          p_request_id: request,
          p_result: proposal,
          p_usage: usage,
        },
        signal,
      ),
    fail: (owner, request, code) =>
      rpc(
        "_fail_ai_request",
        { p_owner_id: owner, p_request_id: request, p_code: code },
        AbortSignal.timeout(5000),
      ),
    generate: (input, signal) =>
      generateGemini(input, {
        apiKey: config.apiKey,
        model: config.model,
        signal,
        fetcher: fetch,
      }),
  };
}
