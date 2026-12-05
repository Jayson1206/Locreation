import type { TourContent } from "../../src/domain/tour";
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

it("tracks source-only edits independently from public draft changes", () => {
  const context = {
    brief: "Original brief",
    audience: "",
    learningGoal: "",
    durationMinutes: null,
    tone: "",
    checkpoints: {},
  };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft,
    context,
    contextRevision: 3,
  });
  state = draftReducer(state, {
    type: "context",
    context: { ...context, brief: "Updated private brief" },
  });
  expect(state.context.brief).toBe("Updated private brief");
  expect(state.contextDirty).toBe(true);
  expect(state.dirty).toBe(false);
});
it("does not overwrite private source typing made while an atomic save was in flight", () => {
  const context = {
    brief: "Original",
    audience: "",
    learningGoal: "",
    durationMinutes: null,
    tone: "",
    checkpoints: {},
  };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft,
    context,
    contextRevision: 3,
  });
  const submittedContext = { ...context, brief: "Submitted" };
  state = draftReducer(state, { type: "context", context: submittedContext });
  state = draftReducer(state, {
    type: "context",
    context: { ...context, brief: "Newer typing" },
  });
  state = draftReducer(state, {
    type: "saved",
    draft,
    submitted: draft.content,
    context: submittedContext,
    contextRevision: 4,
    submittedContext,
  });
  expect(state.context.brief).toBe("Newer typing");
  expect(state.contextRevision).toBe(4);
  expect(state.contextDirty).toBe(true);
});
it("prunes source selections when a checkpoint photo is removed without losing its notes", () => {
  const content: TourContent = structuredClone(draft.content),
    id = content.checkpoints[0].id;
  const photo = {
    assetId: "40000000-0000-4000-8000-000000000001",
    role: "location" as const,
    description: "Sign",
  };
  content.checkpoints[0].photos = [photo];
  const context = {
    brief: "",
    audience: "",
    learningGoal: "",
    durationMinutes: null,
    tone: "",
    checkpoints: {
      [id]: {
        placeLabel: "A sign",
        notes: "Keep this fact",
        aiPhotoIds: [photo.assetId],
      },
    },
  };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content },
    context,
    contextRevision: 1,
  });
  const removed = structuredClone(content);
  removed.checkpoints[0].photos = [];
  state = draftReducer(state, { type: "edit", content: removed });
  expect(state.context.checkpoints[id]).toEqual({
    placeLabel: "A sign",
    notes: "Keep this fact",
    aiPhotoIds: [],
  });
  expect(state.contextDirty).toBe(true);
});
it("Apply merges accepted fields while retaining only the text typed after submission", () => {
  const submitted = fixture();
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content: submitted },
  });
  state = draftReducer(state, {
    type: "edit",
    content: { ...submitted, title: "Newer manual title" },
  });
  const applied = {
    ...submitted,
    title: "AI title",
    introduction: "Accepted AI introduction",
  };
  state = draftReducer(state, {
    type: "applied",
    draft: { ...draft, revision: 2, content: applied },
    submitted,
  });
  expect(state.content?.title).toBe("Newer manual title");
  expect(state.content?.introduction).toBe("Accepted AI introduction");
  expect(state.content?.checkpoints).toEqual(submitted.checkpoints);
  expect(state.dirty).toBe(true);
});
it("an Apply receipt returning a newer current bundle safely includes later server checkpoints", () => {
  const before = fixture();
  const later = {
    ...before,
    checkpoints: [
      ...before.checkpoints,
      { ...before.checkpoints[0], id: "00000000-0000-4000-8000-000000000099" },
    ],
  };
  const state = draftReducer(
    draftReducer(initialDraftState, {
      type: "loaded",
      draft: { ...draft, content: before },
    }),
    {
      type: "applied",
      draft: { ...draft, revision: 3, content: later },
      submitted: before,
    },
  );
  expect(state.content).toEqual(later);
  expect(state.dirty).toBe(false);
});

