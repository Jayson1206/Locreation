import { describe, expect, it } from "vitest";
import {
  parseAuthoringContext,
  validateProposal,
  applyProposalSelection,
} from "../../src/domain/authoring";
import { authoringFixture, proposalFixture } from "../fixtures/authoring";

describe("private authoring and reviewed text suggestions", () => {
  it("keeps optional source defaults separate from public content", () => {
    expect(parseAuthoringContext({ brief: "A fictional walk" })).toEqual({
      brief: "A fictional walk",
      audience: "",
      learningGoal: "",
      durationMinutes: null,
      tone: "",
      checkpoints: {},
    });
    expect(() => parseAuthoringContext({ brief: "x".repeat(4001) })).toThrow();
    expect(() =>
      parseAuthoringContext({ brief: "x", email: "private@example.test" }),
    ).toThrow();
  });
  it("rejects invalid source selections and lengths", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const photo = "40000000-0000-4000-8000-000000000001";
    expect(() =>
      parseAuthoringContext({
        checkpoints: {
          [id]: {
            placeLabel: "A sign",
            notes: "x".repeat(2001),
            aiPhotoIds: [],
          },
        },
      }),
    ).toThrow();
    expect(() =>
      parseAuthoringContext({
        checkpoints: {
          [id]: { placeLabel: "A sign", notes: "", aiPhotoIds: [photo, photo] },
        },
      }),
    ).toThrow();
    expect(() => parseAuthoringContext({ durationMinutes: 0 })).toThrow();
  });
  it("validates a complete whole proposal against the exact saved source", () => {
    const bundle = authoringFixture();
    expect(
      validateProposal(proposalFixture(bundle), bundle, { kind: "whole" })
        .suggestions,
    ).toHaveLength(18);
  });
  it("rejects missing, duplicate and foreign suggestion targets", () => {
    const bundle = authoringFixture(),
      proposal = proposalFixture(bundle);
    expect(() =>
      validateProposal(
        { ...proposal, suggestions: proposal.suggestions.slice(1) },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
    expect(() =>
      validateProposal(
        {
          ...proposal,
          suggestions: [...proposal.suggestions, proposal.suggestions[0]],
        },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
    expect(() =>
      validateProposal(
        {
          ...proposal,
          suggestions: proposal.suggestions.map((s, i) =>
            i === 2
              ? { ...s, checkpointId: "90000000-0000-4000-8000-000000000001" }
              : s,
          ),
        },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
  });
  it("accepts exactly a requested field scope and rejects extra fields", () => {
    const bundle = authoringFixture(),
      proposal = proposalFixture(bundle);
    const target = { checkpointId: null, field: "title" } as const;
    const scoped = { ...proposal, suggestions: [proposal.suggestions[0]] };
    expect(
      validateProposal(scoped, bundle, { kind: "fields", targets: [target] })
        .suggestions,
    ).toHaveLength(1);
    expect(() =>
      validateProposal(proposal, bundle, { kind: "fields", targets: [target] }),
    ).toThrow();
  });
  it("rejects stale sources, model-returned structural fields and long text", () => {
    const bundle = authoringFixture(),
      proposal = proposalFixture(bundle);
    expect(() =>
      validateProposal({ ...proposal, draftRevision: 6 }, bundle, {
        kind: "whole",
      }),
    ).toThrow();
    expect(() =>
      validateProposal({ ...proposal, contextRevision: 2 }, bundle, {
        kind: "whole",
      }),
    ).toThrow();
    expect(() =>
      validateProposal(
        { ...proposal, coordinates: { lat: 1, lng: 2 } },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
    expect(() =>
      validateProposal(
        {
          ...proposal,
          suggestions: proposal.suggestions.map((s, i) =>
            i === 0
              ? { ...s, assetId: "40000000-0000-4000-8000-000000000001" }
              : s,
          ),
        },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
    expect(() =>
      validateProposal(
        {
          ...proposal,
          suggestions: proposal.suggestions.map((s, i) =>
            i === 0 ? { ...s, value: "x".repeat(161) } : s,
          ),
        },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
  });
  it("applies only chosen edited text and preserves pins, photos, IDs and order", () => {
    const bundle = authoringFixture();
    bundle.draft.content.checkpoints[0].photos = [
      {
        assetId: "40000000-0000-4000-8000-000000000001",
        role: "location",
        description: "Author reference",
      },
    ];
    const original = structuredClone(bundle.draft.content),
      proposal = proposalFixture(bundle);
    const result = applyProposalSelection(bundle.draft.content, proposal, {
      accepted: [{ ...proposal.suggestions[0], value: "My reviewed title" }],
      acceptSuggestedOrder: false,
    });
    expect(result.title).toBe("My reviewed title");
    expect(result.introduction).toBe(original.introduction);
    expect(result.checkpoints).toEqual(original.checkpoints);
    expect(bundle.draft.content).toEqual(original);
  });
  it("accepts a separately selected permutation with original endpoints", () => {
    const bundle = authoringFixture(),
      proposal = proposalFixture(bundle);
    proposal.suggestedOrder = [
      bundle.draft.content.checkpoints[0].id,
      bundle.draft.content.checkpoints[2].id,
      bundle.draft.content.checkpoints[1].id,
      bundle.draft.content.checkpoints[3].id,
    ];
    expect(
      applyProposalSelection(bundle.draft.content, proposal, {
        accepted: [],
        acceptSuggestedOrder: false,
      }).checkpoints.map((c) => c.title),
    ).toEqual(["Checkpoint 1", "Checkpoint 2", "Checkpoint 3", "Finish"]);
    expect(
      applyProposalSelection(bundle.draft.content, proposal, {
        accepted: [],
        acceptSuggestedOrder: true,
      }).checkpoints.map((c) => c.title),
    ).toEqual(["Checkpoint 1", "Checkpoint 3", "Checkpoint 2", "Finish"]);
    expect(() =>
      validateProposal(
        {
          ...proposal,
          suggestedOrder: [...proposal.suggestedOrder!].reverse(),
        },
        bundle,
        { kind: "whole" },
      ),
    ).toThrow();
  });
  it("rejects edits to unknown targets, duplicate selections and invalid edited lengths", () => {
    const bundle = authoringFixture(),
      proposal = proposalFixture(bundle);
    expect(() =>
      applyProposalSelection(bundle.draft.content, proposal, {
        accepted: [
          { checkpointId: null, field: "title", value: "x".repeat(161) },
        ],
        acceptSuggestedOrder: false,
      }),
    ).toThrow();
    expect(() =>
      applyProposalSelection(bundle.draft.content, proposal, {
        accepted: [proposal.suggestions[0], proposal.suggestions[0]],
        acceptSuggestedOrder: false,
      }),
    ).toThrow();
    expect(() =>
      applyProposalSelection(
        bundle.draft.content,
        { ...proposal, suggestions: [proposal.suggestions[0]] },
        { accepted: [proposal.suggestions[1]], acceptSuggestedOrder: false },
      ),
    ).toThrow();
    expect(() =>
      applyProposalSelection(bundle.draft.content, proposal, {
        accepted: [],
        acceptSuggestedOrder: true,
      }),
    ).toThrow();
  });
});
