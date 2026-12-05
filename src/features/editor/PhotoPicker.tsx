import { readConfig } from "../../lib/config";
import { useRef, useState } from "react";
import type { Checkpoint, PhotoRef } from "../../domain/tour";
import { prepareImage } from "../media/images";
import { uploadPhoto } from "../media/api";
import { PhotoGallery } from "../media/PhotoGallery";
type Attempt = { file: File; id: string; prepared?: Blob };
export function PhotoPicker({
  tourId,
  checkpoint,
  onUploaded,
  onChange,
  onBusyChange,
  disabled = false,
}: {
  tourId: string;
  checkpoint: Checkpoint;
  onUploaded: (id: string, photo: PhotoRef) => void;
  onChange: (photos: PhotoRef[]) => void;
  onBusyChange: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState<Attempt | null>(null),
    [stage, setStage] = useState<string | null>(null),
    [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const matchingEnabled = readConfig().enablePhotoMatching;
  async function start(attempt: Attempt) {
    if (running.current) return;
    running.current = true;
    onBusyChange(true);
    setError(null);
    setStage("Preparing photo…");
    try {
      const prepared = attempt.prepared ?? (await prepareImage(attempt.file));
      setPending({ ...attempt, prepared });
      setStage("Uploading and processing photo…");
      const result = await uploadPhoto(tourId, attempt.id, prepared);
      onUploaded(checkpoint.id, {
        assetId: result.assetId,
        role: "location",
        description: "",
        ...(matchingEnabled ? { useForMatching: false } : {}),
      });
      setPending(null);
      setStage("Photo uploaded. Save draft to keep it in this checkpoint.");
    } catch (e) {
      setStage(null);
      setError(
        e instanceof Error
          ? e.message
          : "The upload did not finish. Please retry.",
      );
    } finally {
      running.current = false;
      onBusyChange(false);
    }
  }
  return (
    <fieldset className="photo-picker">
      <legend>Checkpoint photos</legend>
      <p className="field-hint">
        Location guidance photos stay visible. Learning illustrations appear
        with the unlocked content.
      </p>
      <p className="field-hint">
        Up to 5 photos. JPEG, PNG or WebP, under 10 MB each. Photos are resized
        and embedded metadata is removed.
      </p>
      <PhotoGallery
        photos={checkpoint.photos}
        scope={{ mode: "author", tourId }}
        renderEditor={(photo, index) => (
          <div className="photo-edit" key={photo.assetId}>
            <label>
              Photo {index + 1} purpose
              <select
                value={photo.role}
                disabled={disabled || running.current}
                onChange={(e) =>
                  onChange(
                    checkpoint.photos.map((p) =>
                      p.assetId === photo.assetId
                        ? {
                            ...p,
                            role: e.target.value as PhotoRef["role"],
                            ...(matchingEnabled ||
                            p.useForMatching !== undefined
                              ? {
                                  useForMatching:
                                    e.target.value === "location"
                                      ? Boolean(p.useForMatching)
                                      : false,
                                }
                              : {}),
                          }
                        : p,
                    ),
                  )
                }
              >
                <option value="location">Location guidance</option>
                <option value="illustration">Learning illustration</option>
              </select>
            </label>
            <label>
              Photo {index + 1} description
              <textarea
                rows={2}
                maxLength={500}
                value={photo.description}
                disabled={disabled || running.current}
                onChange={(e) =>
                  onChange(
                    checkpoint.photos.map((p) =>
                      p.assetId === photo.assetId
                        ? { ...p, description: e.target.value }
                        : p,
                    ),
                  )
                }
              />
            </label>
            {matchingEnabled && (
              <label className="ai-choose">
                <input
                  type="checkbox"
                  checked={photo.useForMatching === true}
                  disabled={
                    disabled || running.current || photo.role !== "location"
                  }
                  onChange={(event) =>
                    onChange(
                      checkpoint.photos.map((item) =>
                        item.assetId === photo.assetId
                          ? { ...item, useForMatching: event.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                Use photo {index + 1} as a checkpoint matching reference
                {photo.role !== "location" && (
                  <small>
                    Only real location guidance photos can be references.
                  </small>
                )}
              </label>
            )}
            <button
              className="danger-button"
              disabled={disabled || running.current}
              onClick={() =>
                onChange(
                  checkpoint.photos.filter((p) => p.assetId !== photo.assetId),
                )
              }
            >
              Remove photo {index + 1}
            </button>
          </div>
        )}
      />
      <label className="upload-label">
        Add checkpoint photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={
            disabled || running.current || checkpoint.photos.length >= 5
          }
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const attempt = { file, id: crypto.randomUUID() };
            setPending(attempt);
            void start(attempt);
          }}
        />
      </label>
      {stage && <p role="status">{stage}</p>}
      {error && (
        <div className="error">
          <p role="alert">{error}</p>
          {pending && (
            <button
              disabled={disabled || running.current}
              onClick={() => void start(pending)}
            >
              Retry upload
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}
