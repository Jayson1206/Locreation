import {
  authoringBundleSchema,
  parseAuthoringContext,
  type AuthoringBundle,
  type AuthoringContext,
} from "../../domain/authoring";
import { z } from "zod";
import { supabase } from "../../lib/supabase";
import { tourError } from "../../lib/errors";
import { readConfig } from "../../lib/config";
import { contentSchema, validateContent } from "../../domain/validation";
import type {
  TourContent,
  TourDraft,
  Publication,
  TourSummary,
} from "../../domain/tour";
const draftSchema = z.object({
  id: z.string(),
  revision: z.number(),
  content: contentSchema,
  updated_at: z.string(),
});
const publicationSchema = z.object({
  share_id: z.string(),
  revision: z.number(),
  content: contentSchema,
  published_at: z.string(),
});
const summarySchema = z.object({
  id: z.string(),
  title: z.string(),
  revision: z.number(),
  updated_at: z.string(),
  share_id: z.string().nullable(),
  published_draft_revision: z.number().nullable(),
  is_published: z.boolean(),
});
async function rpc(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw tourError(error);
  return data;
}
function draft(data: unknown): TourDraft {
  const d = draftSchema.parse(data);
  return {
    id: d.id,
    revision: d.revision,
    content: d.content,
    updatedAt: d.updated_at,
  };
}
function publication(data: unknown): Publication {
  const p = publicationSchema.parse(data);
  return {
    shareId: p.share_id,
    revision: p.revision,
    content: p.content,
    publishedAt: p.published_at,
  };
}
export async function listTours(): Promise<TourSummary[]> {
  return z
    .array(summarySchema)
    .parse(await rpc("list_tours"))
    .map((t) => ({
      id: t.id,
      title: t.title,
      revision: t.revision,
      updatedAt: t.updated_at,
      shareId: t.share_id,
      publishedDraftRevision: t.published_draft_revision,
      isPublished: t.is_published,
    }));
}
export async function createTour(id: string) {
  return draft(await rpc("create_tour", { p_id: id }));
}
export async function getDraft(id: string) {
  return draft(await rpc("get_draft", { p_id: id }));
}
export async function saveDraft(
  id: string,
  expectedRevision: number,
  content: TourContent,
) {
  if (validateContent(content, "draft").length)
    throw new Error("Check the fields before saving.");
  return draft(
    await rpc("save_tour", {
      p_id: id,
      p_expected_revision: expectedRevision,
      p_content: content,
    }),
  );
}
export async function publishTour(id: string, expectedRevision: number) {
  return publication(
    await rpc("publish_tour", {
      p_id: id,
      p_expected_revision: expectedRevision,
    }),
  );
}
export async function unpublishTour(id: string) {
  await rpc("unpublish_tour", { p_id: id });
}
export async function getPublicTour(
  shareId: string,
  signal?: AbortSignal,
): Promise<Publication | null> {
  if (!z.uuid().safeParse(shareId).success) return null;
  const config = readConfig();
  // Public reads never depend on an author's potentially expired session.
  const response = await fetch(
    config.supabaseUrl + "/rest/v1/rpc/get_public_tour",
    {
      method: "POST",
      signal,
      cache: "no-store",
      headers: {
        apikey: config.publishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_share_id: shareId }),
    },
  );
  if (!response.ok)
    throw new Error(
      "The tour could not be loaded. Check your connection and try again.",
    );
  const data = await response.json();
  return data === null ? null : publication(data);
}

export async function getAuthoringBundle(
  tourId: string,
): Promise<AuthoringBundle> {
  return authoringBundleSchema.parse(
    await rpc("get_authoring_bundle", { p_id: tourId }),
  );
}
export async function saveAuthoringBundle(
  tourId: string,
  expectedDraftRevision: number,
  expectedContextRevision: number,
  content: TourContent,
  context: AuthoringContext,
): Promise<AuthoringBundle> {
  if (validateContent(content, "draft").length)
    throw Error("Check the fields before saving.");
  return authoringBundleSchema.parse(
    await rpc("save_authoring_bundle", {
      p_id: tourId,
      p_expected_revision: expectedDraftRevision,
      p_expected_context_revision: expectedContextRevision,
      p_content: content,
      p_context: parseAuthoringContext(context),
    }),
  );
}
