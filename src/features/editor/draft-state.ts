import type { PhotoRef, TourContent, TourDraft } from "../../domain/tour";
import {
  parseAuthoringContext,
  pruneAuthoringContext,
  type AuthoringContext,
} from "../../domain/authoring";
import {
  coordinateInputs,
  parsedCoordinates,
  type CoordinateInputs,
  type CoordinateInput,
} from "./coordinates";
export type DraftState = {
  ownerKey: string | null;
  draft: TourDraft | null;
  content: TourContent | null;
  inputs: CoordinateInputs;
  baseRevision: number | null;
  context: AuthoringContext;
  savedContext: AuthoringContext;
  contextRevision: number;
  baseContextRevision: number;
  dirty: boolean;
  contextDirty: boolean;
  status: "loading" | "ready" | "saving" | "conflict" | "error";
  message: string | null;
};
export type DraftAction =
  | {
      type: "loaded";
      ownerKey?: string;
      draft: TourDraft;
      context?: AuthoringContext;
      contextRevision?: number;
    }
  | {
      type: "restored";
      content: TourContent;
      baseRevision: number;
      inputs?: CoordinateInputs;
      context?: AuthoringContext;
      baseContextRevision?: number;
    }
  | { type: "edit"; content: TourContent }
  | { type: "context"; context: AuthoringContext }
  | { type: "photo"; id: string; photo: PhotoRef }
  | { type: "coordinates"; id: string; input: CoordinateInput }
  | { type: "saving" }
  | {
      type: "saved" | "applied";
      draft: TourDraft;
      submitted: TourContent;
      submittedInputs?: CoordinateInputs;
      context?: AuthoringContext;
      contextRevision?: number;
      submittedContext?: AuthoringContext;
    }
  | { type: "failed"; message: string; conflict?: boolean }
  | { type: "loading"; ownerKey?: string };
const emptyContext = parseAuthoringContext({});
export const initialDraftState: DraftState = {
  ownerKey: null,
  draft: null,
  content: null,
  inputs: {},
  baseRevision: null,
  context: emptyContext,
  savedContext: emptyContext,
  contextRevision: 0,
  baseContextRevision: 0,
  dirty: false,
  contextDirty: false,
  status: "loading",
  message: null,
};
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  )
    return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => same(value, b[index]))
    );
  }
  // JSON objects can return with reordered keys; checkpoint and photo arrays keep their order.
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => Object.hasOwn(right, key) && same(left[key], right[key]),
    )
  );
}
function dirty(
  content: TourContent | null,
  inputs: CoordinateInputs,
  draft: TourDraft | null,
) {
  return (
    !same(content, draft?.content) ||
    !same(inputs, draft ? coordinateInputs(draft.content) : {})
  );
}

function mergeContext(
  base: AuthoringContext,
  local: AuthoringContext,
  server: AuthoringContext,
): { context: AuthoringContext; conflict: boolean } {
  let conflict = false;
  const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  function merge(before: unknown, current: unknown, saved: unknown): unknown {
    if (same(current, before)) return saved;
    if (same(saved, before) || same(current, saved)) return current;
    if (
      record(current) &&
      record(saved) &&
      (record(before) || before === undefined)
    ) {
      const keys = new Set([
        ...Object.keys(record(before) ? before : {}),
        ...Object.keys(current),
        ...Object.keys(saved),
      ]);
      return Object.fromEntries(
        [...keys]
          .map((key) => [
            key,
            merge(
              record(before) ? before[key] : undefined,
              current[key],
              saved[key],
            ),
          ])
          .filter(([, value]) => value !== undefined),
      );
    }
    conflict = true;
    return current;
  }
  return { context: merge(base, local, server) as AuthoringContext, conflict };
}
function keepConflict(
  state: DraftState,
  action: {
    draft: TourDraft;
    context?: AuthoringContext;
    contextRevision?: number;
  },
): DraftState {
  const savedContext = action.context ?? state.savedContext;
  return {
    ...state,
    draft: action.draft,
    savedContext,
    contextRevision: action.contextRevision ?? state.contextRevision,
    dirty: dirty(state.content, state.inputs, action.draft),
    contextDirty: !same(state.context, savedContext),
    status: "conflict",
    message:
      "Another tab changed content that overlaps your newer edits. Your edits are kept here. Copy them before reloading the latest saved version.",
  };
}

