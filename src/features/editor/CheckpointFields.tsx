import type { ReactNode } from "react";
import type { Checkpoint } from "../../domain/tour";
import { coordinateError, type CoordinateInput } from "./coordinates";
export function CheckpointFields({
  checkpoint,
  input,
  onCoordinatesChange,
  onChange,
  map,
}: {
  checkpoint: Checkpoint;
  input: CoordinateInput;
  onCoordinatesChange: (value: CoordinateInput) => void;
  onChange: (value: Checkpoint) => void;
  map?: ReactNode;
}) {
  const coordinateIssue = coordinateError(input),
    errorId = "coordinate-error-" + checkpoint.id;
  return (
    <fieldset className="form-section checkpoint-fields">
      <legend>Checkpoint details</legend>
      <label>
        Checkpoint title
        <input
          maxLength={160}
          value={checkpoint.title}
          onChange={(e) => onChange({ ...checkpoint, title: e.target.value })}
        />
      </label>
      <section
        className="field-section location-section"
        aria-label="Location guidance"
      >
        <h3>Location guidance</h3>
        <p className="field-hint">
          Always visible to learners, so they can find this place before
          unlocking its content.
        </p>
        <label>
          How to find this checkpoint
          <textarea
            rows={3}
            maxLength={2000}
            value={checkpoint.locationDescription}
            onChange={(e) =>
              onChange({ ...checkpoint, locationDescription: e.target.value })
            }
          />
        </label>
        <p className="field-hint">
          Describe nearby landmarks and what to look for.
        </p>
        {map}
        <div className="coordinate-fields">
          <label>
            Latitude
            <input
              inputMode="decimal"
              type="number"
              step="any"
              min={-90}
              max={90}
              aria-invalid={!!coordinateIssue}
              aria-describedby={coordinateIssue ? errorId : undefined}
              value={input.lat}
              onChange={(e) =>
                onCoordinatesChange({ ...input, lat: e.target.value })
              }
            />
          </label>
          <label>
            Longitude
            <input
              inputMode="decimal"
              type="number"
              step="any"
              min={-180}
              max={180}
              aria-invalid={!!coordinateIssue}
              aria-describedby={coordinateIssue ? errorId : undefined}
              value={input.lng}
              onChange={(e) =>
                onCoordinatesChange({ ...input, lng: e.target.value })
              }
            />
          </label>
        </div>
        {coordinateIssue && (
          <p id={errorId} className="field-error">
            {coordinateIssue}
          </p>
        )}
        <p className="field-hint">
          A guidance pin, never an access requirement. Click the map or enter
          coordinates here.
        </p>
      </section>
      <section
        className="field-section learning-section"
        aria-label="Learning content"
      >
        <h3>Learning content</h3>
        <p className="field-hint">
          The explanation and activity appear after a successful photo
          comparison or manual unlock. Both paths reveal the same content.
        </p>
        <label>
          Educational explanation
          <textarea
            rows={7}
            maxLength={6000}
            value={checkpoint.explanation}
            onChange={(e) =>
              onChange({ ...checkpoint, explanation: e.target.value })
            }
          />
        </label>
        <label>
          Activity prompt <span className="muted">(optional)</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={checkpoint.activityPrompt}
            onChange={(e) =>
              onChange({ ...checkpoint, activityPrompt: e.target.value })
            }
          />
        </label>
      </section>
    </fieldset>
  );
}
