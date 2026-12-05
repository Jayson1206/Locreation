vi.mock("../../src/features/ai/api", () => ({
  getCapabilities: async () => ({ enabled: false }),
  getProposal: async () => null,
}));
import {
  parseAuthoringContext,
  type AuthoringContext,
} from "../../src/domain/authoring";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { TourEditor } from "../../src/features/editor/TourEditor";
import { fixture } from "../fixtures/tour";
const mocks = vi.hoisted(() => ({
  getDraft: vi.fn(),
  saveDraft: vi.fn(),
  publishTour: vi.fn(),
  listTours: vi.fn(),
  uploadPhoto: vi.fn(),
  prepareImage: vi.fn(),
  signPhotos: vi.fn(),
}));
vi.mock("../../src/features/tours/api", () => ({
  ...mocks,
  getAuthoringBundle: async (id: string) => ({
    draft: await mocks.getDraft(id),
    context: parseAuthoringContext({}),
    contextRevision: 0,
  }),
  saveAuthoringBundle: async (
    id: string,
    revision: number,
    contextRevision: number,
    content: unknown,
    context: AuthoringContext,
  ) => ({
    draft: await mocks.saveDraft(id, revision, content),
    context,
    contextRevision,
  }),
  unpublishTour: vi.fn(),
}));
vi.mock("../../src/features/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: "author-a" } }),
}));
vi.mock("../../src/features/media/api", () => ({
  uploadPhoto: mocks.uploadPhoto,
  signPhotos: mocks.signPhotos,
}));
vi.mock("../../src/features/media/images", () => ({
  prepareImage: mocks.prepareImage,
}));
beforeEach(() => {
  vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "false");
  mocks.prepareImage.mockResolvedValue(
    new Blob(["processed"], { type: "image/jpeg" }),
  );
  mocks.signPhotos.mockResolvedValue([]);
  sessionStorage.clear();
  vi.clearAllMocks();
  const content = fixture();
  content.checkpoints = content.checkpoints.slice(0, 1);
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mocks.listTours.mockResolvedValue([
    {
      id: "tour",
      title: content.title,
      revision: 1,
      shareId: null,
      publishedDraftRevision: null,
      isPublished: false,
    },
  ]);
  mocks.saveDraft.mockImplementation(async (_id, revision, content) => ({
    id: "tour",
    revision: revision + 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  }));
});
function mount() {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/author/tours/:tourId", element: <TourEditor /> }],
        { initialEntries: ["/author/tours/tour"] },
      )}
    />,
  );
}
it("requires explicit saving and never publishes unsaved text", async () => {
  const user = userEvent.setup();
  mount();
  const title = await screen.findByLabelText("Tour title");
  await user.clear(title);
  await user.type(title, "Edited title");
  expect(mocks.saveDraft).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      "tour",
      1,
      expect.objectContaining({ title: "Edited title" }),
    ),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled(),
  );
  expect(mocks.publishTour).not.toHaveBeenCalled();
});
it("retains typed content when saving fails", async () => {
  const user = userEvent.setup();
  mocks.saveDraft.mockRejectedValue(new Error("Network unavailable"));
  mount();
  const title = await screen.findByLabelText("Tour title");
  await user.clear(title);
  await user.type(title, "Keep my work");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Network unavailable",
  );
  expect(title).toHaveValue("Keep my work");
  expect(sessionStorage.getItem("tour:recovery:author-a:tour")).toContain(
    "Keep my work",
  );
});
it("previews text without publishing or saving", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByLabelText("Tour title");
  await user.click(screen.getByRole("button", { name: "Preview" }));
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  expect(mocks.publishTour).not.toHaveBeenCalled();
  expect(mocks.saveDraft).not.toHaveBeenCalled();
});

