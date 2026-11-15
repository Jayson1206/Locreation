import type { Checkpoint } from "../../domain/tour";
import type { ReactNode, Ref } from "react";
export function CheckpointContent({
  checkpoint,
  locationPhotos,
  illustrationPhotos,
  matching,
  mapLink,
  headingRef,
  contentRef,
  revealed,
  onUnlock,
}: {
  checkpoint: Checkpoint;
  locationPhotos?: ReactNode;
  illustrationPhotos?: ReactNode;
  matching?: ReactNode;
  mapLink?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  contentRef?: Ref<HTMLHeadingElement>;
  revealed: boolean;
  onUnlock: () => void;
}) {
  return (
    <article className="checkpoint-content">
      <h2 ref={headingRef} tabIndex={-1}>
        {checkpoint.title || "Untitled checkpoint"}
      </h2>
      <section className="location-note">
        <div className="location-heading">
          <h3>Finding this checkpoint</h3>
          {mapLink}
        </div>
        <p className="prose">
          {checkpoint.locationDescription ||
            "Location guidance has not been added yet."}
        </p>
      </section>
      {locationPhotos}
      <section className="checkpoint-discovery" aria-label="Checkpoint content">
        {!revealed && (
          <>
            <h3>Unlock this checkpoint</h3>
            <p>
              {matching
                ? "Compare a photo to reveal the story and activity, or unlock them manually."
                : "Photo comparison isn’t available for this checkpoint. You can unlock its story and activity manually."}
            </p>
          </>
        )}
        {matching}
        {!revealed && (
          <button className="secondary manual-unlock" onClick={onUnlock}>
            Unlock anyway
          </button>
        )}
        {revealed && (
          <div className="unlocked-content">
            <p className="unlock-status" role="status">
              Checkpoint content unlocked
            </p>
            <section>
              <h3 ref={contentRef} tabIndex={-1}>
                Explore this place
              </h3>
              <p className="prose">
                {checkpoint.explanation ||
                  "An explanation has not been added yet."}
              </p>
            </section>
            {illustrationPhotos}
            {checkpoint.activityPrompt.trim() && (
              <section className="activity">
                <h3>Try this</h3>
                <p className="prose">{checkpoint.activityPrompt}</p>
              </section>
            )}
          </div>
        )}
      </section>
    </article>
  );
}
