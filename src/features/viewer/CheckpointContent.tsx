import type { Checkpoint } from "../../domain/tour";
import type { ReactNode } from "react";
export function CheckpointContent({
  checkpoint,
  photos,
}: {
  checkpoint: Checkpoint;
  photos?: ReactNode;
}) {
  return (
    <article className="checkpoint-content">
      <h2 tabIndex={-1}>{checkpoint.title || "Untitled checkpoint"}</h2>
      <section className="location-note">
        <h3>Finding this checkpoint</h3>
        <p className="prose">
          {checkpoint.locationDescription ||
            "Location guidance has not been added yet."}
        </p>
      </section>
      {photos}
      <section>
        <h3>Explore this place</h3>
        <p className="prose">
          {checkpoint.explanation || "An explanation has not been added yet."}
        </p>
      </section>
      {checkpoint.activityPrompt.trim() && (
        <section className="activity">
          <h3>Try this</h3>
          <p className="prose">{checkpoint.activityPrompt}</p>
        </section>
      )}
    </article>
  );
}
