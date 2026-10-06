import { beforeEach, it, expect, vi } from "vitest";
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
}));
vi.mock("../../src/features/tours/api", () => ({
  ...mocks,
  unpublishTour: vi.fn(),
}));
vi.mock("../../src/features/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: "author-a" } }),
}));
beforeEach(() => {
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
  await user.click(screen.getByRole("link", { name: "← My tours" }));
  expect(
    screen.getByRole("alertdialog", { name: "Unsaved changes" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Stay and edit" }));
  expect(explanation).toHaveValue("Keep my unfinished checkpoint.");
  expect(
    screen.queryByRole("alertdialog", { name: "Unsaved changes" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "← My tours" }));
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
