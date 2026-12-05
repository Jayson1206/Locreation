vi.mock("../../src/features/ai/api", () => ({
  getCapabilities: async () => ({ enabled: false }),
  getProposal: async () => null,
}));
vi.mock("../../src/features/maps/CheckpointMap", () => ({
  CheckpointMap: () => null,
}));
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { TourEditor } from "../../src/features/editor/TourEditor";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { authoringFixture } from "../fixtures/authoring";
import { useDraft } from "../../src/features/editor/useDraft";
import { AuthoringBrief } from "../../src/features/ai/AuthoringBrief";
import type { AuthoringBundle } from "../../src/domain/authoring";
const mocks = vi.hoisted(() => ({
  userId: "test-author",
  getAuthoringBundle: vi.fn(),
  saveAuthoringBundle: vi.fn(),
  getDraft: vi.fn(),
  saveDraft: vi.fn(),
  listTours: vi.fn(),
  publishTour: vi.fn(),
  unpublishTour: vi.fn(),
}));
vi.mock("../../src/features/tours/api", () => mocks);
vi.mock("../../src/features/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: mocks.userId } }),
}));
beforeEach(() => {
  mocks.userId = "test-author";
  sessionStorage.clear();
  vi.clearAllMocks();
  const bundle = authoringFixture();
  mocks.getAuthoringBundle.mockResolvedValue(bundle);
  mocks.getDraft.mockResolvedValue(bundle.draft);
  mocks.listTours.mockResolvedValue([
    {
      id: bundle.draft.id,
      title: bundle.draft.content.title,
      revision: 7,
      shareId: "50000000-0000-4000-8000-000000000001",
      publishedDraftRevision: 7,
      isPublished: true,
    },
  ]);
});
it("saves and returns the actual atomic bundle with source revision", async () => {
  const bundle = authoringFixture(),
    saved = {
      ...bundle,
      contextRevision: 4,
      context: { ...bundle.context, brief: "Changed source" },
    };
  mocks.saveAuthoringBundle.mockResolvedValue(saved);
  const hook = renderHook(() => useDraft(bundle.draft.id));
  await waitFor(() => expect(hook.result.current.status).toBe("ready"));
  act(() => hook.result.current.updateContext(saved.context));
  expect(hook.result.current.dirty).toBe(false);
  expect(hook.result.current.contextDirty).toBe(true);
  let returned: AuthoringBundle | null = null;
  await act(async () => {
    returned = await hook.result.current.save();
  });
  expect(returned).toEqual(saved);
  expect(hook.result.current.contextRevision).toBe(4);
  expect(hook.result.current.contextDirty).toBe(false);
});
it("retains newer source typing while a save returns", async () => {
  const bundle = authoringFixture();
  let resolve!: (value: AuthoringBundle) => void;
  mocks.saveAuthoringBundle.mockImplementation(
    () =>
      new Promise<AuthoringBundle>((done) => {
        resolve = done;
      }),
  );
  const hook = renderHook(() => useDraft(bundle.draft.id));
  await waitFor(() => expect(hook.result.current.status).toBe("ready"));
  const submitted = { ...bundle.context, brief: "Submitted" };
  act(() => hook.result.current.updateContext(submitted));
  let pending!: Promise<AuthoringBundle | null>;
  act(() => {
    pending = hook.result.current.save();
  });
  act(() =>
    hook.result.current.updateContext({ ...submitted, brief: "Newer text" }),
  );
  await act(async () => {
    resolve({ ...bundle, context: submitted, contextRevision: 4 });
    await pending;
  });
  expect(hook.result.current.context.brief).toBe("Newer text");
  expect(hook.result.current.contextDirty).toBe(true);
  expect(
    sessionStorage.getItem("tour:recovery:test-author:" + bundle.draft.id),
  ).toContain("Newer text");
});
it("restores a legacy public-content recovery without erasing saved private source", async () => {
  const bundle = authoringFixture();
  sessionStorage.setItem(
    "tour:recovery:test-author:" + bundle.draft.id,
    JSON.stringify({
      baseRevision: 7,
      content: { ...bundle.draft.content, title: "Recovered title" },
    }),
  );
  const hook = renderHook(() => useDraft(bundle.draft.id));
  await waitFor(() =>
    expect(hook.result.current.content?.title).toBe("Recovered title"),
  );
  expect(hook.result.current.context.brief).toBe(bundle.context.brief);
  expect(hook.result.current.contextRevision).toBe(3);
});
it("lets authors choose AI context photos independently of their location-photo role", async () => {
  const bundle = authoringFixture(),
    checkpoint = bundle.draft.content.checkpoints[0];
  checkpoint.photos = [
    {
      assetId: "40000000-0000-4000-8000-000000000001",
      role: "illustration",
      description: "An explanatory sketch",
    },
  ];
  function Wrapper() {
    const [context, setContext] = useState(bundle.context);
    return (
      <AuthoringBrief
        content={bundle.draft.content}
        context={context}
        selectedCheckpointId={checkpoint.id}
        onChange={setContext}
      />
    );
  }
  render(<Wrapper />);
  const choice = screen.getByRole("checkbox", {
    name: /An explanatory sketch/,
  });
  expect(choice).not.toBeChecked();
  await userEvent.click(choice);
  expect(choice).toBeChecked();
  expect(checkpoint.photos[0].role).toBe("illustration");
});

