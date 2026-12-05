import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { App } from "../../src/app/App";
import { AuthProvider } from "../../src/features/auth/AuthProvider";
import { RequireAuthor } from "../../src/features/auth/RequireAuthor";
import { AuthCallback } from "../../src/features/auth/AuthCallback";
import { safeReturnPath } from "../../src/features/auth/return-path";
const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  exchange: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock("../../src/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
      exchangeCodeForSession: mocks.exchange,
    },
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: mocks.unsubscribe } },
  });
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
});
describe("author authentication", () => {
  it("keeps the visible account in sync with sign-in changes and sign-out", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Routes>
            <Route element={<App />}>
              <Route path="/" element={<p>Account check</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalled());
    expect(screen.queryByText("Signed in as")).not.toBeInTheDocument();
    const notify = mocks.onAuthStateChange.mock.calls[0][0];
    act(() =>
      notify("SIGNED_IN", {
        user: { id: "author-a", email: "author-a@example.test" },
      }),
    );
    expect(screen.getByText("Signed in as")).toBeVisible();
    expect(screen.getByText("author-a@example.test")).toBeVisible();
    act(() =>
      notify("SIGNED_IN", {
        user: { id: "author-b", email: "author-b@example.test" },
      }),
    );
    expect(screen.queryByText("author-a@example.test")).not.toBeInTheDocument();
    expect(screen.getByText("author-b@example.test")).toBeVisible();
    act(() => notify("SIGNED_OUT", null));
    expect(screen.queryByText("Signed in as")).not.toBeInTheDocument();
    expect(screen.queryByText("author-b@example.test")).not.toBeInTheDocument();
  });
  it("does not redirect before the initial session resolves", async () => {
    let done: (v: unknown) => void = () => {};
    mocks.getSession.mockReturnValue(
      new Promise((resolve) => {
        done = resolve;
      }),
    );
    render(
      <MemoryRouter initialEntries={["/author"]}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuthor />}>
              <Route path="/author" element={<p>Private editor</p>} />
            </Route>
            <Route path="/sign-in" element={<p>Sign in page</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByText("Sign in page")).not.toBeInTheDocument();
    done({ data: { session: null }, error: null });
    expect(await screen.findByText("Sign in page")).toBeVisible();
  });
  it("allows a signed-in author into the editor", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: "author" } } },
      error: null,
    });
    render(
      <MemoryRouter>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuthor />}>
              <Route path="/" element={<p>Private editor</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Private editor")).toBeVisible();
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/auth/callback",
    "/sign-in",
    "/author/../sign-in",
  ])("rejects unsafe return path %s", (p) =>
    expect(safeReturnPath(p)).toBe("/author"),
  );
  it("allows an internal editor path", () =>
    expect(safeReturnPath("/author/tours/abc")).toBe("/author/tours/abc"));
  it("reports cancelled sign-in without attempting exchange", async () => {
    render(
      <MemoryRouter initialEntries={["/auth/callback?error=access_denied"]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("cancelled");
    expect(mocks.exchange).not.toHaveBeenCalled();
  });
  it("reports a failed code exchange with a retry link", async () => {
    mocks.exchange.mockResolvedValue({ error: new Error("invalid grant") });
    render(
      <MemoryRouter initialEntries={["/auth/callback?code=test-code"]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("could not"),
    );
    expect(
      screen.getByRole("link", { name: "Try signing in again" }),
    ).toHaveAttribute("href", "/sign-in");
  });
});
