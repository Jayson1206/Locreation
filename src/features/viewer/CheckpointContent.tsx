import type { Checkpoint } from "../../domain/tour";
import { useId, type ReactNode, type Ref } from "react";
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
  const id = useId();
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
        {matching}
        <div
          className="checkpoint-reveal"
          key={checkpoint.id}
          data-revealed={revealed}
        >
          <div className="checkpoint-reveal-header">
            <span className="checkpoint-reveal-lock" aria-hidden="true" />
            {revealed ? (
              <div className="checkpoint-reveal-open">
                <h3 ref={contentRef} tabIndex={-1}>
                  Explore this place
                </h3>
                <p className="unlock-status" role="status">
                  Checkpoint content unlocked
                </p>
              </div>
            ) : (
              <button
                type="button"
                className="manual-unlock"
                onClick={onUnlock}
                aria-labelledby={id + "-unlock"}
                aria-describedby={id + "-unlock-hint"}
              >
                <span>
                  <span className="manual-unlock-title" id={id + "-unlock"}>
                    Unlock anyway
                  </span>
                  <span className="manual-unlock-hint" id={id + "-unlock-hint"}>
                    {matching
                      ? "Read the story without a photo."
                      : "Photo comparison isn’t available here."}
                  </span>
                </span>
              </button>
            )}
          </div>
          <div className="checkpoint-reveal-body">
            <div className="checkpoint-reveal-clip">
              {revealed && (
                <div className="unlocked-content">
                  <p className="prose">
                    {checkpoint.explanation ||
                      "An explanation has not been added yet."}
                  </p>
                  {illustrationPhotos}
                  {checkpoint.activityPrompt.trim() && (
                    <section className="activity">
                      <h3>Try this</h3>
                      <p className="prose">{checkpoint.activityPrompt}</p>
                    </section>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
