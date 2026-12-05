import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { TourSummary } from "../../domain/tour";
import { createTour, listTours } from "./api";
import { useAuth } from "../auth/auth-context";
export function Dashboard() {
  const [tours, setTours] = useState<TourSummary[] | null>(null),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0),
    pendingId = useRef<string | null>(null),
    navigate = useNavigate(),
    auth = useAuth();
  useEffect(() => {
    let active = true;
    listTours()
      .then((data) => {
        if (active) {
          setTours(data);
          setError(null);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  async function create() {
    setBusy(true);
    setError(null);
    pendingId.current ??= crypto.randomUUID();
    try {
      const tour = await createTour(pendingId.current);
      navigate("/author/tours/" + tour.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the tour.");
      setBusy(false);
    }
  }
  return (
    <section className="page dashboard-page">
      <div className="page-heading">
        <div>
          <h1>My tours</h1>
          <p>Shape a route, add the learning, then share it.</p>
        </div>
        <div className="actions">
          <button className="primary" disabled={busy} onClick={create}>
            {busy ? "Creating…" : "Create a tour"}
          </button>
          <button
            onClick={() => {
              void auth.signOut().catch((e) => setError(e.message));
            }}
          >
            Sign out
          </button>
        </div>
      </div>
      {error && (
        <div role="alert" className="error">
          <p>{error}</p>
          {!tours && (
            <button onClick={() => setAttempt((a) => a + 1)}>Try again</button>
          )}
        </div>
      )}
      {!tours && !error && <p role="status">Loading your tours…</p>}
      {tours?.length === 0 && (
        <div className="empty-state">
          <h2>Your first tour starts here</h2>
          <p>
            Choose a place you know. You can save an unfinished draft and return
            whenever you like.
          </p>
        </div>
      )}
      <div className="tour-list">
        {tours?.map((t) => (
          <article className="tour-row" key={t.id}>
            <div className="tour-row-main">
              <h2>
                <Link to={"/author/tours/" + t.id}>
                  {t.title || "Untitled tour"}
                </Link>
              </h2>
              <div className="tour-row-topline">
                <span
                  className={
                    "tour-status " +
                    (t.isPublished
                      ? t.revision === t.publishedDraftRevision
                        ? "status-published"
                        : "status-changed"
                      : "status-draft")
                  }
                >
                  {t.isPublished
                    ? t.revision === t.publishedDraftRevision
                      ? "Published"
                      : "Unpublished changes"
                    : "Private draft"}
                </span>
                <p className="muted">
                  Saved{" "}
                  <time dateTime={t.updatedAt}>
                    {new Date(t.updatedAt).toLocaleString()}
                  </time>
                </p>
              </div>
            </div>
            <div className="actions tour-row-actions">
              <Link className="button secondary" to={"/author/tours/" + t.id}>
                Edit tour
              </Link>
              {t.isPublished && (
                <Link to={"/t/" + t.shareId}>View published tour</Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