it("source-only edits can be saved without changing the published draft revision", async () => {
  const bundle = authoringFixture(),
    actor = userEvent.setup();
  mocks.saveAuthoringBundle.mockImplementation(
    async (_id, _draftRevision, _contextRevision, content, context) => ({
      ...bundle,
      draft: { ...bundle.draft, content },
      context,
      contextRevision: 4,
    }),
  );
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/author/tours/:tourId", element: <TourEditor /> }],
        { initialEntries: ["/author/tours/" + bundle.draft.id] },
      )}
    />,
  );
  const brief = await screen.findByLabelText("Experience brief");
  await actor.clear(brief);
  await actor.type(brief, "A revised private brief");
  expect(
    screen.getByRole("status", { name: "Draft save status" }),
  ).toHaveTextContent("Unsaved source notes");
  await actor.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled(),
  );
  expect(screen.getByRole("button", { name: "Publish updates" })).toBeEnabled();
  expect(mocks.publishTour).not.toHaveBeenCalled();
});
it("blocks stale private-source recovery rather than overwriting newer saved notes", async () => {
  const bundle = authoringFixture();
  sessionStorage.setItem(
    "tour:recovery:test-author:" + bundle.draft.id,
    JSON.stringify({
      baseRevision: 7,
      content: bundle.draft.content,
      context: { ...bundle.context, brief: "Old unsaved notes" },
      baseContextRevision: 2,
    }),
  );
  const hook = renderHook(() => useDraft(bundle.draft.id));
  await waitFor(() => expect(hook.result.current.status).toBe("conflict"));
  expect(hook.result.current.context.brief).toBe("Old unsaved notes");
  await act(async () => {
    expect(await hook.result.current.save()).toBeNull();
  });
  expect(mocks.saveAuthoringBundle).not.toHaveBeenCalled();
});

it("clears the previous account's private source and ignores its delayed save response", async () => {
  const bundle = authoringFixture();
  let finish!: (value: AuthoringBundle) => void;
  mocks.saveAuthoringBundle.mockImplementation(
    () =>
      new Promise<AuthoringBundle>((resolve) => {
        finish = resolve;
      }),
  );
  const hook = renderHook(() => useDraft(bundle.draft.id));
  await waitFor(() => expect(hook.result.current.status).toBe("ready"));
  act(() =>
    hook.result.current.updateContext({
      ...bundle.context,
      brief: "Previous author's private notes",
    }),
  );
  let pending!: Promise<AuthoringBundle | null>;
  act(() => {
    pending = hook.result.current.save();
  });
  mocks.userId = "different-author";
  mocks.getAuthoringBundle.mockImplementation(() => new Promise(() => {}));
  hook.rerender();
  await waitFor(() => expect(hook.result.current.content).toBeNull());
  await act(async () => {
    finish({ ...bundle, contextRevision: 4 });
    await pending;
  });
  expect(hook.result.current.content).toBeNull();
  expect(hook.result.current.context.brief).toBe("");
  expect(
    sessionStorage.getItem("tour:recovery:different-author:" + bundle.draft.id),
  ).toBeNull();
});

it.each(["checkpoints", "photos"])(
  "shows the initial AI %s limit without blocking manual editing",
  (kind) => {
    const bundle = authoringFixture();
    if (kind === "checkpoints") {
      bundle.draft.content.checkpoints = Array.from(
        { length: 11 },
        (_, index) => ({
          ...bundle.draft.content.checkpoints[0],
          id: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
        }),
      );
    } else {
      for (let index = 0; index < 11; index++) {
        const checkpoint =
            bundle.draft.content.checkpoints[Math.floor(index / 4)],
          assetId =
            "40000000-0000-4000-8000-" + String(index + 1).padStart(12, "0");
        checkpoint.photos.push({
          assetId,
          role: "location",
          description: "Fictional reference",
        });
        const previous = bundle.context.checkpoints[checkpoint.id] ?? {
          placeLabel: "",
          notes: "",
          aiPhotoIds: [],
        };
        bundle.context.checkpoints[checkpoint.id] = {
          ...previous,
          aiPhotoIds: [...previous.aiPhotoIds, assetId],
        };
      }
    }
    render(
      <AuthoringBrief
        content={bundle.draft.content}
        context={bundle.context}
        selectedCheckpointId={bundle.draft.content.checkpoints[0].id}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "initial AI request limit",
    );
    expect(screen.getByLabelText("Experience brief")).toBeEnabled();
  },
);
