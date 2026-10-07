import { useState } from "react";
import { checkpointLabel, type Checkpoint } from "../../domain/tour";

type Props = {
  checkpoints: Checkpoint[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
};

export function CheckpointList({
  checkpoints,
  selectedId,
  onSelect,
  onAdd,
  onMove,
  onRemove,
}: Props) {
  const [removing, setRemoving] = useState<string | null>(null);
  const pending = checkpoints.find((c) => c.id === removing);
  return (
    <nav className="author-checkpoints" aria-label="Edit checkpoints">
      <h2>Checkpoints</h2>
      <p className="field-hint">
        The first checkpoint is Start, the last is Finish. Learners can open any
        checkpoint.
      </p>
      <ol>
        {checkpoints.map((c, index) => {
          const title = c.title || "Untitled checkpoint";
          return (
            <li key={c.id}>
              <button
                className={
                  c.id === selectedId
                    ? "checkpoint-link selected"
                    : "checkpoint-link"
                }
                aria-current={c.id === selectedId ? "step" : undefined}
                aria-label={`Edit checkpoint ${index + 1}: ${title}`}
                onClick={() => onSelect(c.id)}
              >
                <span className="checkpoint-number">{index + 1}</span>
                <span>
                  {title}
                  {checkpointLabel(index, checkpoints.length) && (
                    <small>{checkpointLabel(index, checkpoints.length)}</small>
                  )}
                </span>
              </button>
              <div className="checkpoint-actions">
                <button
                  disabled={index === 0}
                  aria-label={`Move ${title} up`}
                  onClick={() => onMove(c.id, -1)}
                >
                  ↑
                </button>
                <button
                  disabled={index === checkpoints.length - 1}
                  aria-label={`Move ${title} down`}
                  onClick={() => onMove(c.id, 1)}
                >
                  ↓
                </button>
                <button
                  aria-label={`Remove ${title}`}
                  onClick={() => setRemoving(c.id)}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {checkpoints.length === 0 && <p>No checkpoints yet. Add one to begin.</p>}
      <button disabled={checkpoints.length >= 100} onClick={onAdd}>
        Add checkpoint
      </button>
      {checkpoints.length >= 100 && (
        <p className="field-hint">
          This tour has reached the limit of 100 checkpoints.
        </p>
      )}
      {pending && (
        <div
          className="notice"
          role="alertdialog"
          aria-label="Remove checkpoint"
        >
          <p>
            Remove {pending.title || "this checkpoint"} from the draft? Its text
            and photo references will be removed when you save. The published
            tour stays unchanged until you publish updates.
          </p>
          <button
            onClick={() => {
              onRemove(pending.id);
              setRemoving(null);
            }}
          >
            Remove checkpoint
          </button>{" "}
          <button onClick={() => setRemoving(null)}>Keep checkpoint</button>
        </div>
      )}
    </nav>
  );
}
