import { z } from "zod";
import type { TourContent, TourDraft } from "./tour.ts";
import { contentSchema } from "./validation.ts";

const unique = (items: string[]) => new Set(items).size === items.length;
const sourceCheckpointSchema = z
  .object({
    placeLabel: z.string().max(160).default(""),
    notes: z.string().max(2000).default(""),
    aiPhotoIds: z
      .array(z.uuid())
      .max(5)
      .refine(unique, "Choose each photo once.")
      .default([]),
  })
  .strict();
export const authoringContextSchema = z
  .object({
    brief: z.string().max(4000).default(""),
    audience: z.string().max(200).default(""),
    learningGoal: z.string().max(1000).default(""),
    durationMinutes: z.number().int().min(1).max(1440).nullable().default(null),
    tone: z.string().max(200).default(""),
    checkpoints: z.record(z.uuid(), sourceCheckpointSchema).default({}),
  })
  .strict()
  .refine(
    (value) => Object.keys(value.checkpoints).length <= 100,
    "Use no more than 100 checkpoint sources.",
  );
export type AuthoringContext = z.infer<typeof authoringContextSchema>;
export type AuthoringBundle = {
  draft: TourDraft;
  context: AuthoringContext;
  contextRevision: number;
};

const tourTarget = z
  .object({ checkpointId: z.null(), field: z.enum(["title", "introduction"]) })
  .strict();
const checkpointTarget = z
  .object({
    checkpointId: z.uuid(),
    field: z.enum([
      "title",
      "locationDescription",
      "explanation",
      "activityPrompt",
    ]),
  })
  .strict();
export const suggestionTargetSchema = z.union([tourTarget, checkpointTarget]);
export type SuggestionTarget = z.infer<typeof suggestionTargetSchema>;
export const textSuggestionSchema = z
  .union([
    tourTarget.extend({ value: z.string() }),
    checkpointTarget.extend({ value: z.string() }),
  ])
  .superRefine((suggestion, ctx) => {
    const limits = {
      title: 160,
      introduction: 2000,
      locationDescription: 2000,
      explanation: 6000,
      activityPrompt: 2000,
    };
    if (suggestion.value.length > limits[suggestion.field])
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "The suggestion exceeds this field's length limit.",
      });
  });
export type TextSuggestion = z.infer<typeof textSuggestionSchema>;
export const aiScopeSchema = z.union([
  z.object({ kind: z.literal("whole") }).strict(),
  z
    .object({
      kind: z.literal("fields"),
      targets: z.array(suggestionTargetSchema).min(1).max(402),
    })
    .strict(),
]);
export type AiScope = z.infer<typeof aiScopeSchema>;
export const aiProposalSchema = z
  .object({
    id: z.uuid(),
    version: z.number().int().positive(),
    requestId: z.uuid(),
    draftRevision: z.number().int().positive(),
    contextRevision: z.number().int().nonnegative(),
    inputFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    model: z.string().min(1).max(100),
    promptVersion: z.string().min(1).max(80),
    suggestions: z.array(textSuggestionSchema).max(402),
    suggestedOrder: z.array(z.uuid()).max(100).nullable(),
    questions: z.array(z.string().max(1000)).max(20),
  })
  .strict();
export type AiProposal = z.infer<typeof aiProposalSchema>;
export const aiSelectionSchema = z
  .object({
    accepted: z.array(textSuggestionSchema).max(402),
    acceptSuggestedOrder: z.boolean(),
  })
  .strict();
export type AiSelection = z.infer<typeof aiSelectionSchema>;

