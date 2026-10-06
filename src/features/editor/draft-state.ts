import type { TourContent, TourDraft } from "../../domain/tour";
export type DraftState = {
  draft: TourDraft | null;
  content: TourContent | null;
  dirty: boolean;
  status: "loading" | "ready" | "saving" | "conflict" | "error";
  message: string | null;
};
export type DraftAction =
  | { type: "loaded"; draft: TourDraft }
  | { type: "edit"; content: TourContent }
  | { type: "saving" }
  | { type: "saved"; draft: TourDraft; submitted: TourContent }
  | { type: "failed"; message: string; conflict?: boolean };
export const initialDraftState: DraftState = {
  draft: null,
  content: null,
  dirty: false,
  status: "loading",
  message: null,
};
export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case "loaded":
      return {
        draft: action.draft,
        content: action.draft.content,
        dirty: false,
        status: "ready",
        message: null,
      };
    case "edit":
      return {
        ...state,
        content: action.content,
        dirty:
          JSON.stringify(action.content) !==
          JSON.stringify(state.draft?.content),
        message: state.status === "conflict" ? state.message : null,
      };
    case "saving":
      return { ...state, status: "saving", message: null };
    case "saved": {
      const unchanged =
        JSON.stringify(state.content) === JSON.stringify(action.submitted);
      const content = unchanged ? action.draft.content : state.content;
      return {
        ...state,
        draft: action.draft,
        content,
        dirty: JSON.stringify(content) !== JSON.stringify(action.draft.content),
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
