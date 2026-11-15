import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { authoringFixture, proposalFixture } from "../fixtures/authoring";
import { initialDraftState } from "../../src/features/editor/draft-state";
import { useAiAuthoring } from "../../src/features/ai/useAiAuthoring";
import {
  AiAuthoringPanel,
  AiProposalReview,
} from "../../src/features/ai/AiProposalReview";
import type { useDraft } from "../../src/features/editor/useDraft";
const api = vi.hoisted(() => ({
  getCapabilities: vi.fn(),
  getProposal: vi.fn(),
  prepareGeneration: vi.fn(),
  generateProposal: vi.fn(),
  applyProposal: vi.fn(),
  dismissProposal: vi.fn(),
}));
vi.mock("../../src/features/ai/api", () => api);
function draftFixture() {
  const bundle = authoringFixture();
  return {
    ...initialDraftState,
    ownerKey: "tour:recovery:author:" + bundle.draft.id,
    draft: bundle.draft,
    content: bundle.draft.content,
    context: bundle.context,
    savedContext: bundle.context,
    contextRevision: bundle.contextRevision,
    status: "ready",
    updateContent: vi.fn(),
    updateContext: vi.fn(),
    acceptAppliedBundle: vi.fn(),
    updateCoordinates: vi.fn(),
    appendPhoto: vi.fn(),
    save: vi.fn().mockResolvedValue(bundle),
    reload: vi.fn(),
    downloadRecovery: vi.fn(),
    recoveryWarning: null,
  } as ReturnType<typeof useDraft>;
}
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  api.getCapabilities.mockResolvedValue({ enabled: true });
  api.getProposal.mockResolvedValue(null);
  api.prepareGeneration.mockResolvedValue({
    requestId: proposalFixture().requestId,
    expiresAt: "2026-10-20T12:00:00Z",
  });
  api.generateProposal.mockResolvedValue({
    status: "ready",
    proposal: proposalFixture(),
  });
  api.applyProposal.mockResolvedValue({
    bundle: authoringFixture(),
    appliedRevision: 8,
  });
});
it("save and generate binds the returned saved bundle, then Apply uses explicit selection without publishing", async () => {
  const draft = draftFixture(),
    saved = { ...authoringFixture(), contextRevision: 4 };
  draft.save = vi.fn().mockResolvedValue(saved);
  api.generateProposal.mockResolvedValue({
    status: "ready",
    proposal: { ...proposalFixture(), contextRevision: 4 },
  });
  const hook = renderHook(() => useAiAuthoring(draft, false));
  await waitFor(() => expect(hook.result.current.enabled).toBe(true));
  await act(async () => {
    await hook.result.current.generate({ kind: "whole" });
  });
  expect(api.prepareGeneration.mock.calls[0][0]).toEqual(saved);
  draft.contextRevision = 4;
  hook.rerender();
  const selection = {
    accepted: [
      { checkpointId: null, field: "title" as const, value: "My edited title" },
    ],
    acceptSuggestedOrder: false,
  };
  await act(async () => {
    await hook.result.current.apply(selection);
  });
  expect(api.applyProposal).toHaveBeenCalledWith(
    saved.draft.id,
    expect.anything(),
    selection,
    expect.any(String),
  );
  expect(draft.acceptAppliedBundle).toHaveBeenCalledOnce();
  expect(hook.result.current.proposal).toBe(null);
});
it("an invalid save or an upload prevents a generation request", async () => {
  const draft = draftFixture();
  draft.save = vi.fn().mockResolvedValue(null);
  const hook = renderHook(() => useAiAuthoring(draft, false));
  await waitFor(() => expect(hook.result.current.enabled).toBe(true));
  await act(async () => {
    await hook.result.current.generate({ kind: "whole" });
  });
  expect(api.prepareGeneration).not.toHaveBeenCalled();
  hook.unmount();
  const uploading = renderHook(() => useAiAuthoring(draft, true));
  await waitFor(() => expect(uploading.result.current.enabled).toBe(true));
  await act(async () => {
    await uploading.result.current.generate({ kind: "whole" });
  });
  expect(draft.save).toHaveBeenCalledOnce();
});
it("cancellation ignores late generation and retry reuses the same issued request", async () => {
  let finish!: (value: unknown) => void;
  api.generateProposal.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const hook = renderHook(() => useAiAuthoring(draftFixture(), false));
  await waitFor(() => expect(hook.result.current.enabled).toBe(true));
  let pending!: Promise<void>;
  act(() => {
    pending = hook.result.current.generate({ kind: "whole" });
  });
  await waitFor(() => expect(api.generateProposal).toHaveBeenCalledOnce());
  act(() => hook.result.current.cancel());
  await act(async () => {
    finish({ status: "ready", proposal: proposalFixture() });
    await pending;
  });
  expect(hook.result.current.proposal).toBe(null);
  await act(async () => {
    await hook.result.current.retry();
  });
  expect(api.prepareGeneration).toHaveBeenCalledOnce();
  expect(api.generateProposal.mock.calls.map((call) => call[0])).toEqual([
    proposalFixture().requestId,
    proposalFixture().requestId,
  ]);
});
it("unsaved source changes make a restored proposal stale and block Apply", async () => {
  api.getProposal.mockResolvedValue(proposalFixture());
  const draft = draftFixture();
  const hook = renderHook(
    ({ dirty }) => useAiAuthoring({ ...draft, contextDirty: dirty }, false),
    { initialProps: { dirty: false } },
  );
  await waitFor(() => expect(hook.result.current.proposal).not.toBe(null));
  hook.rerender({ dirty: true });
  expect(hook.result.current.stale).toBe(true);
  await act(async () => {
    await hook.result.current.apply({
      accepted: [],
      acceptSuggestedOrder: false,
    });
  });
  expect(api.applyProposal).not.toHaveBeenCalled();
});
it("review offers editable current/suggested text and a separate unselected reorder", async () => {
  const proposal = proposalFixture(),
    content = authoringFixture().draft.content;
  proposal.suggestedOrder = content.checkpoints.map((item) => item.id);
  const onApply = vi.fn(),
    user = userEvent.setup();
  render(
    <AiProposalReview
      proposal={proposal}
      content={content}
      busy={false}
      stale={false}
      onApply={onApply}
      onDismiss={vi.fn()}
      onGenerate={vi.fn()}
      onDirtyChange={vi.fn()}
    />,
  );
  expect(screen.getByText(content.title)).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Experience details" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Checkpoint 1 · Checkpoint 1" }),
  ).toBeVisible();
  expect(
    screen.getByLabelText("Use suggested checkpoint order"),
  ).not.toBeChecked();
  await user.click(screen.getByRole("button", { name: "Select none" }));
  await user.click(screen.getByLabelText("Use Experience title"));
  const title = screen.getByLabelText("Suggestion for Experience title");
  await user.clear(title);
  await user.type(title, "My own wording");
  await user.click(
    screen.getByRole("button", { name: "Apply selected changes" }),
  );
  expect(onApply).toHaveBeenCalledWith({
    accepted: [{ checkpointId: null, field: "title", value: "My own wording" }],
    acceptSuggestedOrder: false,
  });
});
it("regeneration warns before replacing local edits and preserves edits outside a scoped replacement", async () => {
  const proposal = proposalFixture(),
    user = userEvent.setup(),
    onGenerate = vi.fn(),
    onDirtyChange = vi.fn();
  const props = {
    proposal,
    content: authoringFixture().draft.content,
    busy: false,
    stale: false,
    onApply: vi.fn(),
    onDismiss: vi.fn(),
    onGenerate,
    onDirtyChange,
  };
  const view = render(<AiProposalReview {...props} />);
  const title = screen.getByLabelText("Suggestion for Experience title");
  await user.clear(title);
  await user.type(title, "Local wording");
  await user.click(
    screen.getByRole("button", { name: "Generate a fresh whole proposal" }),
  );
  expect(onGenerate).not.toHaveBeenCalled();
  expect(screen.getByText("Discard edited suggestions?")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(title).toHaveValue("Local wording");
  const next = {
    ...proposal,
    version: 2,
    suggestions: proposal.suggestions.map((item) =>
      item.checkpointId === null && item.field === "introduction"
        ? { ...item, value: "New introduction" }
        : item,
    ),
  };
  view.rerender(
    <AiProposalReview
      {...props}
      proposal={next}
      resetScope={{
        kind: "fields",
        targets: [{ checkpointId: null, field: "introduction" }],
      }}
    />,
  );
  await waitFor(() =>
    expect(
      screen.getByLabelText("Suggestion for Experience introduction"),
    ).toHaveValue("New introduction"),
  );
  expect(title).toHaveValue("Local wording");
  expect(onDirtyChange).toHaveBeenLastCalledWith(true);
});
it("review freezes while generation runs, then clears the generating state when complete", async () => {
  const draft = draftFixture(),
    hook = renderHook(() => useAiAuthoring(draft, false));
  await waitFor(() => expect(hook.result.current.enabled).toBe(true));
  await act(async () => {
    await hook.result.current.generate({ kind: "whole" });
  });
  expect(hook.result.current.generating).toBe(false);
  const onApply = vi.fn(),
    user = userEvent.setup();
  render(
    <AiProposalReview
      proposal={proposalFixture()}
      content={draft.content!}
      busy={true}
      stale={false}
      onApply={onApply}
      onDismiss={vi.fn()}
      onGenerate={vi.fn()}
      onDirtyChange={vi.fn()}
    />,
  );
  expect(
    screen.getByLabelText("Suggestion for Experience title"),
  ).toBeDisabled();
  await user.click(
    screen.getByRole("button", { name: "Apply selected changes" }),
  );
  expect(onApply).not.toHaveBeenCalled();
});
it("a newer-tab Apply conflict preserves review text and retry identity", async () => {
  api.getProposal.mockResolvedValue(proposalFixture());
  api.applyProposal.mockRejectedValue(
    Error("This draft changed in another tab. Reload before applying."),
  );
  const hook = renderHook(() => useAiAuthoring(draftFixture(), false));
  await waitFor(() => expect(hook.result.current.proposal).not.toBe(null));
  const selection = {
    accepted: [proposalFixture().suggestions[0]],
    acceptSuggestedOrder: false,
  };
  await act(async () => {
    await hook.result.current.apply(selection);
  });
  await act(async () => {
    await hook.result.current.apply(selection);
  });
  expect(hook.result.current.proposal).not.toBe(null);
  expect(hook.result.current.message).toMatch(/another tab/);
  expect(api.applyProposal.mock.calls[0][3]).toBe(
    api.applyProposal.mock.calls[1][3],
  );
});
it("late responses from a previous owner cannot reveal that owner proposal", async () => {
  let resolve!: (value: unknown) => void;
  api.getProposal.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const first = draftFixture(),
    second = {
      ...draftFixture(),
      ownerKey: "tour:recovery:another-author:" + first.draft!.id,
    };
  const hook = renderHook(({ draft }) => useAiAuthoring(draft, false), {
    initialProps: { draft: first },
  });
  await waitFor(() => expect(api.getProposal).toHaveBeenCalledOnce());
  hook.rerender({ draft: second });
  await act(async () => {
    resolve(proposalFixture());
  });
  expect(hook.result.current.proposal).toBe(null);
});
it("discloses only explicitly selected photos and leaves authoring usable when AI is unavailable", async () => {
  const draft = draftFixture(),
    checkpoint = draft.content!.checkpoints[0];
  checkpoint.photos = [
    {
      assetId: "40000000-0000-4000-8000-000000000001",
      role: "location",
      description: "Permitted sign photo",
    },
    {
      assetId: "40000000-0000-4000-8000-000000000002",
      role: "illustration",
      description: "Unselected private sketch",
    },
  ];
  draft.context.checkpoints[checkpoint.id] = {
    placeLabel: "",
    notes: "",
    aiPhotoIds: [checkpoint.photos[0].assetId],
  };
  api.getCapabilities.mockResolvedValue({ enabled: false });
  render(
    <AiAuthoringPanel
      draft={draft}
      uploading={false}
      onReviewDirtyChange={vi.fn()}
    />,
  );
  await waitFor(() =>
    expect(
      screen.getByText(/not enabled for this account/),
    ).toBeInTheDocument(),
  );
  await userEvent.click(screen.getByText("What will be sent to Gemini?"));
  expect(screen.getByText(/Permitted sign photo/)).toBeInTheDocument();
  expect(
    screen.queryByText(/Unselected private sketch/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Save and generate suggestions" }),
  ).toBeDisabled();
  expect(draft.updateContent).toBeTypeOf("function");
  expect(api.prepareGeneration).not.toHaveBeenCalled();
});
