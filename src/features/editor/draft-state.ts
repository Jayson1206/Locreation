import type { PhotoRef, TourContent, TourDraft } from "../../domain/tour";
import {
  coordinateInputs,
  parsedCoordinates,
  type CoordinateInputs,
  type CoordinateInput,
} from "./coordinates";
export type DraftState = {
  draft: TourDraft | null;
  content: TourContent | null;
  inputs: CoordinateInputs;
  baseRevision: number | null;
  dirty: boolean;
  status: "loading" | "ready" | "saving" | "conflict" | "error";
  message: string | null;
};
export type DraftAction =
  | { type: "loaded"; draft: TourDraft }
  | {
      type: "restored";
      content: TourContent;
      baseRevision: number;
      inputs?: CoordinateInputs;
    }
  | { type: "edit"; content: TourContent }
  | { type: "photo"; id: string; photo: PhotoRef }
  | { type: "coordinates"; id: string; input: CoordinateInput }
  | { type: "saving" }
  | {
      type: "saved";
      draft: TourDraft;
      submitted: TourContent;
      submittedInputs?: CoordinateInputs;
    }
  | { type: "failed"; message: string; conflict?: boolean }
  | { type: "loading" };
export const initialDraftState: DraftState = {
  draft: null,
  content: null,
  inputs: {},
  baseRevision: null,
  dirty: false,
  status: "loading",
  message: null,
};
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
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
export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case "loading":
      return initialDraftState;
    case "loaded":
      return {
        draft: action.draft,
        content: action.draft.content,
        inputs: coordinateInputs(action.draft.content),
        baseRevision: action.draft.revision,
        dirty: false,
        status: "ready",
        message: null,
      };
    case "restored": {
      const defaults = coordinateInputs(action.content);
      const inputs = Object.fromEntries(
        Object.keys(defaults).map((id) => [
          id,
          action.inputs?.[id] ?? defaults[id],
        ]),
      );
      const changed = dirty(action.content, inputs, state.draft),
        conflict = changed && action.baseRevision !== state.draft?.revision;
      return {
        ...state,
        content: action.content,
        inputs,
        baseRevision: action.baseRevision,
        dirty: changed,
        status: conflict ? "conflict" : "ready",
        message: conflict
          ? "Recovered edits are based on an older draft. Copy them before reloading the latest saved version."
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
      return {
        ...state,
        content: action.content,
        inputs,
        dirty: dirty(action.content, inputs, state.draft),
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
    case "saved": {
      const unchanged =
        same(state.content, action.submitted) &&
        same(
          state.inputs,
          action.submittedInputs ?? coordinateInputs(action.submitted),
        );
      const content = unchanged ? action.draft.content : state.content,
        inputs = unchanged
          ? coordinateInputs(action.draft.content)
          : state.inputs;
      return {
        ...state,
        draft: action.draft,
        content,
        inputs,
        baseRevision: action.draft.revision,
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