export function parseAuthoringContext(value: unknown): AuthoringContext {
  return authoringContextSchema.parse(value);
}
export function suggestionKey(target: SuggestionTarget): string {
  return (target.checkpointId ?? "tour") + ":" + target.field;
}
export function targetsForScope(
  content: TourContent,
  input: AiScope,
): SuggestionTarget[] {
  const scope = aiScopeSchema.parse(input);
  const all: SuggestionTarget[] = [
    { checkpointId: null, field: "title" },
    { checkpointId: null, field: "introduction" },
  ];
  for (const checkpoint of content.checkpoints) {
    for (const field of [
      "title",
      "locationDescription",
      "explanation",
      "activityPrompt",
    ] as const)
      all.push({ checkpointId: checkpoint.id, field });
  }
  if (scope.kind === "whole") return all;
  const keys = new Set(all.map(suggestionKey));
  const requested = scope.targets.map(suggestionKey);
  if (!unique(requested) || requested.some((key) => !keys.has(key)))
    throw Error("invalid_suggestion_scope");
  return scope.targets;
}
function checkOrder(content: TourContent, order: string[] | null): void {
  if (!order) return;
  const ids = content.checkpoints.map((checkpoint) => checkpoint.id);
  if (
    order.length !== ids.length ||
    !unique(order) ||
    order.some((id) => !ids.includes(id)) ||
    order[0] !== ids[0] ||
    order.at(-1) !== ids.at(-1)
  )
    throw Error("invalid_suggested_order");
}
export function validateProposal(
  value: unknown,
  bundle: AuthoringBundle,
  scope: AiScope,
): AiProposal {
  const proposal = aiProposalSchema.parse(value);
  if (
    proposal.draftRevision !== bundle.draft.revision ||
    proposal.contextRevision !== bundle.contextRevision
  )
    throw Error("proposal_source_changed");
  const expected = targetsForScope(bundle.draft.content, scope).map(
    suggestionKey,
  );
  const actual = proposal.suggestions.map(suggestionKey);
  const keys = new Set(expected);
  if (
    actual.length !== expected.length ||
    !unique(actual) ||
    actual.some((key) => !keys.has(key))
  )
    throw Error("incomplete_or_invalid_proposal");
  checkOrder(bundle.draft.content, proposal.suggestedOrder);
  return proposal;
}
export function applyProposalSelection(
  content: TourContent,
  rawProposal: AiProposal,
  input: AiSelection,
): TourContent {
  const result = contentSchema.parse(content);
  const proposal = aiProposalSchema.parse(rawProposal);
  const selection = aiSelectionSchema.parse(input);
  const valid = new Set(
    targetsForScope(result, { kind: "whole" }).map(suggestionKey),
  );
  const available = proposal.suggestions.map(suggestionKey);
  const selected = selection.accepted.map(suggestionKey);
  if (
    !unique(available) ||
    !unique(selected) ||
    available.some((key) => !valid.has(key)) ||
    selected.some((key) => !available.includes(key))
  )
    throw Error("invalid_proposal_selection");
  checkOrder(result, proposal.suggestedOrder);
  for (const suggestion of selection.accepted) {
    if (suggestion.checkpointId === null) {
      result[suggestion.field] = suggestion.value;
    } else {
      const checkpoint = result.checkpoints.find(
        (item) => item.id === suggestion.checkpointId,
      );
      if (!checkpoint) throw Error("invalid_proposal_selection");
      checkpoint[suggestion.field] = suggestion.value;
    }
  }
  if (selection.acceptSuggestedOrder) {
    if (!proposal.suggestedOrder) throw Error("no_suggested_order");
    const byId = new Map(
      result.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]),
    );
    result.checkpoints = proposal.suggestedOrder.map((id) => byId.get(id)!);
  }
  return result;
}

export const authoringBundleSchema = z
  .object({
    draft: z
      .object({
        id: z.string(),
        revision: z.number().int().positive(),
        content: contentSchema,
        updatedAt: z.string(),
      })
      .strict(),
    context: authoringContextSchema,
    contextRevision: z.number().int().nonnegative(),
  })
  .strict();
export function pruneAuthoringContext(
  context: AuthoringContext,
  content: TourContent,
): AuthoringContext {
  return {
    ...context,
    checkpoints: Object.fromEntries(
      content.checkpoints.flatMap((checkpoint) => {
        const source = context.checkpoints[checkpoint.id];
        if (!source) return [];
        const photos = new Set(checkpoint.photos.map((photo) => photo.assetId));
        return [
          [
            checkpoint.id,
            {
              ...source,
              aiPhotoIds: source.aiPhotoIds.filter((id) => photos.has(id)),
            },
          ],
        ];
      }),
    ),
  };
}