export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case "loading":
      return { ...initialDraftState, ownerKey: action.ownerKey ?? null };
    case "loaded": {
      const context = action.context ?? emptyContext,
        contextRevision = action.contextRevision ?? 0;
      return {
        ownerKey: action.ownerKey ?? null,
        draft: action.draft,
        content: action.draft.content,
        inputs: coordinateInputs(action.draft.content),
        baseRevision: action.draft.revision,
        context,
        savedContext: context,
        contextRevision,
        baseContextRevision: contextRevision,
        dirty: false,
        contextDirty: false,
        status: "ready",
        message: null,
      };
    }
    case "restored": {
      const defaults = coordinateInputs(action.content);
      const inputs = Object.fromEntries(
        Object.keys(defaults).map((id) => [
          id,
          action.inputs?.[id] ?? defaults[id],
        ]),
      );
      const changed = dirty(action.content, inputs, state.draft);
      const context = pruneAuthoringContext(
          action.context ?? state.context,
          action.content,
        ),
        contextDirty = !same(context, state.savedContext);
      const baseContextRevision = contextDirty
        ? (action.baseContextRevision ?? state.contextRevision)
        : state.contextRevision;
      const conflict =
        (changed && action.baseRevision !== state.draft?.revision) ||
        (contextDirty && baseContextRevision !== state.contextRevision);
      return {
        ...state,
        content: action.content,
        inputs,
        baseRevision: action.baseRevision,
        context,
        contextDirty,
        baseContextRevision,
        dirty: changed,
        status: conflict ? "conflict" : "ready",
        message: conflict
          ? "Recovered edits are based on an older draft or source. Copy them before reloading the latest saved version."
          : null,
      };
    }
    case "edit": {
      const defaults = coordinateInputs(action.content);
      const inputs = Object.fromEntries(
        Object.keys(defaults).map((id) => [
          id,
          state.inputs[id] ?? defaults[id],
        ]),
      );
      const context = pruneAuthoringContext(state.context, action.content);
      return {
        ...state,
        content: action.content,
        inputs,
        context,
        contextDirty: !same(context, state.savedContext),
        dirty: dirty(action.content, inputs, state.draft),
        message: state.status === "conflict" ? state.message : null,
      };
    }
    case "context": {
      const context = state.content
        ? pruneAuthoringContext(action.context, state.content)
        : action.context;
      return {
        ...state,
        context,
        contextDirty: !same(context, state.savedContext),
        message: state.status === "conflict" ? state.message : null,
      };
    }
    case "photo": {
      if (!state.content) return state;
      const checkpoint = state.content.checkpoints.find(
        (c) => c.id === action.id,
      );
      if (
        !checkpoint ||
        checkpoint.photos.length >= 5 ||
        checkpoint.photos.some((p) => p.assetId === action.photo.assetId)
      )
        return state;
      const content = {
        ...state.content,
        checkpoints: state.content.checkpoints.map((c) =>
          c.id === action.id
            ? { ...c, photos: [...c.photos, action.photo] }
            : c,
        ),
      };
      return {
        ...state,
        content,
        dirty: dirty(content, state.inputs, state.draft),
        message: state.status === "conflict" ? state.message : null,
      };
    }
    case "coordinates": {
      if (!state.content) return state;
      const inputs = { ...state.inputs, [action.id]: action.input };
      const content = {
        ...state.content,
        checkpoints: state.content.checkpoints.map((c) =>
          c.id === action.id
            ? { ...c, coordinates: parsedCoordinates(action.input) }
            : c,
        ),
      };
      return {
        ...state,
        content,
        inputs,
        dirty: dirty(content, inputs, state.draft),
        message: state.status === "conflict" ? state.message : null,
      };
    }
    case "saving":
      return { ...state, status: "saving", message: null };
    case "applied": {
      if (!state.content) return state;
      const before = action.submitted,
        applied = action.draft.content;
      const current = state.content;
      const baseIds = before.checkpoints.map((item) => item.id),
        localIds = current.checkpoints.map((item) => item.id),
        serverIds = applied.checkpoints.map((item) => item.id),
        baseInputs = coordinateInputs(before);
      const removedEdited = current.checkpoints.some((checkpoint) => {
        const base = before.checkpoints.find(
          (item) => item.id === checkpoint.id,
        );
        if (!base || serverIds.includes(checkpoint.id)) return false;
        return (
          !same(checkpoint, base) ||
          !same(state.inputs[checkpoint.id], baseInputs[checkpoint.id]) ||
          !same(
            state.context.checkpoints[checkpoint.id],
            (action.submittedContext ?? state.savedContext).checkpoints[
              checkpoint.id
            ],
          )
        );
      });
      if (
        removedEdited ||
        (!same(localIds, baseIds) &&
          !same(serverIds, baseIds) &&
          !same(localIds, serverIds))
      )
        return keepConflict(state, action);

      const fields = [
        "title",
        "locationDescription",
        "explanation",
        "activityPrompt",
      ] as const;
      const checkpoints = current.checkpoints.map((checkpoint) => {
        const base = before.checkpoints.find(
          (item) => item.id === checkpoint.id,
        );
        const result = applied.checkpoints.find(
          (item) => item.id === checkpoint.id,
        );
        if (!base || !result) return checkpoint;
        const merged = {
          ...checkpoint,
          coordinates: same(checkpoint.coordinates, base.coordinates)
            ? result.coordinates
            : checkpoint.coordinates,
          photos: same(checkpoint.photos, base.photos)
            ? result.photos
            : checkpoint.photos,
        };
        for (const field of fields)
          if (checkpoint[field] === base[field]) merged[field] = result[field];
        return merged;
      });
      const sameOrder = same(
        current.checkpoints.map((item) => item.id),
        before.checkpoints.map((item) => item.id),
      );
      const content = {
        ...current,
        title: current.title === before.title ? applied.title : current.title,
        introduction:
          current.introduction === before.introduction
            ? applied.introduction
            : current.introduction,
        checkpoints: sameOrder
          ? applied.checkpoints.map(
              (item) =>
                checkpoints.find((checkpoint) => checkpoint.id === item.id) ??
                item,
            )
          : checkpoints,
      };
      const inputs = coordinateInputs(content),
        beforeInputs = coordinateInputs(before);
      for (const [id, input] of Object.entries(state.inputs))
        if (inputs[id] && !same(input, beforeInputs[id])) inputs[id] = input;
      return draftReducer(
        { ...state, content, inputs },
        {
          ...action,
          type: "saved",
          submitted: before,
        },
      );
    }
    case "saved": {
      const unchanged =
        same(state.content, action.submitted) &&
        same(
          state.inputs,
          action.submittedInputs ?? coordinateInputs(action.submitted),
        );
      const content = unchanged ? action.draft.content : state.content;
      const inputs = unchanged
        ? coordinateInputs(action.draft.content)
        : state.inputs;
      const savedContext = action.context ?? state.savedContext;
      const mergedContext = mergeContext(
        action.submittedContext ?? state.context,
        state.context,
        savedContext,
      );
      if (mergedContext.conflict) return keepConflict(state, action);
      const currentContext = mergedContext.context;
      const context = content
        ? pruneAuthoringContext(currentContext, content)
        : currentContext;
      const contextRevision = action.contextRevision ?? state.contextRevision;
      return {
        ...state,
        draft: action.draft,
        content,
        inputs,
        baseRevision: action.draft.revision,
        context,
        savedContext,
        contextRevision,
        baseContextRevision: contextRevision,
        contextDirty: !same(context, savedContext),
        dirty: dirty(content, inputs, action.draft),
        status: "ready",
        message: "Draft saved.",
      };
    }
    case "failed":
      return {
        ...state,
        status: action.conflict ? "conflict" : "error",
        message: action.message,
      };
  }
}
