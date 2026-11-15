import { eligibleMatchingPhotos } from "../matching/types";
import { readConfig } from "../../lib/config";
import { AiAuthoringPanel } from "../ai/AiProposalReview";
import { AuthoringBrief } from "../ai/AuthoringBrief";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useBlocker, useParams } from "react-router-dom";
import { newCheckpoint, type TourSummary } from "../../domain/tour";
import { validateContent, type ValidationIssue } from "../../domain/validation";
import { listTours, publishTour, unpublishTour } from "../tours/api";
import { TourView } from "../viewer/TourView";
import { CheckpointFields } from "./CheckpointFields";
import { CheckpointList } from "./CheckpointList";
import { useDraft } from "./useDraft";
import { PhotoPicker } from "./PhotoPicker";
import { CheckpointMap } from "../maps/CheckpointMap";
import { PhotoGallery } from "../media/PhotoGallery";
const DraftPhotoMatchPanel = lazy(() =>
  import("../matching/PhotoMatchPanel").then((module) => ({
    default: module.DraftPhotoMatchPanel,
  })),
);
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
  const [uploading, setUploading] = useState(false);
  const [reviewDirty, setReviewDirty] = useState(false);
  const hasUnsavedChanges = draft.dirty || draft.contextDirty;
  const blocker = useBlocker(hasUnsavedChanges || uploading || reviewDirty);
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);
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
      hasUnsavedChanges ||
      busy ||
      uploading ||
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
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden="true"
        >
          <path d="M19 12H5m5-5-5 5 5 5" />
        </svg>
        My tours
      </Link>
      <div className="editor-title">
        <div>
          <p
            className={
              "tour-status " +
              (publication?.isPublished ? "status-published" : "status-draft")
            }
          >
            {publication?.isPublished ? "Published tour" : "Private draft"}
          </p>
          <h1>
            {preview ? "Preview your tour" : content.title || "Untitled tour"}
          </h1>
        </div>
      </div>
      <div className="editor-toolbar">
        <p
          role="status"
          aria-label="Draft save status"
          className="save-status"
          data-state={
            draft.status === "error" || draft.status === "conflict"
              ? "error"
              : hasUnsavedChanges
                ? "dirty"
                : "saved"
          }
        >
          {draft.status === "saving"
            ? "Saving the submitted changes…"
            : hasUnsavedChanges
              ? draft.dirty
                ? "Unsaved changes"
                : "Unsaved source notes"
              : draft.message || "All changes saved."}
        </p>
        <div className="actions">
          <button
            className="secondary"
            disabled={uploading}
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Return to editing" : "Preview"}
          </button>
          <button
            className="save-button"
            disabled={
              !hasUnsavedChanges ||
              busy ||
              uploading ||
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
              hasUnsavedChanges ||
              busy ||
              uploading ||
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
      {!preview && (
        <nav className="editor-section-nav" aria-label="Editing sections">
          <a href="#editor-overview">Experience details</a>
          <a href="#editor-checkpoint">Checkpoint editor</a>
          <a href="#editor-ai">Private brief &amp; AI</a>
        </nav>
      )}
      {preview && (
        <p className="notice preview-guidance">
          Private preview. Try unlocking the content as a learner would. Return
          to editing to make changes; publishing is a separate step.
        </p>
      )}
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
            <button className="danger-button" onClick={() => setWithdraw(true)}>
              Unpublish
            </button>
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
            You have unfinished changes or an upload. Leaving cancels any
            selected file. Saved recovery covers text and photo references. Stay
            here to save, or leave with a recovery copy in this tab. Unapplied
            AI review edits are not included in recovery.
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
          map={
            <CheckpointMap
              checkpoints={content.checkpoints}
              selectedCheckpointId={checkpoint?.id ?? null}
              mode="viewer"
              onSelect={setSelected}
            />
          }
          renderMatching={
            readConfig().enablePhotoMatching
              ? (checkpoint, onMatched) =>
                  eligibleMatchingPhotos(checkpoint).length ? (
                    <Suspense
                      fallback={
                        <p role="status">Loading optional photo comparison…</p>
                      }
                    >
                      <DraftPhotoMatchPanel
                        draft={draft}
                        checkpoint={checkpoint}
                        onMatched={onMatched}
                        uploading={uploading}
                      />
                    </Suspense>
                  ) : null
              : undefined
          }
          renderPhotos={(_, photos) => (
            <PhotoGallery photos={photos} scope={{ mode: "author", tourId }} />
          )}
        />
      ) : (
        <div className="editor-layout">
          <aside className="editor-guide">
            <fieldset className="checkpoint-navigation" disabled={uploading}>
              <CheckpointList
                checkpoints={content.checkpoints}
                selectedId={checkpoint?.id ?? null}
                onSelect={setSelected}
                onAdd={addCheckpoint}
                onMove={moveCheckpoint}
                onRemove={removeCheckpoint}
              />
            </fieldset>
          </aside>
          <div className="editor-form">
            <fieldset
              className="form-section tour-overview"
              id="editor-overview"
            >
              <legend>Experience details</legend>
              <p className="field-hint">
                This title and introduction are shown to learners. Say what they
                will explore and what they should do.
              </p>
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
              <>
                <div
                  className="selected-checkpoint-heading"
                  id="editor-checkpoint"
                >
                  <h2>
                    Checkpoint{" "}
                    {content.checkpoints.findIndex(
                      (c) => c.id === checkpoint.id,
                    ) + 1}
                  </h2>
                  <p>{checkpoint.title || "Untitled checkpoint"}</p>
                </div>
                <CheckpointFields
                  map={
                    <CheckpointMap
                      checkpoints={content.checkpoints}
                      selectedCheckpointId={checkpoint?.id ?? null}
                      mode="author"
                      onSelect={(id) => {
                        if (!uploading) setSelected(id);
                      }}
                      onPositionChange={(id, position) =>
                        draft.updateCoordinates(id, {
                          lat: String(position.lat),
                          lng: String(position.lng),
                        })
                      }
                    />
                  }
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
                <PhotoPicker
                  key={checkpoint.id}
                  tourId={tourId}
                  checkpoint={checkpoint}
                  onUploaded={draft.appendPhoto}
                  onBusyChange={setUploading}
                  disabled={
                    draft.status === "saving" || draft.status === "conflict"
                  }
                  onChange={(photos) =>
                    draft.updateContent({
                      ...content,
                      checkpoints: content.checkpoints.map((c) =>
                        c.id === checkpoint.id ? { ...c, photos } : c,
                      ),
                    })
                  }
                />
              </>
            ) : (
              <p className="muted">
                Select or add a checkpoint to edit its details.
              </p>
            )}
          </div>
        </div>
      )}
      <section
        hidden={preview}
        className="ai-editor-region"
        id="editor-ai"
        aria-label="Private brief and AI assistance"
      >
        <AuthoringBrief
          content={content}
          context={draft.context}
          selectedCheckpointId={checkpoint?.id ?? null}
          onChange={draft.updateContext}
        />
        <AiAuthoringPanel
          key={draft.ownerKey}
          draft={draft}
          uploading={uploading}
          onReviewDirtyChange={setReviewDirty}
        />
      </section>
    </section>
  );
}
