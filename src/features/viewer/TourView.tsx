import type { ReactNode } from "react";
import {
  checkpointLabel,
  type TourContent,
  type Checkpoint,
} from "../../domain/tour";
import { CheckpointContent } from "./CheckpointContent";
type Props = {
  content: TourContent;
  selectedCheckpointId: string | null;
  onSelect: (id: string) => void;
  map?: ReactNode;
  renderPhotos?: (checkpoint: Checkpoint) => ReactNode;
  renderMatching?: (checkpoint: Checkpoint) => ReactNode;
};
export function TourView({
  content,
  selectedCheckpointId,
  onSelect,
  map,
  renderPhotos,
  renderMatching,
}: Props) {
  const index = content.checkpoints.findIndex(
    (c) => c.id === selectedCheckpointId,
  );
  const selected = content.checkpoints[index];
  return (
    <div className="tour-view">
      <header className="tour-heading">
        <h1>{content.title || "Untitled tour"}</h1>
        <p className="prose introduction">{content.introduction}</p>
        <p className="tour-meta">
          {content.checkpoints.length} checkpoints{" "}
          <span aria-hidden="true">·</span> Follow the suggested order or
          explore freely.
        </p>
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
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {!content.checkpoints.length && <p>No checkpoints yet.</p>}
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
                photos={renderPhotos?.(selected)}
              />
              {renderMatching?.(selected)}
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
            </>
          ) : (
            <p>Select a checkpoint to explore it.</p>
          )}
        </div>
        {map && <div className="viewer-map">{map}</div>}
      </div>
    </div>
  );
}
