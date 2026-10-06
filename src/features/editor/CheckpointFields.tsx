import { useState } from "react";
import type { Checkpoint } from "../../domain/tour";
export function CheckpointFields({
  checkpoint,
  onChange,
}: {
  checkpoint: Checkpoint;
  onChange: (value: Checkpoint) => void;
}) {
  const [lat, setLat] = useState(checkpoint.coordinates?.lat.toString() ?? ""),
    [lng, setLng] = useState(checkpoint.coordinates?.lng.toString() ?? "");
  function coordinate(a: string, b: string) {
    const latitude = Number(a),
      longitude = Number(b);
    onChange({
      ...checkpoint,
      coordinates:
        a.trim() &&
        b.trim() &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude)
          ? { lat: latitude, lng: longitude }
          : null,
    });
  }
  return (
    <fieldset className="checkpoint-fields">
      <legend>Checkpoint details</legend>
      <label>
        Checkpoint title
        <input
          maxLength={160}
          value={checkpoint.title}
          onChange={(e) => onChange({ ...checkpoint, title: e.target.value })}
        />
      </label>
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
      <div className="coordinate-fields">
        <label>
          Latitude
          <input
            inputMode="decimal"
            type="number"
            step="any"
            min={-90}
            max={90}
            value={lat}
            onChange={(e) => {
              setLat(e.target.value);
              coordinate(e.target.value, lng);
            }}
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
            value={lng}
            onChange={(e) => {
              setLng(e.target.value);
              coordinate(lat, e.target.value);
            }}
          />
        </label>
      </div>
      <p className="field-hint">
        A guidance pin, never an access requirement. Map placement is being
        connected.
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
    </fieldset>
  );
}
