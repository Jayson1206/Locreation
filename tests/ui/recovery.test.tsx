vi.mock("../../src/features/ai/api", () => ({
  getCapabilities: async () => ({ enabled: false }),
  getProposal: async () => null,
}));
import {
  parseAuthoringContext,
  type AuthoringContext,
} from "../../src/domain/authoring";
import { beforeEach, it, expect, vi } from "vitest";
import {
  renderHook,
  waitFor,
  act,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { fixture } from "../fixtures/tour";
import { useDraft } from "../../src/features/editor/useDraft";
import { TourEditor } from "../../src/features/editor/TourEditor";
const mocks = vi.hoisted(() => ({
  getDraft: vi.fn(),
  saveDraft: vi.fn(),
  listTours: vi.fn(),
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
  publishTour: vi.fn(),
  unpublishTour: vi.fn(),
}));
vi.mock("../../src/features/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: "a" } }),
}));
const key = "tour:recovery:a:tour";
beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 2,
    content: fixture(),
    updatedAt: "2026-10-06T00:00:00Z",
  });
  mocks.listTours.mockResolvedValue([{ id: "tour", isPublished: false }]);
});
it("preserves the original recovery revision through two remounts", async () => {
  sessionStorage.setItem(
    key,
    JSON.stringify({
      baseRevision: 1,
      content: { ...fixture(), title: "Stale work" },
    }),
  );
  const first = renderHook(() => useDraft("tour"));
  await waitFor(() => expect(first.result.current.status).toBe("conflict"));
  expect(JSON.parse(sessionStorage.getItem(key)!).baseRevision).toBe(1);
  first.unmount();
  const second = renderHook(() => useDraft("tour"));
  await waitFor(() => expect(second.result.current.status).toBe("conflict"));
  await act(() => second.result.current.save());
  expect(mocks.saveDraft).not.toHaveBeenCalled();
});
it("restores text even when an unsaved coordinate is invalid", async () => {
  const content = fixture();
  content.title = "Do not lose this";
  content.checkpoints[0].coordinates.lat = 91;
  sessionStorage.setItem(key, JSON.stringify({ baseRevision: 2, content }));
  const hook = renderHook(() => useDraft("tour"));
  await waitFor(() =>
    expect(hook.result.current.content?.title).toBe("Do not lose this"),
  );
  await act(() => hook.result.current.save());
  expect(mocks.saveDraft).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(key)).toContain("Do not lose this");
});
it("keeps a partial coordinate dirty through preview and refuses to save an incomplete pair", async () => {
  const content = {
    ...fixture(),
    checkpoints: [{ ...fixture().checkpoints[0], coordinates: null }],
  };
  mocks.getDraft.mockResolvedValue({
    id: "tour",
    revision: 2,
    content,
    updatedAt: "2026-10-06T00:00:00Z",
  });
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/author/tours/:tourId", element: <TourEditor /> }],
        { initialEntries: ["/author/tours/tour"] },
      )}
    />,
  );
  const user = userEvent.setup();
  const latitude = await screen.findByLabelText("Latitude");
  await user.type(latitude, "0");
  expect(
    screen.getByRole("status", { name: "Draft save status" }),
  ).toHaveTextContent("Unsaved changes");
  await user.click(screen.getByRole("button", { name: "Preview" }));
  await user.click(screen.getByRole("button", { name: "Return to editing" }));
  expect(screen.getByLabelText("Latitude")).toHaveValue(0);
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  expect(mocks.saveDraft).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(key)).toContain('"lat":"0"');
});
