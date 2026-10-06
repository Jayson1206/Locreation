import { it, expect } from "vitest";
import { fixture } from "../fixtures/tour";
import {
  draftReducer,
  initialDraftState,
} from "../../src/features/editor/draft-state";
const draft = {
  id: "tour",
  revision: 1,
  content: fixture(),
  updatedAt: "2026-10-06T00:00:00Z",
};
it("does not overwrite typing that happened during a save", () => {
  let state = draftReducer(initialDraftState, { type: "loaded", draft });
  const submitted = { ...draft.content, title: "Submitted" };
  state = draftReducer(state, { type: "edit", content: submitted });
  state = draftReducer(state, { type: "saving" });
  state = draftReducer(state, {
    type: "edit",
    content: { ...submitted, title: "Newer typing" },
  });
  state = draftReducer(state, {
    type: "saved",
    draft: { ...draft, content: submitted, revision: 2 },
    submitted,
  });
  expect(state.content?.title).toBe("Newer typing");
  expect(state.draft?.revision).toBe(2);
  expect(state.dirty).toBe(true);
});
it("keeps edits recoverable after conflicts or connection errors", () => {
  let state = draftReducer(initialDraftState, { type: "loaded", draft });
  state = draftReducer(state, {
    type: "edit",
    content: { ...draft.content, title: "Keep this" },
  });
  state = draftReducer(state, {
    type: "failed",
    message: "Changed elsewhere",
    conflict: true,
  });
  expect(state.content?.title).toBe("Keep this");
  expect(state.status).toBe("conflict");
  expect(state.dirty).toBe(true);
});
it("marks a successfully saved exact payload clean", () => {
  let state = draftReducer(initialDraftState, { type: "loaded", draft });
  const content = { ...draft.content, title: "Saved" };
  state = draftReducer(state, { type: "edit", content });
  state = draftReducer(state, {
    type: "saved",
    draft: { ...draft, content, revision: 2 },
    submitted: content,
  });
  expect(state.dirty).toBe(false);
});
