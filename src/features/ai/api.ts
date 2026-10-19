import { z } from "zod";
import {
  aiProposalSchema,
  authoringBundleSchema,
  type AuthoringBundle,
  type AiProposal,
  type AiScope,
  type AiSelection,
} from "../../domain/authoring";
import { supabase } from "../../lib/supabase";
import { tourError } from "../../lib/errors";
const messages: Record<string, string> = {
  ai_not_configured:
    "AI development testing is not configured yet. You can keep authoring manually.",
  ai_development_only:
    "AI is currently available only to approved development test accounts.",
  ai_rate_limited:
    "The AI request allowance has been reached. Try later; your draft is safe.",
  ai_checkpoint_limit: "Use between 1 and 10 checkpoints for this AI request.",
  ai_photo_limit: "Choose no more than 10 photos for this AI request.",
  ai_image_byte_limit:
    "The selected photos exceed the AI image limit. Select fewer photos and try again.",
  ai_text_limit:
    "The combined AI source is too long. Shorten the brief or checkpoint text.",
  ai_brief_required: "Add an experience brief before generating.",
  ai_timeout:
    "The AI request took too long. Check the same request before starting another.",
  invalid_ai_output:
    "The AI reply was incomplete or invalid. Your draft has not changed.",
  ai_output_incomplete:
    "The AI reply was cut short. Your draft has not changed.",
  ai_refused:
    "The AI service could not provide suggestions for this source. Review it and try again.",
  sign_in_required: "Please sign in again before using AI.",
  generation_in_progress:
    "Another generation request is still running. Wait before starting a new one.",
  proposal_source_changed:
    "The saved source has changed. Generate a fresh proposal from the current draft.",
};
async function invoke(body: Record<string, unknown>, signal?: AbortSignal) {
  const { data, error } = await supabase.functions.invoke(
    "generate-experience",
    { body, signal },
  );
  if (error) {
    let code = "";
    if (error.context instanceof Response) {
      try {
        code = (await error.context.json()).error;
      } catch {
        /* Safe fallback. */
      }
    }
    throw Error(
      messages[code] ??
        "The AI request could not finish. Check your connection and retry the same request.",
    );
  }
  return data;
}
export async function getCapabilities(signal?: AbortSignal) {
  return z
    .object({ enabled: z.boolean() })
    .parse(await invoke({ action: "capabilities" }, signal));
}
export async function prepareGeneration(
  bundle: Pick<AuthoringBundle, "contextRevision"> & {
    draft: Pick<AuthoringBundle["draft"], "id" | "revision">;
  },
  scope: AiScope,
  proposalId: string | null,
  proposalVersion: number | null,
  preparationId: string,
  signal?: AbortSignal,
) {
  const result = z
    .object({
      requestId: z.uuid(),
      expiresAt: z.iso.datetime({ offset: true }),
    })
    .safeParse(
      await invoke(
        {
          action: "prepare",
          tourId: bundle.draft.id,
          draftRevision: bundle.draft.revision,
          contextRevision: bundle.contextRevision,
          proposalId,
          proposalVersion,
          preparationId,
          scope,
          testConsent: true,
        },
        signal,
      ),
    );
  if (!result.success)
    throw Error(
      "The AI request response was invalid. Your draft has not changed. Check the same request before trying again.",
    );
  return result.data;
}
const generationSchema = z.union([
  z.object({ status: z.literal("ready"), proposal: aiProposalSchema }),
  z.object({ status: z.literal("running") }),
  z.object({ status: z.literal("terminal"), code: z.string() }),
]);
export async function generateProposal(requestId: string, signal: AbortSignal) {
  return generationSchema.parse(
    await invoke({ action: "generate", requestId }, signal),
  );
}
async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw tourError(error);
  return data;
}
export async function getProposal(tourId: string) {
  return aiProposalSchema
    .nullable()
    .parse(await rpc("get_ai_proposal", { p_id: tourId }));
}
export async function applyProposal(
  tourId: string,
  proposal: AiProposal,
  selection: AiSelection,
  operationId: string,
) {
  return z
    .object({
      bundle: authoringBundleSchema,
      appliedRevision: z.number().int().positive(),
    })
    .parse(
      await rpc("apply_ai_proposal", {
        p_id: tourId,
        p_proposal_id: proposal.id,
        p_expected_proposal_version: proposal.version,
        p_expected_revision: proposal.draftRevision,
        p_expected_context_revision: proposal.contextRevision,
        p_operation_id: operationId,
        p_selection: selection,
      }),
    );
}
export async function dismissProposal(
  tourId: string,
  proposalId: string,
  expectedVersion: number,
) {
  await rpc("dismiss_ai_proposal", {
    p_id: tourId,
    p_proposal_id: proposalId,
    p_expected_version: expectedVersion,
  });
}
