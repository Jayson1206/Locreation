import { useEffect, useRef, useState } from "react";
import {
  suggestionKey,
  type AiProposal,
  type AiScope,
  type AiSelection,
} from "../../domain/authoring";
import type { TourContent } from "../../domain/tour";
import type { useDraft } from "../editor/useDraft";
import { useAiAuthoring } from "./useAiAuthoring";
const fieldNames = {
  title: "title",
  introduction: "introduction",
  locationDescription: "location guidance",
  explanation: "explanation",
  activityPrompt: "activity",
};
const limits = {
  title: 160,
  introduction: 2000,
  locationDescription: 2000,
  explanation: 6000,
  activityPrompt: 2000,
};
type ReviewProps = {
  proposal: AiProposal;
  content: TourContent;
  busy: boolean;
  stale: boolean;
  resetScope?: AiScope;
  canGenerate?: boolean;
  onApply: (selection: AiSelection) => void;
  onDismiss: () => void;
  onGenerate: (scope: AiScope) => void;
  onDirtyChange: (dirty: boolean) => void;
};
export function AiProposalReview({
  proposal,
  content,
  busy,
  stale,
  resetScope = { kind: "whole" },
  canGenerate = true,
  onApply,
  onDismiss,
  onGenerate,
  onDirtyChange,
}: ReviewProps) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      proposal.suggestions.map((item) => [suggestionKey(item), item.value]),
    ),
  );
  const [selected, setSelected] = useState(() =>
    proposal.suggestions.map(suggestionKey),
  );
  const [order, setOrder] = useState(false),
    [confirmation, setConfirmation] = useState<AiScope | "dismiss" | null>(
      null,
    );
  const previous = useRef(proposal.id + ":" + proposal.version);
  const signature = proposal.id + ":" + proposal.version;
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    const replaced = new Set(
      resetScope.kind === "fields"
        ? resetScope.targets.map(suggestionKey)
        : proposal.suggestions.map(suggestionKey),
    );
    setValues((old) =>
      Object.fromEntries(
        proposal.suggestions.map((item) => {
          const key = suggestionKey(item);
          return [
            key,
            replaced.has(key) ? item.value : (old[key] ?? item.value),
          ];
        }),
      ),
    );
    if (resetScope.kind === "whole") {
      setSelected(proposal.suggestions.map(suggestionKey));
      setOrder(false);
    }
  }, [signature, proposal, resetScope]);
  const edited = proposal.suggestions
    .filter((item) => values[suggestionKey(item)] !== item.value)
    .map(suggestionKey);
  const dirty = edited.length > 0;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function request(action: AiScope | "dismiss") {
    if (busy) return;
    const losesEdits =
      action === "dismiss" ||
      action.kind === "whole" ||
      action.targets.some((target) => edited.includes(suggestionKey(target)));
    if (dirty && losesEdits) {
      setConfirmation(action);
      return;
    }
    if (action === "dismiss") onDismiss();
    else onGenerate(action);
  }
  const groups = [
    ...new Set(proposal.suggestions.map((item) => item.checkpointId)),
  ].map((checkpointId) => {
    const index = content.checkpoints.findIndex(
      (item) => item.id === checkpointId,
    );
    return {
      checkpointId,
      label:
        checkpointId === null
          ? "Experience details"
          : index >= 0
            ? "Checkpoint " +
              (index + 1) +
              " · " +
              (content.checkpoints[index].title || "Untitled checkpoint")
            : "Removed checkpoint",
      items: proposal.suggestions.filter(
        (item) => item.checkpointId === checkpointId,
      ),
    };
  });
  return (
    <section className="ai-review" aria-label="AI suggestion review">
      <div className="ai-review-heading">
        <h3>Review your suggestions</h3>
        <span className="muted">
          Saved draft {proposal.draftRevision} · proposal {proposal.version}
        </span>
      </div>
      <p>
        Review and edit the suggested text below. Applying saves your selected
        changes to the private draft. Publish separately to update the shared
        experience. Unchecked suggestions are discarded.
      </p>
      <p className="field-hint">
        Edits inside this review stay here until you apply them.
      </p>
      {stale && (
        <p className="error" role="alert">
          The draft or source notes changed. These suggestions are out of date.
          Generate again before applying.
        </p>
      )}
      {proposal.questions.length > 0 && (
        <div className="ai-questions">
          <h4>Check before publishing</h4>
          <ul>
            {proposal.questions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ul>
        </div>
      )}
      <fieldset disabled={busy} className="ai-review-controls">
        <legend className="sr-only">Suggestion choices</legend>
        <div className="actions">
          <button
            type="button"
            onClick={() => setSelected(proposal.suggestions.map(suggestionKey))}
          >
            Select all
          </button>
          <button type="button" onClick={() => setSelected([])}>
            Select none
          </button>
          <span>
            {selected.length} of {proposal.suggestions.length} selected
          </span>
        </div>
        {groups.map((group) => (
          <section
            className="ai-review-group"
            key={group.checkpointId ?? "experience"}
          >
            <h4>{group.label}</h4>
            {group.items.map((item) => {
              const key = suggestionKey(item),
                checkpoint = item.checkpointId
                  ? content.checkpoints.find(
                      (checkpoint) => checkpoint.id === item.checkpointId,
                    )
                  : null;
              const name =
                (item.checkpointId === null
                  ? "Experience"
                  : checkpoint?.title || "Checkpoint") +
                " " +
                fieldNames[item.field];
              const current =
                item.checkpointId === null
                  ? content[item.field as "title" | "introduction"]
                  : (checkpoint?.[
                      item.field as
                        | "title"
                        | "locationDescription"
                        | "explanation"
                        | "activityPrompt"
                    ] ?? "");
              return (
                <div className="ai-review-field" key={key}>
                  <label className="ai-choose">
                    <input
                      type="checkbox"
                      checked={selected.includes(key)}
                      onChange={(event) =>
                        setSelected((old) =>
                          event.target.checked
                            ? [...old, key]
                            : old.filter((id) => id !== key),
                        )
                      }
                    />
                    Use {name}
                  </label>
                  <div className="ai-comparison">
                    <div className="ai-current">
                      <p className="ai-current-label">Current draft text</p>
                      <p>{current || "No text yet"}</p>
                    </div>
                    <label>
                      Suggestion for {name}
                      <textarea
                        rows={item.field === "title" ? 2 : 4}
                        maxLength={limits[item.field]}
                        value={values[key] ?? item.value}
                        onChange={(event) =>
                          setValues((old) => ({
                            ...old,
                            [key]: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
        {proposal.suggestedOrder && (
          <div className="ai-order">
            <label className="ai-choose">
              <input
                type="checkbox"
                checked={order}
                onChange={(event) => setOrder(event.target.checked)}
              />
              Use suggested checkpoint order
            </label>
            <ol>
              {proposal.suggestedOrder.map((id) => (
                <li key={id}>
                  {content.checkpoints.find((item) => item.id === id)?.title ||
                    "Untitled checkpoint"}
                </li>
              ))}
            </ol>
            <p className="muted">
              Start and finish remain fixed. This choice is independent of the
              text selections.
            </p>
          </div>
        )}
        <div className="actions ai-final-actions">
          <button
            type="button"
            className="primary"
            disabled={stale || (!selected.length && !order)}
            onClick={() =>
              onApply({
                accepted: proposal.suggestions
                  .filter((item) => selected.includes(suggestionKey(item)))
                  .map((item) => ({
                    ...item,
                    value: values[suggestionKey(item)] ?? item.value,
                  })),
                acceptSuggestedOrder: order,
              })
            }
          >
            Apply selected changes
          </button>
          <button
            type="button"
            disabled={stale || !selected.length || !canGenerate}
            onClick={() =>
              request({
                kind: "fields",
                targets: proposal.suggestions
                  .filter((item) => selected.includes(suggestionKey(item)))
                  .map((item) =>
                    item.checkpointId === null
                      ? { checkpointId: null, field: item.field }
                      : { checkpointId: item.checkpointId, field: item.field },
                  ),
              })
            }
          >
            Regenerate selected text
          </button>
          <button
            type="button"
            disabled={!canGenerate}
            onClick={() => request({ kind: "whole" })}
          >
            Generate a fresh whole proposal
          </button>
          <button type="button" onClick={() => request("dismiss")}>
            Dismiss proposal
          </button>
        </div>
      </fieldset>
      {confirmation && (
        <div
          className="ai-confirm"
          role="alertdialog"
          aria-label="Discard edited suggestions?"
          aria-describedby="ai-discard-description"
        >
          <h4>Discard edited suggestions?</h4>
          <p id="ai-discard-description">
            This action replaces your unapplied edits{" "}
            {confirmation === "dismiss" || confirmation.kind === "whole"
              ? "in this proposal"
              : "in the selected fields"}
            . Other draft text stays saved.
          </p>
          <div className="actions">
            <button type="button" onClick={() => setConfirmation(null)}>
              Keep editing
            </button>
            <button
              type="button"
              onClick={() => {
                const action = confirmation;
                setConfirmation(null);
                if (action === "dismiss") onDismiss();
                else onGenerate(action);
              }}
            >
              Discard edits and continue
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
export function AiAuthoringPanel({
  draft,
  uploading,
  onReviewDirtyChange,
}: {
  draft: ReturnType<typeof useDraft>;
  uploading: boolean;
  onReviewDirtyChange: (dirty: boolean) => void;
}) {
  const ai = useAiAuthoring(draft, uploading),
    [consent, setConsent] = useState(false);
  if (!draft.content) return null;
  const photos = draft.content.checkpoints.flatMap((checkpoint) =>
    checkpoint.photos
      .filter((photo) =>
        draft.context.checkpoints[checkpoint.id]?.aiPhotoIds.includes(
          photo.assetId,
        ),
      )
      .map((photo) => ({
        checkpoint: checkpoint.title || "Untitled checkpoint",
        description: photo.description || "Photo without a caption",
      })),
  );
  const withinLimits =
    draft.content.checkpoints.length > 0 &&
    draft.content.checkpoints.length <= 10 &&
    photos.length <= 10;
  return (
    <section className="ai-authoring" aria-label="AI development assistance">
      <h2>Develop your experience with AI</h2>
      <p>
        Turn your brief and checkpoint sources into editable suggestions. Review
        the facts and wording before applying anything.
      </p>
      <details className="ai-disclosure">
        <summary>What will be sent to Gemini?</summary>
        <p>
          Your experience brief, audience, goal, duration, tone, checkpoint
          place labels, source notes and existing experience text. It also
          receives the {photos.length} explicitly selected photos and their
          descriptions. Location coordinates and account details are excluded
          from the request. Text or pictures can still reveal personal
          information.
        </p>
        {photos.length > 0 && (
          <ul>
            {photos.map((photo, index) => (
              <li key={index}>
                {photo.checkpoint}: {photo.description}
              </li>
            ))}
          </ul>
        )}
        <p>
          Google's free service may use this content for improvement and human
          review. Use only your own non-sensitive development examples.
          Participant-study use is not enabled.
        </p>
        <a
          href="https://ai.google.dev/gemini-api/terms"
          target="_blank"
          rel="noreferrer"
        >
          Read Gemini API terms
        </a>
      </details>
      <label className="ai-choose ai-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        I am 18 or older and will use only non-sensitive test content that I may
        send to Gemini Free.
      </label>
      {!ai.enabled && (
        <p className="muted">
          AI development testing is not enabled for this account yet. You can
          continue authoring manually.
        </p>
      )}
      {!ai.proposal && (
        <button
          type="button"
          className="primary"
          disabled={
            !consent ||
            !ai.enabled ||
            ai.busy ||
            uploading ||
            !withinLimits ||
            !draft.context.brief.trim() ||
            Boolean(ai.pending)
          }
          onClick={() => void ai.generate({ kind: "whole" })}
        >
          Save and generate suggestions
        </button>
      )}
      {ai.message && <p role="status">{ai.message}</p>}
      {ai.generating && (
        <div className="actions">
          <p role="status">
            Working on your request. You can still edit the manual draft.
          </p>
          <button type="button" onClick={ai.cancel}>
            Stop waiting
          </button>
        </div>
      )}
      {ai.pending && !ai.busy && (
        <div className="actions">
          <button
            type="button"
            disabled={!consent || !ai.enabled}
            onClick={() => void ai.retry()}
          >
            Check existing request
          </button>
          <button type="button" onClick={ai.forgetRequest}>
            Dismiss request reference
          </button>
        </div>
      )}
      {ai.proposal && (
        <AiProposalReview
          proposal={ai.proposal}
          content={draft.content}
          busy={ai.busy || uploading}
          stale={ai.stale}
          canGenerate={consent && ai.enabled && withinLimits && !ai.pending}
          resetScope={ai.resetScope}
          onApply={(selection) => void ai.apply(selection)}
          onDismiss={() => void ai.dismiss()}
          onGenerate={(scope) => {
            if (consent && ai.enabled) void ai.generate(scope);
          }}
          onDirtyChange={onReviewDirtyChange}
        />
      )}
    </section>
  );
}
