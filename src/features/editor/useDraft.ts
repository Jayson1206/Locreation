import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { getDraft, saveDraft } from "../tours/api";
import { useAuth } from "../auth/auth-context";
import { contentSchema } from "../../domain/validation";
import type { TourContent } from "../../domain/tour";
import { TourError } from "../../lib/errors";
import { draftReducer, initialDraftState } from "./draft-state";
export function useDraft(tourId: string) {
  const { user } = useAuth(),
    [state, dispatch] = useReducer(draftReducer, initialDraftState),
    [attempt, setAttempt] = useState(0);
  const [recoveryWarning, setRecoveryWarning] = useState<string | null>(null),
    saving = useRef(false);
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
            const saved = JSON.parse(raw);
            const parsed = contentSchema.safeParse(saved.content);
            if (parsed.success) {
              dispatch({ type: "edit", content: parsed.data });
              if (saved.baseRevision !== draft.revision)
                dispatch({
                  type: "failed",
                  conflict: true,
                  message:
                    "Recovered edits are based on an older draft. Copy them before reloading the latest saved version.",
                });
              else
                setRecoveryWarning(
                  "Unsaved edits from this tab have been restored.",
                );
            }
          }
        } catch {
          setRecoveryWarning(
            "Recovery data could not be read. The saved draft is shown.",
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
    if (!state.draft || !state.content) return;
    try {
      if (state.dirty)
        sessionStorage.setItem(
          recoveryKey,
          JSON.stringify({
            baseRevision: state.draft.revision,
            content: state.content,
          }),
        );
      else sessionStorage.removeItem(recoveryKey);
    } catch {
      setRecoveryWarning(
        "This browser could not keep a recovery copy. Save your draft before leaving this page.",
      );
    }
  }, [state.draft, state.content, state.dirty, recoveryKey]);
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
  async function save() {
    if (
      !state.draft ||
      !state.content ||
      saving.current ||
      state.status === "conflict"
    )
      return;
    saving.current = true;
    const submitted = state.content;
    dispatch({ type: "saving" });
    try {
      const draft = await saveDraft(tourId, state.draft.revision, submitted);
      dispatch({ type: "saved", draft, submitted });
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
      /* The saved server version is still available. */
    }
    setRecoveryWarning(null);
    setAttempt((a) => a + 1);
  }
  return { ...state, recoveryWarning, updateContent, save, reload };
}
