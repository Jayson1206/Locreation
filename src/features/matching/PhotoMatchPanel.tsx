import type { useDraft } from "../editor/useDraft";
import { useEffect, useId, useRef, useState } from "react";
import type { Checkpoint } from "../../domain/tour";
import { readConfig } from "../../lib/config";
import type { PhotoScope } from "../media/PhotoGallery";
import { eligibleMatchingPhotos, type MatchingIdentity } from "./types";
import { usePhotoMatching } from "./usePhotoMatching";
type Props = {
  checkpoint: Checkpoint;
  identity: MatchingIdentity;
  scope: PhotoScope;
  onMatched?: () => void;
};
export function PhotoMatchPanel({
  checkpoint,
  identity,
  scope,
  onMatched,
}: Props) {
  const photos = eligibleMatchingPhotos(checkpoint),
    ids = photos.map((photo) => photo.assetId);
  const sameScope =
    scope.mode === identity.mode &&
    (scope.mode === "public" && identity.mode === "public"
      ? scope.shareId === identity.shareId &&
        scope.revision === identity.revision
      : scope.mode === "author" &&
        identity.mode === "author" &&
        scope.tourId === identity.tourId);
  if (
    !readConfig().enablePhotoMatching ||
    !photos.length ||
    identity.checkpointId !== checkpoint.id ||
    !sameScope ||
    identity.assetIds.length !== ids.length ||
    identity.assetIds.some((id, index) => id !== ids[index])
  )
    return null;
  return (
    <PhotoMatchWorkspace
      key={JSON.stringify(identity)}
      identity={identity}
      onMatched={onMatched}
    />
  );
}
function PhotoMatchWorkspace({
  identity,
  onMatched,
}: {
  identity: MatchingIdentity;
  onMatched?: () => void;
}) {
  const match = usePhotoMatching(identity),
    [open, setOpen] = useState(false),
    id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    chooser = useRef<HTMLInputElement>(null),
    notified = useRef<string | null>(null);
  useEffect(() => {
    const result = match.result;
    if (
      match.state.phase === "result" &&
      result?.status === "similarities" &&
      JSON.stringify(result.identity) === JSON.stringify(identity) &&
      notified.current !== result.operationId &&
      onMatched
    ) {
      notified.current = result.operationId;
      onMatched();
    }
  }, [match.result, match.state.phase, identity, onMatched]);
  useEffect(() => {
    if (open) chooser.current?.focus();
  }, [open]);
  const busy =
    match.state.phase === "preparing" || match.state.phase === "comparing";
  function close() {
    match.cancel();
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <section className="photo-match-panel" aria-labelledby={id + "-title"}>
      <h3 id={id + "-title"}>Compare a checkpoint photo</h3>
      <p>
        Experimental. Compare your photo with the author's chosen reference
        photos.
      </p>
      {open && (
        <div className="photo-match-workspace" id={id + "-workspace"}>
          <label className="upload-label">
            Choose or take a checkpoint photo
            <input
              ref={chooser}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void match.prepare(file);
              }}
            />
          </label>
          <p className="field-hint">
            Processed on this device. Your photo is not uploaded or sent to AI.
            Use JPEG, PNG or WebP, up to 10 MB and 16 megapixels.
          </p>
          {match.previewUrl && (
            <img
              className="photo-match-preview"
              src={match.previewUrl}
              alt="Your comparison photo"
            />
          )}
          {match.state.message && (
            <p role={match.state.phase === "error" ? "alert" : "status"}>
              {match.state.message}
            </p>
          )}
          {match.state.phase === "ready" && (
            <button
              type="button"
              className="primary"
              onClick={() => void match.compare()}
            >
              Compare photo
            </button>
          )}
          {busy && (
            <button type="button" onClick={match.cancel}>
              Cancel comparison
            </button>
          )}
          {match.state.phase === "result" && match.result && (
            <div
              className={
                "photo-match-result " +
                (match.result.status === "similarities"
                  ? "matching-similarities"
                  : "matching-unconfirmed")
              }
              role="status"
            >
              <h4>
                {match.result.status === "similarities"
                  ? "Visual similarities found"
                  : "Couldn’t confirm a match"}
              </h4>
              <p>
                {match.result.status === "similarities"
                  ? onMatched
                    ? "Checkpoint content is unlocked below. This comparison is not proof of your location."
                    : "Some visible features resemble a reference. This does not confirm your location."
                  : "Try another angle, or choose Unlock anyway below. An unconfirmed match does not mean you are at the wrong place."}
              </p>
            </div>
          )}
          {match.state.phase === "error" && match.state.reloadRequired && (
            <button type="button" onClick={() => window.location.reload()}>
              Reload tour
            </button>
          )}
          {["ready", "result", "error"].includes(match.state.phase) && (
            <button type="button" onClick={match.retry}>
              Choose another photo
            </button>
          )}
        </div>
      )}
      <button
        type="button"
        className="secondary"
        ref={trigger}
        aria-expanded={open}
        aria-controls={id + "-workspace"}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
      >
        {open ? "Close photo comparison" : "Try photo comparison"}
      </button>
    </section>
  );
}
export function DraftPhotoMatchPanel({
  draft,
  checkpoint,
  uploading = false,
  onMatched,
}: {
  draft: Pick<
    ReturnType<typeof useDraft>,
    "draft" | "dirty" | "contextDirty" | "status"
  >;
  checkpoint: Checkpoint;
  uploading?: boolean;
  onMatched?: () => void;
}) {
  if (
    !readConfig().enablePhotoMatching ||
    !eligibleMatchingPhotos(checkpoint).length
  )
    return null;
  if (
    draft.dirty ||
    draft.contextDirty ||
    uploading ||
    draft.status !== "ready" ||
    !draft.draft
  )
    return (
      <p className="notice" role="status">
        Save your changes before comparing photos in the private preview.
      </p>
    );
  const saved = draft.draft.content.checkpoints.find(
    (item) => item.id === checkpoint.id,
  );
  if (!saved) return null;
  const assetIds = eligibleMatchingPhotos(saved).map((photo) => photo.assetId);
  return (
    <PhotoMatchPanel
      checkpoint={saved}
      onMatched={onMatched}
      identity={{
        mode: "author",
        tourId: draft.draft.id,
        draftRevision: draft.draft.revision,
        checkpointId: saved.id,
        assetIds,
      }}
      scope={{ mode: "author", tourId: draft.draft.id }}
    />
  );
}
