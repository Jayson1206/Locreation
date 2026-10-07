import { useEffect, useState, type ReactNode } from "react";
import type { PhotoRef } from "../../domain/tour";
import { signPhotos, type SignRequest, type SignedMedia } from "./api";
export type PhotoScope =
  | { mode: "author"; tourId: string }
  | { mode: "public"; shareId: string; revision: number };
export function PhotoGallery({
  photos,
  scope,
  renderEditor,
}: {
  photos: PhotoRef[];
  scope: PhotoScope;
  renderEditor?: (photo: PhotoRef, index: number) => ReactNode;
}) {
  const identity = JSON.stringify({
    ...scope,
    assetIds: photos.map((p) => p.assetId),
  });
  const [signed, setSigned] = useState<SignedMedia[]>([]),
    [error, setError] = useState<string | null>(null),
    [loading, setLoading] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const request = JSON.parse(identity) as SignRequest;
    if (!request.assetIds.length) {
      setSigned([]);
      return;
    }
    setLoading(true);
    setError(null);
    signPhotos(request)
      .then((result) => {
        if (alive) setSigned(result);
      })
      .catch((e) => {
        if (alive) {
          setSigned([]);
          setError(
            e instanceof Error ? e.message : "Photos could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [identity, attempt]);
  if (!photos.length) return null;
  return (
    <div className="photo-gallery">
      {loading && <p role="status">Loading photos…</p>}
      {error && (
        <div className="notice">
          <p role="status">{error} Checkpoint text remains available.</p>
          <button disabled={loading} onClick={() => setAttempt((a) => a + 1)}>
            Reload photos
          </button>
        </div>
      )}
      {photos.map((photo, index) => {
        const media = signed.find((m) => m.assetId === photo.assetId);
        return (
          <figure
            key={photo.assetId}
            className={renderEditor ? "photo-editor-item" : undefined}
          >
            {media ? (
              <img
                src={media.url}
                alt={photo.description || `Checkpoint photo ${index + 1}`}
                onError={() =>
                  setError("A photo could not load or its access has expired.")
                }
              />
            ) : (
              <div className="photo-placeholder">Photo {index + 1}</div>
            )}
            {renderEditor?.(photo, index)}
            <figcaption>
              <span className="photo-role">
                {photo.role === "location"
                  ? "Location guidance"
                  : "Learning illustration"}
              </span>
              {photo.description && <p>{photo.description}</p>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
