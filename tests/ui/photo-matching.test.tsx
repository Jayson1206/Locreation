import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import {
  DraftPhotoMatchPanel,
  PhotoMatchPanel,
} from "../../src/features/matching/PhotoMatchPanel";
import { PublicTourPage } from "../../src/features/viewer/PublicTourPage";
import { TourView } from "../../src/features/viewer/TourView";
import { authoringFixture } from "../fixtures/authoring";
import type { usePhotoMatching } from "../../src/features/matching/usePhotoMatching";
import type { MatchingIdentity } from "../../src/features/matching/types";
const mocks = vi.hoisted(() => ({
  value: null as unknown as ReturnType<typeof usePhotoMatching>,
  hook: vi.fn(),
  getPublicTour: vi.fn(),
  generate: vi.fn(),
  location: vi.fn(),
}));
vi.mock("../../src/features/matching/usePhotoMatching", () => ({
  usePhotoMatching: (...args: unknown[]) => {
    mocks.hook(...args);
    return mocks.value;
  },
}));
vi.mock("../../src/features/tours/api", () => ({
  getPublicTour: mocks.getPublicTour,
}));
vi.mock("../../src/features/maps/CheckpointMap", () => ({
  CheckpointMap: () => null,
}));
vi.mock("../../src/features/media/PhotoGallery", () => ({
  PhotoGallery: () => null,
}));
vi.mock("../../src/features/ai/api", () => ({
  generateProposal: mocks.generate,
}));
function source() {
  const bundle = authoringFixture(),
    checkpoint = bundle.draft.content.checkpoints[0];
  checkpoint.photos = [
    {
      assetId: "40000000-0000-4000-8000-000000000001",
      role: "location",
      description: "Fictional reference",
      useForMatching: true,
    },
  ];
  const identity: MatchingIdentity = {
    mode: "public",
    shareId: "public-share",
    revision: 8,
    checkpointId: checkpoint.id,
    assetIds: [checkpoint.photos[0].assetId],
  };
  return {
    bundle,
    checkpoint,
    identity,
    scope: { mode: "public" as const, shareId: "public-share", revision: 8 },
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "true");
  mocks.value = {
    state: { phase: "idle", message: null },
    previewUrl: null,
    result: null,
    prepare: vi.fn(),
    compare: vi.fn(),
    cancel: vi.fn(),
    retry: vi.fn(),
  };
});
afterEach(() => vi.unstubAllEnvs());
it("shows no matching action without an eligible reference or when the release flag is off", () => {
  const s = source();
  s.checkpoint.photos[0].useForMatching = false;
  const view = render(<PhotoMatchPanel {...s} />);
  expect(
    screen.queryByRole("button", { name: "Try photo comparison" }),
  ).not.toBeInTheDocument();
  expect(mocks.hook).not.toHaveBeenCalled();
  s.checkpoint.photos[0].useForMatching = true;
  vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "false");
  view.rerender(<PhotoMatchPanel {...s} />);
  expect(mocks.hook).not.toHaveBeenCalled();
});
it("choosing a still photo prepares a preview and Compare is a separate action", async () => {
  const s = source(),
    user = userEvent.setup(),
    view = render(<PhotoMatchPanel {...s} />);
  await user.click(
    screen.getByRole("button", { name: "Try photo comparison" }),
  );
  const input = screen.getByLabelText("Choose or take a checkpoint photo");
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("capture", "environment");
  expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
  const file = new File(["fictional"], "query.jpg", { type: "image/jpeg" });
  await user.upload(input, file);
  expect(mocks.value.prepare).toHaveBeenCalledWith(file);
  expect(mocks.value.compare).not.toHaveBeenCalled();
  mocks.value = {
    ...mocks.value,
    state: { phase: "ready", message: "Ready" },
    previewUrl: "blob:fictional",
  };
  view.rerender(<PhotoMatchPanel {...s} />);
  expect(screen.getByAltText("Your comparison photo")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Compare photo" }));
  expect(mocks.value.compare).toHaveBeenCalledOnce();
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("experimental feedback never prevents selecting another checkpoint", async () => {
  const s = source();
  mocks.value = {
    ...mocks.value,
    state: { phase: "result", message: null },
    result: {
      operationId: "fictional",
      identity: s.identity,
      status: "unconfirmed",
      methodVersion: "orb-v1",
    },
  };
  function Wrapper() {
    const [selected, setSelected] = useState(s.checkpoint.id);
    return (
      <TourView
        content={s.bundle.draft.content}
        selectedCheckpointId={selected}
        onSelect={setSelected}
        renderMatching={(checkpoint, onMatched) => (
          <PhotoMatchPanel
            checkpoint={checkpoint}
            onMatched={onMatched}
            identity={{ ...s.identity, checkpointId: checkpoint.id }}
            scope={s.scope}
          />
        )}
      />
    );
  }
  const user = userEvent.setup();
  render(<Wrapper />);
  await user.click(
    screen.getByRole("button", { name: "Try photo comparison" }),
  );
  expect(screen.getByText("Couldn’t confirm a match")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next checkpoint" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Next checkpoint" }));
  expect(screen.getByRole("article")).not.toHaveTextContent(
    "Explanation for checkpoint 2",
  );
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(screen.getByRole("article")).toHaveTextContent(
    "Explanation for checkpoint 2",
  );
});
it("public identity uses only references from the loaded published revision", async () => {
  const s = source();
  mocks.getPublicTour.mockResolvedValue({
    shareId: s.scope.shareId,
    revision: 8,
    content: s.bundle.draft.content,
    publishedAt: "2026-10-19T12:00:00Z",
  });
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/t/:shareId", element: <PublicTourPage /> }],
        { initialEntries: ["/t/public-share"] },
      )}
    />,
  );
  await screen.findByRole("button", { name: "Try photo comparison" });
  await waitFor(() => expect(mocks.hook).toHaveBeenCalledWith(s.identity));
});
it("processing errors are separate from an unconfirmed match and offer retry", async () => {
  const s = source();
  mocks.value = {
    ...mocks.value,
    state: {
      phase: "error",
      message:
        "This browser cannot run photo comparison. You can continue exploring.",
    },
  };
  render(<PhotoMatchPanel {...s} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Try photo comparison" }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("cannot run");
  expect(
    screen.queryByText("Couldn’t confirm a match"),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Choose another photo" }),
  );
  expect(mocks.value.retry).toHaveBeenCalledOnce();
});
it("busy comparison can be cancelled while navigation remains independent", async () => {
  const s = source();
  mocks.value = {
    ...mocks.value,
    state: { phase: "comparing", message: "Comparing on this device" },
  };
  render(<PhotoMatchPanel {...s} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Try photo comparison" }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Cancel comparison" }),
  );
  expect(mocks.value.cancel).toHaveBeenCalledOnce();
});
it("saved author preview binds the draft revision and blocks comparisons of unsaved references", () => {
  const s = source(),
    draft = {
      draft: s.bundle.draft,
      dirty: true,
      contextDirty: false,
      status: "ready" as const,
    };
  const view = render(
    <DraftPhotoMatchPanel draft={draft} checkpoint={s.checkpoint} />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Save your changes");
  expect(mocks.hook).not.toHaveBeenCalled();
  view.rerender(
    <DraftPhotoMatchPanel
      draft={{ ...draft, dirty: false }}
      checkpoint={s.checkpoint}
    />,
  );
  expect(mocks.hook).toHaveBeenCalledWith({
    mode: "author",
    tourId: s.bundle.draft.id,
    draftRevision: s.bundle.draft.revision,
    checkpointId: s.checkpoint.id,
    assetIds: s.identity.assetIds,
  });
});
it("a publication change clearly requires reloading the tour", async () => {
  const s = source();
  mocks.value = {
    ...mocks.value,
    state: {
      phase: "error",
      message: "This published tour changed. Reload it before comparing.",
      reloadRequired: true,
    },
  };
  render(<PhotoMatchPanel {...s} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Try photo comparison" }),
  );
  expect(screen.getByRole("button", { name: "Reload tour" })).toBeEnabled();
});

it("notifies reveal only for a successful result bound to this checkpoint and revision", () => {
  const s = source(),
    onMatched = vi.fn();
  const view = render(<PhotoMatchPanel {...s} onMatched={onMatched} />);
  const result = {
    operationId: "match-1",
    identity: s.identity,
    status: "unconfirmed" as const,
    methodVersion: "orb-v1",
  };
  mocks.value = {
    ...mocks.value,
    state: { phase: "result", message: null },
    result,
  };
  view.rerender(<PhotoMatchPanel {...s} onMatched={onMatched} />);
  expect(onMatched).not.toHaveBeenCalled();
  mocks.value = {
    ...mocks.value,
    result: {
      ...result,
      status: "similarities",
      identity: { ...s.identity, revision: 7 },
    },
  };
  view.rerender(<PhotoMatchPanel {...s} onMatched={onMatched} />);
  expect(onMatched).not.toHaveBeenCalled();
  mocks.value = {
    ...mocks.value,
    result: { ...result, status: "similarities" },
  };
  view.rerender(<PhotoMatchPanel {...s} onMatched={onMatched} />);
  expect(onMatched).toHaveBeenCalledOnce();
  view.rerender(<PhotoMatchPanel {...s} onMatched={() => onMatched()} />);
  expect(onMatched).toHaveBeenCalledOnce();
});

for (const phase of ["unconfirmed", "error", "disabled"] as const) {
  it(
    "the public learner can unlock manually when comparison is " + phase,
    async () => {
      const s = source();
      mocks.getPublicTour.mockResolvedValue({
        shareId: s.scope.shareId,
        revision: 8,
        content: s.bundle.draft.content,
        publishedAt: "2026-10-19T12:00:00Z",
      });
      if (phase === "disabled")
        vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "false");
      else
        mocks.value =
          phase === "unconfirmed"
            ? {
                ...mocks.value,
                state: { phase: "result", message: null },
                result: {
                  operationId: "unconfirmed",
                  identity: s.identity,
                  status: "unconfirmed",
                  methodVersion: "orb-v1",
                },
              }
            : {
                ...mocks.value,
                state: {
                  phase: "error",
                  message: "This browser cannot run photo comparison.",
                },
              };
      render(
        <RouterProvider
          router={createMemoryRouter(
            [{ path: "/t/:shareId", element: <PublicTourPage /> }],
            { initialEntries: ["/t/public-share"] },
          )}
        />,
      );
      await screen.findByRole("button", { name: "Unlock anyway" });
      if (phase !== "disabled") {
        await userEvent.click(
          screen.getByRole("button", { name: "Try photo comparison" }),
        );
        expect(
          screen.getByText(
            phase === "unconfirmed"
              ? "Couldn’t confirm a match"
              : "This browser cannot run photo comparison.",
          ),
        ).toBeVisible();
      }
      expect(
        screen.queryByText("Explanation for checkpoint 1"),
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Unlock anyway" }),
      );
      expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
      await userEvent.click(
        screen.getByRole("button", { name: "Next checkpoint" }),
      );
      expect(
        screen.queryByText("Explanation for checkpoint 2"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unlock anyway" }),
      ).toBeEnabled();
    },
  );
}
