import { useEffect, useState } from "react";
import { Link, useBlocker, useParams } from "react-router-dom";
import { newCheckpoint, type TourSummary } from "../../domain/tour";
import { validateContent, type ValidationIssue } from "../../domain/validation";
import { listTours, publishTour, unpublishTour } from "../tours/api";
import { TourView } from "../viewer/TourView";
import { CheckpointFields } from "./CheckpointFields";
import { CheckpointList } from "./CheckpointList";
import { useDraft } from "./useDraft";
export function TourEditor() {
  const { tourId = "" } = useParams();
  return <Editor key={tourId} tourId={tourId} />;
}
function Editor({ tourId }: { tourId: string }) {
  const draft = useDraft(tourId),
    [publication, setPublication] = useState<TourSummary | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<string | null>(null),
    [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [preview, setPreview] = useState(false),
    [selected, setSelected] = useState(""),
    [discard, setDiscard] = useState(false),
    [withdraw, setWithdraw] = useState(false);
  const blocker = useBlocker(draft.dirty);
  useEffect(() => {
    let active = true;
    listTours()
      .then((tours) => {
        if (active) setPublication(tours.find((t) => t.id === tourId) ?? null);
      })
      .catch(() => {
        if (active)
          setMessage(
            "Publication status could not be loaded. Refresh before publishing.",
          );
      });
    return () => {
      active = false;
    };
  }, [tourId]);
  if (!draft.content)
    return (
      <section className="page">
        {draft.status === "loading" ? (
          <p role="status">Loading your draft…</p>
        ) : (
          <>
            <h1>Draft unavailable</h1>
            <p role="alert">{draft.message}</p>
            <button onClick={draft.reload}>Try again</button>
          </>
        )}
      </section>
    );
  const content = draft.content,
    checkpoint =
      content.checkpoints.find((c) => c.id === selected) ??
      content.checkpoints[0];
  function addCheckpoint() {
    if (content.checkpoints.length >= 100) return;
    const checkpoint = newCheckpoint();
    draft.updateContent({
      ...content,
      checkpoints: [...content.checkpoints, checkpoint],
    });
    setSelected(checkpoint.id);
  }
  function moveCheckpoint(id: string, direction: -1 | 1) {
    const checkpoints = [...content.checkpoints];
    const from = checkpoints.findIndex((c) => c.id === id),
      to = from + direction;
    if (from < 0 || to < 0 || to >= checkpoints.length) return;
    setSelected(checkpoint?.id ?? id);
    [checkpoints[from], checkpoints[to]] = [checkpoints[to], checkpoints[from]];
    draft.updateContent({ ...content, checkpoints });
  }
  function removeCheckpoint(id: string) {
    const index = content.checkpoints.findIndex((c) => c.id === id);
    if (index < 0) return;
    const checkpoints = content.checkpoints.filter((c) => c.id !== id);
    if (checkpoint?.id === id)
      setSelected((checkpoints[index] ?? checkpoints[index - 1])?.id ?? "");
    draft.updateContent({ ...content, checkpoints });
  }
  async function publish() {
    if (
      !draft.content ||
      !draft.draft ||
      draft.dirty ||
      busy ||
      draft.status === "saving"
    )
      return;
    const errors = validateContent(draft.content, "publish");
    setIssues(errors);
    if (errors.length) return;
    setBusy(true);
    setMessage(null);
    try {
      const p = await publishTour(tourId, draft.draft.revision);
      setPublication({
        id: tourId,
        title: draft.content.title,
        revision: draft.draft.revision,
        updatedAt: draft.draft.updatedAt,
        shareId: p.shareId,
        publishedDraftRevision: draft.draft.revision,
        isPublished: true,
      });
      setMessage("Tour published. Your link is ready to share.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Publishing failed.");
    } finally {
      setBusy(false);
    }
  }
  async function unpublish() {
    setBusy(true);
    setMessage(null);
    try {
      await unpublishTour(tourId);
      setPublication((p) => (p ? { ...p, isPublished: false } : p));
      setWithdraw(false);
      setMessage("Tour unpublished. Your draft is unchanged.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not unpublish.");
    } finally {
      setBusy(false);
    }
  }
  const link = publication?.shareId
    ? window.location.origin + "/t/" + publication.shareId
    : null;
  return (
    <section className="page editor-page">
      <Link to="/author" className="back-link">
        ← My tours
      </Link>
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {publication?.isPublished ? "Published tour" : "Private draft"}
          </p>
          <h1>
            {preview ? "Preview your tour" : content.title || "Untitled tour"}
          </h1>
        </div>
        <div className="actions">
          <button onClick={() => setPreview(!preview)}>
            {preview ? "Return to editing" : "Preview"}
          </button>
          <button
            disabled={
              !draft.dirty ||
              busy ||
              draft.status === "saving" ||
              draft.status === "conflict"
            }
            onClick={() => {
              setIssues([]);
              void draft.save();
            }}
          >
            {draft.status === "saving" ? "Saving…" : "Save draft"}
          </button>
          <button
            className="primary"
            disabled={
              draft.dirty ||
              busy ||
              draft.status === "saving" ||
              !publication ||
              draft.status === "conflict"
            }
            onClick={publish}
          >
            {busy
              ? "Working…"
              : publication?.isPublished
                ? "Publish updates"
                : "Publish"}
          </button>
        </div>
      </div>
      <p role="status" className="save-status">
        {draft.status === "saving"
          ? "Saving the submitted changes…"
          : draft.dirty
            ? "Unsaved changes"
            : draft.message || "All changes saved."}
      </p>
      {draft.recoveryWarning && (
        <div className="notice">
          <p>{draft.recoveryWarning}</p>
          <button onClick={draft.downloadRecovery}>
            Download recovery copy
          </button>
        </div>
      )}
      {(draft.status === "error" || draft.status === "conflict") && (
        <div role="alert" className="error">
          <p>{draft.message}</p>
          <button onClick={() => setDiscard(true)}>Reload saved draft</button>
        </div>
      )}
      {discard && (
        <div className="notice" role="alert">
          <p>
            Reloading replaces the edits shown here. Copy anything you need
            first.
          </p>
          <button
            onClick={() => {
              draft.reload();
              setDiscard(false);
            }}
          >
            Discard edits and reload
          </button>{" "}
          <button onClick={() => setDiscard(false)}>Keep editing</button>
        </div>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {issues.length > 0 && (
        <div className="error" role="alert">
          <h2>Complete these fields before publishing</h2>
          <ul>
            {issues.map((i) => (
              <li key={i.path}>
                {i.path}: {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {link && publication?.isPublished && (
        <div className="share-panel">
          <label>
            Published tour link
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <div className="actions">
            <button
              onClick={() => {
                void navigator.clipboard
                  .writeText(link)
                  .then(() => setMessage("Link copied."))
                  .catch(() =>
                    setMessage(
                      "Could not copy. Select and copy the link above.",
                    ),
                  );
              }}
            >
              Copy link
            </button>
            <a href={link} target="_blank" rel="noreferrer">
              Open tour ↗
            </a>
            <button onClick={() => setWithdraw(true)}>Unpublish</button>
          </div>
        </div>
      )}
      {withdraw && (
        <div className="notice" role="alert">
          <p>
            Unpublish this tour? New visitors will no longer be able to open it.
            Your draft and share link will be kept.
          </p>
          <button disabled={busy} onClick={unpublish}>
            Unpublish tour
          </button>{" "}
          <button disabled={busy} onClick={() => setWithdraw(false)}>
            Keep published
          </button>
        </div>
      )}
      {blocker.state === "blocked" && (
        <div className="notice" role="alertdialog" aria-label="Unsaved changes">
          <p>
            You have unsaved changes. Stay here to save them, or leave with a
            recovery copy in this tab.
          </p>
          <button onClick={() => blocker.reset()}>Stay and edit</button>{" "}
          <button onClick={() => blocker.proceed()}>Leave page</button>
        </div>
      )}
      {preview ? (
        <TourView
          content={content}
          selectedCheckpointId={selected || checkpoint?.id || ""}
          onSelect={setSelected}
        />
      ) : (
        <div className="editor-layout">
          <aside className="editor-guide">
            <CheckpointList
              checkpoints={content.checkpoints}
              selectedId={checkpoint?.id ?? null}
              onSelect={setSelected}
              onAdd={addCheckpoint}
              onMove={moveCheckpoint}
              onRemove={removeCheckpoint}
            />
          </aside>
          <div className="editor-form">
            <fieldset>
              <legend>Tour overview</legend>
              <label>
                Tour title
                <input
                  maxLength={160}
                  value={content.title}
                  onChange={(e) =>
                    draft.updateContent({ ...content, title: e.target.value })
                  }
                />
              </label>
              <label>
                Introduction
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={content.introduction}
                  onChange={(e) =>
                    draft.updateContent({
                      ...content,
                      introduction: e.target.value,
                    })
                  }
                />
              </label>
            </fieldset>
            {checkpoint ? (
              <CheckpointFields
                key={checkpoint.id + ":" + draft.draft?.revision}
                checkpoint={checkpoint}
                input={draft.inputs[checkpoint.id]}
                onCoordinatesChange={(input) =>
                  draft.updateCoordinates(checkpoint.id, input)
                }
                onChange={(c) =>
                  draft.updateContent({
                    ...content,
                    checkpoints: content.checkpoints.map((existing) =>
                      existing.id === c.id ? c : existing,
                    ),
                  })
                }
              />
            ) : (
              <p className="muted">
                Select or add a checkpoint to edit its details.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
