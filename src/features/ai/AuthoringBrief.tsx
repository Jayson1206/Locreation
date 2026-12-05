import type { AuthoringContext } from "../../domain/authoring";
import type { TourContent } from "../../domain/tour";
type Props = {
  content: TourContent;
  context: AuthoringContext;
  selectedCheckpointId: string | null;
  onChange: (context: AuthoringContext) => void;
};
export function AuthoringBrief({
  content,
  context,
  selectedCheckpointId,
  onChange,
}: Props) {
  const checkpoint = content.checkpoints.find(
    (item) => item.id === selectedCheckpointId,
  );
  const source = checkpoint
    ? (context.checkpoints[checkpoint.id] ?? {
        placeLabel: "",
        notes: "",
        aiPhotoIds: [],
      })
    : null;
  const photoCount = Object.values(context.checkpoints).reduce(
    (sum, item) => sum + item.aiPhotoIds.length,
    0,
  );
  function field<K extends keyof AuthoringContext>(
    name: K,
    value: AuthoringContext[K],
  ) {
    onChange({ ...context, [name]: value });
  }
  function checkpointField(patch: Partial<NonNullable<typeof source>>) {
    if (checkpoint && source)
      field("checkpoints", {
        ...context.checkpoints,
        [checkpoint.id]: { ...source, ...patch },
      });
  }
  return (
    <fieldset className="form-section authoring-brief">
      <legend>Experience brief and source notes</legend>
      <p className="muted">
        Private material for developing this experience. These notes are saved
        with your draft and stay out of the published tour.
      </p>
      <label>
        Experience brief
        <textarea
          rows={3}
          maxLength={4000}
          value={context.brief}
          placeholder="Describe what you want people to experience, using the checkpoints you have added."
          onChange={(event) => field("brief", event.target.value)}
        />
      </label>
      <details className="source-options">
        <summary>Audience, goal and style</summary>
        <div className="source-options-grid">
          <label>
            Audience
            <input
              maxLength={200}
              value={context.audience}
              onChange={(event) => field("audience", event.target.value)}
            />
          </label>
          <label>
            Suggested duration (minutes)
            <input
              type="number"
              min={1}
              max={1440}
              value={context.durationMinutes ?? ""}
              onChange={(event) =>
                field(
                  "durationMinutes",
                  event.target.value === "" ? null : Number(event.target.value),
                )
              }
            />
          </label>
          <label>
            Learning or experience goal
            <textarea
              rows={2}
              maxLength={1000}
              value={context.learningGoal}
              onChange={(event) => field("learningGoal", event.target.value)}
            />
          </label>
          <label>
            Tone
            <input
              maxLength={200}
              value={context.tone}
              placeholder="For example, welcoming and concise"
              onChange={(event) => field("tone", event.target.value)}
            />
          </label>
        </div>
      </details>
      {checkpoint && source && (
        <section
          className="checkpoint-source"
          aria-label="Selected checkpoint source"
        >
          <h3>Source for {checkpoint.title || "this checkpoint"}</h3>
          <label>
            Place or landmark name
            <input
              maxLength={160}
              value={source.placeLabel}
              onChange={(event) =>
                checkpointField({ placeLabel: event.target.value })
              }
            />
          </label>
          <label>
            Author-provided facts and context
            <textarea
              rows={3}
              maxLength={2000}
              value={source.notes}
              onChange={(event) =>
                checkpointField({ notes: event.target.value })
              }
            />
          </label>
          <p className="muted">
            Supply facts you want used and identify anything that needs
            checking. AI cannot verify a historical story from a photograph.
          </p>
          <fieldset className="ai-photo-selection">
            <legend>Photos for AI context</legend>
            <p className="muted">
              Only photos you select here will be sent for AI analysis when you
              generate. This is separate from choosing matching references.
            </p>
            {checkpoint.photos.length ? (
              checkpoint.photos.map((photo, index) => (
                <label className="ai-photo-choice" key={photo.assetId}>
                  <input
                    type="checkbox"
                    checked={source.aiPhotoIds.includes(photo.assetId)}
                    onChange={(event) =>
                      checkpointField({
                        aiPhotoIds: event.target.checked
                          ? [...source.aiPhotoIds, photo.assetId]
                          : source.aiPhotoIds.filter(
                              (id) => id !== photo.assetId,
                            ),
                      })
                    }
                  />
                  <span>
                    {photo.description || "Photo " + (index + 1)}
                    <small>
                      {photo.role === "location"
                        ? "Location guidance photo"
                        : "Illustration"}
                    </small>
                  </span>
                </label>
              ))
            ) : (
              <p className="muted">
                Add a checkpoint photo to choose it as AI context.
              </p>
            )}
          </fieldset>
        </section>
      )}
      <p className="source-limits">
        AI starts with up to 10 checkpoints and 10 selected photos per request.
        Your manual tour can still have 100 checkpoints.
      </p>
      {(content.checkpoints.length > 10 || photoCount > 10) && (
        <p role="alert" className="error">
          This source exceeds the initial AI request limit. Reduce it to at most
          10 checkpoints and 10 selected photos before generating.
        </p>
      )}
    </fieldset>
  );
}
