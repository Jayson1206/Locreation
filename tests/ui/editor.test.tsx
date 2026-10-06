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
  expect(
    screen.getByRole("button", { name: "Publish", exact: true }),
  ).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      "tour",
      1,
      expect.objectContaining({ title: "Edited title" }),
    ),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Publish", exact: true }),
    ).toBeEnabled(),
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
