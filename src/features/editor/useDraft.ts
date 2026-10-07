import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { z } from "zod";
import { getDraft, saveDraft } from "../tours/api";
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
    unreadableRecovery = useRef(false);
  const recoveryKey = "tour:recovery:" + user?.id + ":" + tourId;
  useEffect(() => {
    let active = true;
    getDraft(tourId)
      .then((draft) => {
        if (!active) return;
        dispatch({ type: "loaded", draft });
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
    if (!state.draft || !state.content || unreadableRecovery.current) return;
    try {
      if (state.dirty)
        sessionStorage.setItem(
          recoveryKey,
          JSON.stringify({
            baseRevision: state.baseRevision,
            content: state.content,
            inputs: state.inputs,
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
    state.content,
    state.inputs,
    state.baseRevision,
    state.dirty,
    recoveryKey,
  ]);
  useEffect(() => {
    if (!state.dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state.dirty]);
  const updateContent = useCallback(
    (content: TourContent) => dispatch({ type: "edit", content }),
    [],
  );
  const updateCoordinates = useCallback(
    (id: string, input: CoordinateInput) =>
      dispatch({ type: "coordinates", id, input }),
    [],
  );
  async function save() {
    if (
      !state.draft ||
      !state.content ||
      saving.current ||
      state.status === "conflict"
    )
      return;
    const coordinateIssue = Object.values(state.inputs)
      .map(coordinateError)
      .find(Boolean);
    if (coordinateIssue || validateContent(state.content, "draft").length) {
      dispatch({
        type: "failed",
        message:
          coordinateIssue ||
          "Check the invalid fields before saving. Your edits are kept here.",
      });
      return;
    }
    saving.current = true;
    const submitted = state.content,
      submittedInputs = state.inputs;
    dispatch({ type: "saving" });
    try {
      const draft = await saveDraft(tourId, state.draft.revision, submitted);
      dispatch({ type: "saved", draft, submitted, submittedInputs });
    } catch (e) {
      dispatch({
        type: "failed",
        message: e instanceof Error ? e.message : "Could not save this draft.",
        conflict: e instanceof TourError && e.code === "conflict",
      });
    } finally {
      saving.current = false;
    }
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
    ...state,
    recoveryWarning,
    updateContent,
    updateCoordinates,
    appendPhoto: (id: string, photo: PhotoRef) =>
      dispatch({ type: "photo", id, photo }),
    save,
    reload,
    downloadRecovery,
  };
}