it("adds a checkpoint and retains the previous checkpoint's unsaved fields", async () => {
  const user = userEvent.setup();
  mount();
  const title = await screen.findByLabelText("Checkpoint title");
  await user.clear(title);
  await user.type(title, "Edited first");
  await user.clear(screen.getByLabelText("Latitude"));
  await user.type(screen.getByLabelText("Latitude"), "12");
  await user.clear(screen.getByLabelText("Longitude"));
  await user.click(screen.getByRole("button", { name: "Add checkpoint" }));
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("");
  await user.type(screen.getByLabelText("Checkpoint title"), "Second stop");
  await user.click(
    screen.getByRole("button", { name: "Edit checkpoint 1: Edited first" }),
  );
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Edited first");
  expect(screen.getByLabelText("Latitude")).toHaveValue(12);
  expect(screen.getByLabelText("Longitude")).toHaveValue(null);
  await user.click(screen.getByRole("button", { name: "Preview" }));
  await user.click(screen.getByRole("button", { name: /Second stop/ }));
  expect(screen.getByRole("heading", { name: "Second stop" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Return to editing" }));
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Second stop");
  expect(mocks.publishTour).not.toHaveBeenCalled();
});

it("reorders by stable identity and saves the complete new order", async () => {
  const user = userEvent.setup();
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content: fixture(),
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mount();
  await screen.findByLabelText("Checkpoint title");
  await user.click(
    screen.getByRole("button", { name: "Edit checkpoint 3: Checkpoint 3" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Move Checkpoint 3 up" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Move Checkpoint 3 up" }),
  );
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Checkpoint 3");
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 1: Checkpoint 3" }),
  ).toHaveTextContent("Start");
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 3: Checkpoint 2" }),
  ).toHaveTextContent("Finish");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled(),
  );
  const submitted = mocks.saveDraft.mock.calls[0][2];
  expect(submitted.checkpoints.map((c: { id: string }) => c.id)).toEqual([
    "00000000-0000-4000-8000-000000000003",
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002",
  ]);
  expect(submitted.checkpoints[1].activityPrompt).toBe("Observe two features.");
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Checkpoint 3");
});

it("confirms removal and keeps the other checkpoints available", async () => {
  const user = userEvent.setup();
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content: fixture(),
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mount();
  await screen.findByLabelText("Checkpoint title");
  await user.click(
    screen.getByRole("button", { name: "Edit checkpoint 2: Checkpoint 2" }),
  );
  await user.click(screen.getByRole("button", { name: "Remove Checkpoint 2" }));
  await user.click(screen.getByRole("button", { name: "Keep checkpoint" }));
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Checkpoint 2");
  await user.click(screen.getByRole("button", { name: "Remove Checkpoint 2" }));
  await user.click(screen.getByRole("button", { name: "Remove checkpoint" }));
  expect(
    screen.queryByRole("button", { name: "Edit checkpoint 2: Checkpoint 2" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 2: Checkpoint 3" }),
  ).toHaveTextContent("Finish");
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Checkpoint 3");
  await user.click(
    screen.getByRole("button", { name: "Edit checkpoint 1: Checkpoint 1" }),
  );
  expect(screen.getByLabelText("Activity prompt (optional)")).toHaveValue(
    "Observe two features.",
  );
});

it("keeps the initially selected checkpoint open when it moves", async () => {
  const user = userEvent.setup();
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content: fixture(),
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mount();
  await screen.findByLabelText("Checkpoint title");
  await user.click(
    screen.getByRole("button", { name: "Move Checkpoint 1 down" }),
  );
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("Checkpoint 1");
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 2: Checkpoint 1" }),
  ).toHaveAttribute("aria-current", "step");
});

it("can remove the last checkpoint and begin again from an empty draft", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByLabelText("Checkpoint title");
  await user.click(screen.getByRole("button", { name: "Remove Checkpoint 1" }));
  await user.click(screen.getByRole("button", { name: "Remove checkpoint" }));
  expect(screen.queryByLabelText("Checkpoint title")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add checkpoint" }));
  expect(screen.getByLabelText("Checkpoint title")).toHaveValue("");
  expect(
    screen.getByRole("button", {
      name: "Edit checkpoint 1: Untitled checkpoint",
    }),
  ).toHaveTextContent("Start · Finish");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled(),
  );
  expect(mocks.saveDraft.mock.calls[0][2].checkpoints[0].id).not.toBe(
    "00000000-0000-4000-8000-000000000001",
  );
});

it("retains a reorder made during a delayed save for the next revision", async () => {
  const user = userEvent.setup();
  const content = fixture();
  const loaded = {
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  };
  mocks.getDraft.mockResolvedValue(loaded);
  let release: ((value: typeof loaded) => void) | undefined;
  mocks.saveDraft.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  mount();
  const title = await screen.findByLabelText("Tour title");
  await user.clear(title);
  await user.type(title, "Submitted title");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await user.click(
    screen.getByRole("button", { name: "Move Checkpoint 3 up" }),
  );
  release!({
    ...loaded,
    revision: 2,
    content: { ...content, title: "Submitted title" },
  });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled(),
  );
  expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 2: Checkpoint 3" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled(),
  );
  expect(mocks.saveDraft.mock.calls[1][1]).toBe(2);
  expect(
    mocks.saveDraft.mock.calls[1][2].checkpoints.map(
      (c: { title: string }) => c.title,
    ),
  ).toEqual(["Checkpoint 1", "Checkpoint 3", "Checkpoint 2"]);
});