it("Apply receipt preserves newer text in a checkpoint deleted by another tab as a conflict", () => {
  const before = fixture(),
    local = structuredClone(before);
  local.checkpoints[0].explanation =
    "Typing while Apply receipt retry is in flight";
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content: before },
  });
  state = draftReducer(state, { type: "edit", content: local });
  state = draftReducer(state, {
    type: "applied",
    submitted: before,
    draft: {
      ...draft,
      revision: 3,
      content: { ...before, checkpoints: before.checkpoints.slice(1) },
    },
  });
  expect(state.content?.checkpoints[0].explanation).toBe(
    local.checkpoints[0].explanation,
  );
  expect(state.dirty).toBe(true);
  expect(state.status).toBe("conflict");
  expect(state.baseRevision).toBe(1);
});
it("Apply receipt preserves private source typing for a checkpoint deleted remotely", () => {
  const before = fixture(),
    id = before.checkpoints[0].id;
  const context = {
    brief: "Original",
    audience: "",
    learningGoal: "",
    durationMinutes: null,
    tone: "",
    checkpoints: {
      [id]: { placeLabel: "Sign", notes: "Original notes", aiPhotoIds: [] },
    },
  };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content: before },
    context,
    contextRevision: 1,
  });
  state = draftReducer(state, {
    type: "context",
    context: {
      ...context,
      checkpoints: {
        [id]: { ...context.checkpoints[id], notes: "Keep this newer source" },
      },
    },
  });
  state = draftReducer(state, {
    type: "applied",
    submitted: before,
    submittedContext: context,
    draft: {
      ...draft,
      revision: 3,
      content: { ...before, checkpoints: before.checkpoints.slice(1) },
    },
    context: { ...context, checkpoints: {} },
    contextRevision: 2,
  });
  expect(state.context.checkpoints[id].notes).toBe("Keep this newer source");
  expect(state.contextDirty).toBe(true);
  expect(state.status).toBe("conflict");
  expect(state.baseContextRevision).toBe(1);
});
it("Apply receipt merges independent private source fields without overwriting newer server notes", () => {
  const before = fixture(),
    id = before.checkpoints[0].id;
  const context = {
    brief: "Original brief",
    audience: "Original audience",
    learningGoal: "",
    durationMinutes: null,
    tone: "",
    checkpoints: {
      [id]: {
        placeLabel: "Original label",
        notes: "Original notes",
        aiPhotoIds: [],
      },
    },
  };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content: before },
    context,
    contextRevision: 1,
  });
  state = draftReducer(state, {
    type: "context",
    context: {
      ...context,
      brief: "New local brief",
      checkpoints: {
        [id]: { ...context.checkpoints[id], placeLabel: "New local label" },
      },
    },
  });
  const server = {
    ...context,
    audience: "New server audience",
    checkpoints: {
      [id]: { ...context.checkpoints[id], notes: "New server notes" },
    },
  };
  state = draftReducer(state, {
    type: "applied",
    submitted: before,
    submittedContext: context,
    draft: { ...draft, revision: 3, content: before },
    context: server,
    contextRevision: 2,
  });
  expect(state.context.brief).toBe("New local brief");
  expect(state.context.audience).toBe("New server audience");
  expect(state.context.checkpoints[id].placeLabel).toBe("New local label");
  expect(state.context.checkpoints[id].notes).toBe("New server notes");
  expect(state.baseContextRevision).toBe(2);
  expect(state.status).toBe("ready");
  expect(state.contextDirty).toBe(true);
});
it("overlapping edits to the same private source field remain an explicit recoverable conflict", () => {
  const before = fixture(),
    context = {
      brief: "Original",
      audience: "",
      learningGoal: "",
      durationMinutes: null,
      tone: "",
      checkpoints: {},
    };
  let state = draftReducer(initialDraftState, {
    type: "loaded",
    draft: { ...draft, content: before },
    context,
    contextRevision: 1,
  });
  state = draftReducer(state, {
    type: "context",
    context: { ...context, brief: "New local brief" },
  });
  state = draftReducer(state, {
    type: "applied",
    submitted: before,
    submittedContext: context,
    draft: { ...draft, revision: 3, content: before },
    context: { ...context, brief: "New server brief" },
    contextRevision: 2,
  });
  expect(state.context.brief).toBe("New local brief");
  expect(state.status).toBe("conflict");
  expect(state.baseContextRevision).toBe(1);
});

for (const actionType of ["saved", "applied"] as const) {
  it(
    actionType +
      " clears the save status when the server only reorders source object keys",
    () => {
      const context = {
        brief: "Campus walk",
        audience: "",
        learningGoal: "",
        durationMinutes: null,
        tone: "",
        checkpoints: Object.fromEntries(
          draft.content.checkpoints.map((checkpoint, index) => [
            checkpoint.id,
            {
              placeLabel: checkpoint.title,
              notes: "Source " + index,
              aiPhotoIds: [],
            },
          ]),
        ),
      };
      let state = draftReducer(initialDraftState, {
        type: "loaded",
        draft,
        context,
        contextRevision: 1,
      });
      const returned = {
        ...context,
        checkpoints: Object.fromEntries(
          Object.entries(context.checkpoints).reverse(),
        ),
      };
      state = draftReducer(state, {
        type: actionType,
        submitted: draft.content,
        submittedContext: context,
        draft: { ...draft, revision: 2 },
        context: returned,
        contextRevision: 2,
      });
      expect(state.context).toEqual(context);
      expect(state.contextDirty).toBe(false);
      expect(state.dirty).toBe(false);
      expect(state.status).toBe("ready");
      const reordered = {
        ...draft.content,
        checkpoints: [...draft.content.checkpoints].reverse(),
      };
      state = draftReducer(state, { type: "edit", content: reordered });
      expect(state.dirty).toBe(true);
    },
  );
}
