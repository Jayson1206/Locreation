import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  checkpointLabel,
  type TourContent,
  type Checkpoint,
  type PhotoRef,
} from "../../domain/tour";
import { CheckpointContent } from "./CheckpointContent";
type Props = {
  content: TourContent;
  selectedCheckpointId: string | null;
  onSelect: (id: string) => void;
  map?: ReactNode;
  renderPhotos?: (checkpoint: Checkpoint, photos: PhotoRef[]) => ReactNode;
  renderMatching?: (checkpoint: Checkpoint, onMatched: () => void) => ReactNode;
  visitKey?: string;
};
function readReveals(key: string | undefined, content: TourContent): string[] {
  if (!key) return [];
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(saved)
      ? content.checkpoints.filter((c) => saved.includes(c.id)).map((c) => c.id)
      : [];
  } catch {
    return [];
  }
}
export function TourView(props: Props) {
  // A different publication starts a separate visit; previews stay in memory.
  return <TourVisit key={props.visitKey ?? "preview"} {...props} />;
}
function TourVisit({
  content,
  selectedCheckpointId,
  onSelect,
  map,
  renderPhotos,
  renderMatching,
  visitKey,
}: Props) {
  const storageKey = visitKey ? "locreation:reveals:" + visitKey : undefined;
  const [revealed, setRevealed] = useState(() =>
    readReveals(storageKey, content),
  );
  const titleRef = useRef<HTMLHeadingElement>(null);
  const checkpointRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLHeadingElement>(null);
  const previousSelection = useRef(selectedCheckpointId);
  const focusAfterUnlock = useRef<string | null>(null);
  const id = useId();
  const index = content.checkpoints.findIndex(
    (c) => c.id === selectedCheckpointId,
  );
  const selected = content.checkpoints[index];
  function focusCheckpoint() {
    checkpointRef.current?.focus({ preventScroll: true });
    checkpointRef.current?.scrollIntoView?.({ block: "start" });
  }
  useEffect(() => {
    if (previousSelection.current !== selectedCheckpointId) {
      previousSelection.current = selectedCheckpointId;
      focusCheckpoint();
    }
  }, [selectedCheckpointId]);
  useEffect(() => {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(revealed));
    } catch {
      // Reveals still work in memory if this browser disallows storage.
    }
  }, [storageKey, revealed]);
  useEffect(() => {
    if (focusAfterUnlock.current === selectedCheckpointId) {
      focusAfterUnlock.current = null;
      contentRef.current?.focus({ preventScroll: true });
      contentRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: window.matchMedia?.("(prefers-reduced-motion: no-preference)")
          ?.matches
          ? "smooth"
          : "instant",
      });
    }
  }, [revealed, selectedCheckpointId]);
  function unlock(checkpointId: string, focus = false) {
    if (focus) focusAfterUnlock.current = checkpointId;
    setRevealed((old) =>
      old.includes(checkpointId) ? old : [...old, checkpointId],
    );
  }
  const matching = selected
    ? renderMatching?.(selected, () => unlock(selected.id))
    : null;
  const longIntroduction = content.introduction.length > 360;
  return (
    <div className="tour-view">
      <header className="tour-heading">
        <h1 ref={titleRef} tabIndex={-1}>
          {content.title || "Untitled tour"}
        </h1>
        {content.introduction.trim() &&
          (longIntroduction ? (
            <details className="experience-introduction">
              <summary>About this experience</summary>
              <p className="prose introduction">{content.introduction}</p>
            </details>
          ) : (
            <p className="prose introduction">{content.introduction}</p>
          ))}
        <p className="tour-meta">
          {content.checkpoints.length} checkpoints{" "}
          <span aria-hidden="true">·</span> Follow the suggested order or
          explore freely.
        </p>
        {content.checkpoints.length > 0 && (
          <div className="experience-start">
            <div>
              <h2>How to explore</h2>
              <p>
                Find each place using the directions and location photos.
                Compare your own photo to unlock its story and activity, or
                choose “Unlock anyway” at any time.
              </p>
            </div>
            <button
              className="primary"
              onClick={() => {
                const first = content.checkpoints[0].id;
                if (selectedCheckpointId === first) focusCheckpoint();
                else onSelect(first);
              }}
            >
              Start experience
            </button>
          </div>
        )}
      </header>
      <div className="viewer-grid">
        <aside className="route-panel">
          <h2>Your route</h2>
          <label className="compact-route-picker">
            Choose a checkpoint
            <select
              value={selected?.id ?? ""}
              onChange={(e) => onSelect(e.target.value)}
              disabled={!content.checkpoints.length}
            >
              {!content.checkpoints.length && (
                <option value="">No checkpoints yet</option>
              )}
              {content.checkpoints.map((c, i) => (
                <option key={c.id} value={c.id}>
                  {i + 1}. {c.title || "Untitled checkpoint"}
                  {checkpointLabel(i, content.checkpoints.length)
                    ? " · " + checkpointLabel(i, content.checkpoints.length)
                    : ""}
                </option>
              ))}
            </select>
          </label>
          <ol className="checkpoint-list">
            {content.checkpoints.map((c, i) => (
              <li key={c.id}>
                <button
                  className={
                    c.id === selectedCheckpointId
                      ? "checkpoint-link selected"
                      : "checkpoint-link"
                  }
                  onClick={() => onSelect(c.id)}
                  aria-current={
                    c.id === selectedCheckpointId ? "step" : undefined
                  }
                >
                  <span className="checkpoint-number">{i + 1}</span>
                  <span>
                    {c.title || "Untitled checkpoint"}
                    {checkpointLabel(i, content.checkpoints.length) && (
                      <small>
                        {checkpointLabel(i, content.checkpoints.length)}
                      </small>
                    )}
                    {revealed.includes(c.id) && (
                      <small className="route-unlocked">Content unlocked</small>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {!content.checkpoints.length && <p>No checkpoints yet.</p>}
          {content.checkpoints.length > 0 && (
            <p className="field-hint">
              You can open any checkpoint. Unlocking content does not record a
              visit.
            </p>
          )}
        </aside>
        <div className="reader-panel">
          {selected ? (
            <>
              <div className="reader-position">
                <span>
                  Checkpoint {index + 1} of {content.checkpoints.length}
                </span>
                {checkpointLabel(index, content.checkpoints.length) && (
                  <span className="checkpoint-label">
                    {checkpointLabel(index, content.checkpoints.length)}
                  </span>
                )}
              </div>
              <CheckpointContent
                checkpoint={selected}
                headingRef={checkpointRef}
                contentRef={contentRef}
                revealed={revealed.includes(selected.id)}
                onUnlock={() => unlock(selected.id, true)}
                locationPhotos={renderPhotos?.(
                  selected,
                  selected.photos.filter((photo) => photo.role === "location"),
                )}
                illustrationPhotos={
                  revealed.includes(selected.id)
                    ? renderPhotos?.(
                        selected,
                        selected.photos.filter(
                          (photo) => photo.role === "illustration",
                        ),
                      )
                    : undefined
                }
                matching={matching}
                mapLink={
                  map ? (
                    <a href={"#" + id + "-map"}>View guidance map</a>
                  ) : undefined
                }
              />
              <nav className="step-navigation" aria-label="Suggested order">
                <button
                  className="secondary"
                  disabled={index === 0}
                  onClick={() => onSelect(content.checkpoints[index - 1].id)}
                >
                  Previous checkpoint
                </button>
                <span>
                  {index + 1} of {content.checkpoints.length}
                </span>
                <button
                  className="primary"
                  disabled={index === content.checkpoints.length - 1}
                  onClick={() => onSelect(content.checkpoints[index + 1].id)}
                >
                  Next checkpoint
                </button>
              </nav>
              {index === content.checkpoints.length - 1 && (
                <div className="route-ending">
                  <p>
                    <strong>End of the suggested route</strong>
                  </p>
                  <p>Revisit any checkpoint or return to the introduction.</p>
                  <button
                    className="secondary"
                    onClick={() => {
                      titleRef.current?.focus({ preventScroll: true });
                      titleRef.current?.scrollIntoView?.({ block: "start" });
                    }}
                  >
                    Back to overview
                  </button>
                </div>
              )}
            </>
          ) : (
            <p>Select a checkpoint to explore it.</p>
          )}
        </div>
        {map && (
          <div className="viewer-map" id={id + "-map"} tabIndex={-1}>
            {map}
            <button
              className="secondary return-to-checkpoint"
              onClick={focusCheckpoint}
            >
              Return to checkpoint
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
