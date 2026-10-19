import { fixture } from "./tour";
import type {
  AiProposal,
  AuthoringBundle,
  TextSuggestion,
} from "../../src/domain/authoring";

export function authoringFixture(): AuthoringBundle {
  const content = fixture();
  content.checkpoints.push({
    ...content.checkpoints[0],
    id: "00000000-0000-4000-8000-000000000004",
    title: "Finish",
  });
  return {
    draft: {
      id: "10000000-0000-4000-8000-000000000001",
      revision: 7,
      updatedAt: "2026-10-19T12:00:00Z",
      content,
    },
    contextRevision: 3,
    context: {
      brief: "Create an observation walk around these fictional signs.",
      audience: "Adults",
      learningGoal: "Notice visible details",
      durationMinutes: 30,
      tone: "Clear",
      checkpoints: {},
    },
  };
}
export function proposalFixture(bundle = authoringFixture()): AiProposal {
  const suggestions: TextSuggestion[] = [
    { checkpointId: null, field: "title", value: "An observation walk" },
    {
      checkpointId: null,
      field: "introduction",
      value: "Explore the supplied fictional checkpoints.",
    },
  ];
  for (const checkpoint of bundle.draft.content.checkpoints) {
    suggestions.push(
      {
        checkpointId: checkpoint.id,
        field: "title",
        value: "Observe " + checkpoint.title,
      },
      {
        checkpointId: checkpoint.id,
        field: "locationDescription",
        value: "Find the sign shown by the author.",
      },
      {
        checkpointId: checkpoint.id,
        field: "explanation",
        value: "Look closely at the visible details.",
      },
      {
        checkpointId: checkpoint.id,
        field: "activityPrompt",
        value: "Describe two details you can see.",
      },
    );
  }
  return {
    id: "20000000-0000-4000-8000-000000000001",
    version: 1,
    requestId: "30000000-0000-4000-8000-000000000001",
    draftRevision: 7,
    contextRevision: 3,
    inputFingerprint: "a".repeat(64),
    model: "test-model",
    promptVersion: "experience-v1",
    suggestions,
    suggestedOrder: null,
    questions: ["Please check factual details before publication."],
  };
}
