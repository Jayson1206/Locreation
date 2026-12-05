import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { z } from "zod";
import { getAuthoringBundle, saveAuthoringBundle } from "../tours/api";
import {
  authoringContextSchema,
  type AuthoringBundle,
  type AuthoringContext,
} from "../../domain/authoring";
import { useAuth } from "../auth/auth-context";
import {
  contentSchema,
  checkpointSchema,
  validateContent,
} from "../../domain/validation";
import type { TourContent, PhotoRef } from "../../domain/tour";
import { TourError } from "../../lib/errors";
import { draftReducer, initialDraftState } from "./draft-state";
import { coordinateError, type CoordinateInput } from "./coordinates";
// Recovery accepts numeric field errors. Server validation remains strict.
const recoveryContent = contentSchema.extend({
  checkpoints: z
    .array(
      checkpointSchema.extend({
        coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable(),
      }),
    )
    .max(100),
});
const recoverySchema = z.object({
  baseRevision: z.number().int().positive(),
  context: authoringContextSchema.optional(),
  baseContextRevision: z.number().int().nonnegative().optional(),
  content: recoveryContent,
  inputs: z
    .record(z.string(), z.object({ lat: z.string(), lng: z.string() }))
    .optional(),
});
export function useDraft(tourId: string) {
  const { user } = useAuth(),
    [state, dispatch] = useReducer(draftReducer, initialDraftState),
    [attempt, setAttempt] = useState(0);
  const [recoveryWarning, setRecoveryWarning] = useState<string | null>(null),
    saving = useRef(false),
    unreadableRecovery = useRef(false),
    scopeGeneration = useRef(0);
  const recoveryKey = "tour:recovery:" + user?.id + ":" + tourId;
  useEffect(() => {
    let active = true;
    scopeGeneration.current += 1;
    dispatch({ type: "loading", ownerKey: recoveryKey });
    getAuthoringBundle(tourId)
      .then((bundle) => {
        const draft = bundle.draft;
        if (!active) return;
        dispatch({
          type: "loaded",
          ownerKey: recoveryKey,
          draft,
          context: bundle.context,
          contextRevision: bundle.contextRevision,
        });
        unreadableRecovery.current = false;
        setRecoveryWarning(null);
        try {
          const raw = sessionStorage.getItem(recoveryKey);
          if (raw) {
            const parsed = recoverySchema.safeParse(JSON.parse(raw));
            if (parsed.success) {
              dispatch({ type: "restored", ...parsed.data });
              setRecoveryWarning(
                "Unsaved edits from this tab have been restored.",
              );
            } else {
              unreadableRecovery.current = true;
              setRecoveryWarning(
                "A recovery copy could not be restored. It has been kept in this tab; download it before editing further.",
              );
            }
          }
        } catch {
          unreadableRecovery.current = true;
          setRecoveryWarning(
            "A recovery copy could not be read. It has been kept in this tab; download it before editing further.",
          );
        }
      })
      .catch((e) => {
        if (active) dispatch({ type: "failed", message: e.message });
      });
    return () => {
      active = false;
    };
  }, [tourId, recoveryKey, attempt]);
  useEffect(() => {
    if (
      state.ownerKey !== recoveryKey ||
      !state.draft ||
      !state.content ||
      unreadableRecovery.current
    )
      return;
    try {
      if (state.dirty || state.contextDirty)
        sessionStorage.setItem(
          recoveryKey,
          JSON.stringify({
            baseRevision: state.baseRevision,
            content: state.content,
            inputs: state.inputs,
            context: state.context,
            baseContextRevision: state.baseContextRevision,
          }),
        );
      else sessionStorage.removeItem(recoveryKey);
    } catch {
      setRecoveryWarning(
        "This browser could not keep a recovery copy. Save your draft before leaving this page.",
      );
    }
  }, [
    state.draft,
    state.ownerKey,
    state.content,
    state.inputs,
    state.baseRevision,
    state.dirty,
    state.contextDirty,
    state.context,
    state.baseContextRevision,
    recoveryKey,
  ]);
  useEffect(() => {
    if (state.ownerKey !== recoveryKey || (!state.dirty && !state.contextDirty))
      return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state.dirty, state.contextDirty, state.ownerKey, recoveryKey]);
  const updateContent = useCallback(
    (content: TourContent) => dispatch({ type: "edit", content }),
    [],
  );
  const updateCoordinates = useCallback(
    (id: string, input: CoordinateInput) =>
      dispatch({ type: "coordinates", id, input }),
    [],
  );
  const updateContext = useCallback(
    (context: AuthoringContext) => dispatch({ type: "context", context }),
    [],
  );
  async function save(): Promise<AuthoringBundle | null> {
    if (
      state.ownerKey !== recoveryKey ||
      !state.draft ||
      !state.content ||
      saving.current ||
      state.status === "conflict"
    )
      return null;
    const coordinateIssue = Object.values(state.inputs)
      .map(coordinateError)
      .find(Boolean);
    if (
      coordinateIssue ||
      validateContent(state.content, "draft").length ||
      !authoringContextSchema.safeParse(state.context).success
    ) {
      dispatch({
        type: "failed",
        message:
          coordinateIssue ||
          "Check the invalid fields before saving. Your edits are kept here.",
      });
      return null;
    }
    const operationScope = scopeGeneration.current;
    saving.current = true;
    const submitted = state.content,
      submittedInputs = state.inputs,
      submittedContext = state.context;
    dispatch({ type: "saving" });
    try {
      const bundle = await saveAuthoringBundle(
        tourId,
        state.draft.revision,
        state.contextRevision,
        submitted,
        submittedContext,
      );
      if (operationScope !== scopeGeneration.current) return null;
      dispatch({
        type: "saved",
        draft: bundle.draft,
        context: bundle.context,
        contextRevision: bundle.contextRevision,
        submitted,
        submittedInputs,
        submittedContext,
      });
      return bundle;
    } catch (e) {
      if (operationScope !== scopeGeneration.current) return null;
      dispatch({
        type: "failed",
        message: e instanceof Error ? e.message : "Could not save this draft.",
        conflict: e instanceof TourError && e.code === "conflict",
      });
      return null;
    } finally {
      saving.current = false;
    }
  }
  function acceptAppliedBundle(
    bundle: AuthoringBundle,
    submitted: { content: TourContent; context: AuthoringContext },
  ) {
    dispatch({
      type: "applied",
      draft: bundle.draft,
      context: bundle.context,
      contextRevision: bundle.contextRevision,
      submitted: submitted.content,
      submittedContext: submitted.context,
    });
  }
  function reload() {
    try {
      sessionStorage.removeItem(recoveryKey);
    } catch {
      /* Server data remains available. */
    }
    unreadableRecovery.current = false;
    setRecoveryWarning(null);
    dispatch({ type: "loading" });
    setAttempt((a) => a + 1);
  }
  function downloadRecovery() {
    const raw = sessionStorage.getItem(recoveryKey);
    if (!raw) return;
    const url = URL.createObjectURL(
        new Blob([raw], { type: "application/json" }),
      ),
      link = document.createElement("a");
    link.href = url;
    link.download = "tour-recovery.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return {
    ...(state.ownerKey === recoveryKey ? state : initialDraftState),
    recoveryWarning: state.ownerKey === recoveryKey ? recoveryWarning : null,
    updateContent,
    updateContext,
    acceptAppliedBundle,
    updateCoordinates,
    appendPhoto: (id: string, photo: PhotoRef) =>
      dispatch({ type: "photo", id, photo }),
    save,
    reload,
    downloadRecovery,
  };
}