it("prevents adding a checkpoint beyond the tour limit", async () => {
  const content = fixture();
  content.checkpoints = Array.from({ length: 100 }, (_, index) => ({
    ...content.checkpoints[0],
    id: `00000000-0000-4000-8000-${(index + 1).toString(16).padStart(12, "0")}`,
    title: `Stop ${index + 1}`,
  }));
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mount();
  await screen.findByLabelText("Checkpoint title");
  expect(screen.getByRole("button", { name: "Add checkpoint" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Edit checkpoint 100: Stop 100" }),
  ).toBeEnabled();
});

it("cancels internal navigation without losing unfinished checkpoint text", async () => {
  const user = userEvent.setup();
  const router = createMemoryRouter(
    [
      { path: "/author/tours/:tourId", element: <TourEditor /> },
      { path: "/author", element: <h1>Author workspace destination</h1> },
    ],
    { initialEntries: ["/author/tours/tour"] },
  );
  render(<RouterProvider router={router} />);
  const explanation = await screen.findByLabelText("Educational explanation");
  await user.clear(explanation);
  await user.type(explanation, "Keep my unfinished checkpoint.");
  await user.click(screen.getByRole("link", { name: "My tours" }));
  expect(
    screen.getByRole("alertdialog", { name: "Unsaved changes" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Stay and edit" }));
  expect(explanation).toHaveValue("Keep my unfinished checkpoint.");
  expect(
    screen.queryByRole("alertdialog", { name: "Unsaved changes" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "My tours" }));
  await user.click(screen.getByRole("button", { name: "Leave page" }));
  expect(
    await screen.findByRole("heading", {
      name: "Author workspace destination",
    }),
  ).toBeVisible();
  expect(sessionStorage.getItem("tour:recovery:author-a:tour")).toContain(
    "Keep my unfinished checkpoint.",
  );
});

it("retains newer text when an upload finishes, then requires a separate draft save", async () => {
  const user = userEvent.setup();
  let finish: ((value: { assetId: string }) => void) | undefined;
  mocks.uploadPhoto.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  mount();
  await screen.findByLabelText("Tour title");
  await user.upload(
    screen.getByLabelText("Add checkpoint photo"),
    new File(["original"], "photo.jpg", { type: "image/jpeg" }),
  );
  await waitFor(() => expect(mocks.uploadPhoto).toHaveBeenCalled());
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  const title = screen.getByLabelText("Tour title");
  await user.clear(title);
  await user.type(title, "Edited during upload");
  finish!({ assetId: "10000000-0000-4000-8000-000000000001" });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled(),
  );
  expect(title).toHaveValue("Edited during upload");
  expect(mocks.saveDraft).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      "tour",
      1,
      expect.objectContaining({
        title: "Edited during upload",
        checkpoints: expect.arrayContaining([
          expect.objectContaining({
            photos: [
              {
                assetId: "10000000-0000-4000-8000-000000000001",
                role: "location",
                description: "",
              },
            ],
          }),
        ]),
      }),
    ),
  );
});
it("retries a failed photo using the same upload ID", async () => {
  const user = userEvent.setup();
  mocks.uploadPhoto
    .mockRejectedValueOnce(Error("Network unavailable"))
    .mockResolvedValueOnce({ assetId: "10000000-0000-4000-8000-000000000001" });
  mount();
  await screen.findByLabelText("Tour title");
  await user.upload(
    screen.getByLabelText("Add checkpoint photo"),
    new File(["original"], "photo.jpg", { type: "image/jpeg" }),
  );
  await screen.findByText("Network unavailable");
  await user.click(screen.getByRole("button", { name: "Retry upload" }));
  await waitFor(() => expect(mocks.uploadPhoto).toHaveBeenCalledTimes(2));
  expect(mocks.uploadPhoto.mock.calls[0][1]).toBe(
    mocks.uploadPhoto.mock.calls[1][1],
  );
});
import type { TourContent } from "../../src/domain/tour";
import { PreviewPage } from "../../src/features/editor/PreviewPage";
it("the direct private preview signs saved photos and includes guidance without publishing", async () => {
  const content: TourContent = fixture();
  content.checkpoints[0].photos = [
    {
      assetId: "30000000-0000-4000-8000-000000000001",
      role: "location",
      description: "Portrait checkpoint guide",
    },
  ];
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-07T00:00:00Z",
  });
  mocks.signPhotos.mockResolvedValue([
    {
      assetId: content.checkpoints[0].photos[0].assetId,
      url: "https://example.invalid/photo.jpg",
      expiresAt: Date.now() + 900000,
    },
  ]);
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/author/tours/:tourId/preview", element: <PreviewPage /> }],
        { initialEntries: ["/author/tours/tour/preview"] },
      )}
    />,
  );
  expect(
    await screen.findByRole("img", { name: "Portrait checkpoint guide" }),
  ).toBeVisible();
  expect(mocks.signPhotos).toHaveBeenCalledWith({
    mode: "author",
    tourId: "tour",
    assetIds: [content.checkpoints[0].photos[0].assetId],
  });
  expect(
    screen.getByRole("region", { name: "Checkpoint guidance map" }),
  ).toBeVisible();
  expect(mocks.publishTour).not.toHaveBeenCalled();
});
it("a delayed save preserves checkpoint focus and subsequent typing", async () => {
  let finish!: (v: unknown) => void;
  mocks.saveDraft.mockImplementation(
    (_id, revision, content) =>
      new Promise((resolve) => {
        finish = () =>
          resolve({
            id: "tour",
            revision: revision + 1,
            content,
            updatedAt: "2026-10-07T00:00:00Z",
          });
      }),
  );
  mount();
  const input = await screen.findByRole("textbox", {
    name: "Educational explanation",
  });
  const u = userEvent.setup();
  await u.type(input, " saved");
  await u.click(screen.getByRole("button", { name: "Save draft" }));
  await u.type(input, " later");
  const value = (input as HTMLTextAreaElement).value;
  finish(null);
  await waitFor(() =>
    expect(screen.getByLabelText("Draft save status")).toHaveTextContent(
      "Unsaved changes",
    ),
  );
  expect(screen.getByRole("textbox", { name: "Educational explanation" })).toBe(
    input,
  );
  expect(input).toHaveFocus();
  expect(input).toHaveValue(value);
});
afterEach(() => vi.unstubAllEnvs());
it("matching writer choices are explicit and changing to illustration clears reference use", async () => {
  vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "true");
  const content: import("../../src/domain/tour").TourContent = fixture();
  content.checkpoints = content.checkpoints.slice(0, 1);
  content.checkpoints[0].photos = [
    {
      assetId: "40000000-0000-4000-8000-000000000001",
      role: "location",
      description: "Reference sign",
    },
  ];
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  });
  const user = userEvent.setup();
  mount();
  const choice = await screen.findByLabelText(
    "Use photo 1 as a checkpoint matching reference",
  );
  expect(choice).not.toBeChecked();
  await user.click(choice);
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledOnce());
  expect(
    mocks.saveDraft.mock.calls[0][2].checkpoints[0].photos[0].useForMatching,
  ).toBe(true);
  await user.selectOptions(
    screen.getByLabelText("Photo 1 purpose"),
    "illustration",
  );
  expect(choice).not.toBeChecked();
  expect(choice).toBeDisabled();
});
it("reader-only mode accepts opted-in data but adds no flag to legacy save payloads", async () => {
  vi.stubEnv("VITE_ENABLE_PHOTO_MATCHING", "false");
  const content: import("../../src/domain/tour").TourContent = fixture();
  content.checkpoints = content.checkpoints.slice(0, 1);
  content.checkpoints[0].photos = [
    {
      assetId: "40000000-0000-4000-8000-000000000001",
      role: "location",
      description: "Legacy sign",
    },
  ];
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 1,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  });
  const user = userEvent.setup();
  mount();
  const description = await screen.findByLabelText("Photo 1 description");
  expect(
    screen.queryByLabelText("Use photo 1 as a checkpoint matching reference"),
  ).not.toBeInTheDocument();
  await user.type(description, " updated");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledOnce());
  expect(
    mocks.saveDraft.mock.calls[0][2].checkpoints[0].photos[0],
  ).not.toHaveProperty("useForMatching");
});
