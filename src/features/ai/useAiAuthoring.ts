import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  aiScopeSchema,
  type AiProposal,
  type AiScope,
  type AiSelection,
} from "../../domain/authoring";
import type { useDraft } from "../editor/useDraft";
import * as api from "./api";
const pendingSchema = z
  .object({
    preparationId: z.uuid(),
    tourId: z.uuid(),
    draftRevision: z.number().int().positive(),
    contextRevision: z.number().int().nonnegative(),
    proposalId: z.uuid().nullable(),
    proposalVersion: z.number().int().positive().nullable(),
    scope: aiScopeSchema,
    requestId: z.uuid().optional(),
  })
  .strict();
type Pending = z.infer<typeof pendingSchema>;
export function useAiAuthoring(
  draft: ReturnType<typeof useDraft>,
  uploading: boolean,
) {
  const [proposal, setProposal] = useState<AiProposal | null>(null),
    [enabled, setEnabled] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<string | null>(null),
    [pending, setPending] = useState<Pending | null>(null),
    [resetScope, setResetScope] = useState<AiScope>({ kind: "whole" });
  const [generating, setGenerating] = useState(false);
  const controller = useRef<AbortController | null>(null),
    generation = useRef(0),
    locked = useRef(false),
    applyAttempt = useRef<{ signature: string; id: string } | null>(null);
  const key = "tour:ai-request:" + draft.ownerKey;
  const latest = useRef(draft);
  latest.current = draft;
  useEffect(() => {
    let active = true;
    const loadGeneration = generation.current;
    setProposal(null);
    setEnabled(false);
    setPending(null);
    setMessage(null);
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) setPending(pendingSchema.parse(JSON.parse(stored)));
    } catch {
      sessionStorage.removeItem(key);
    }
    const scope = new AbortController();
    api
      .getCapabilities(scope.signal)
      .then((value) => {
        if (active) setEnabled(value.enabled);
      })
      .catch(() => {
        if (active)
          setMessage(
            "AI availability could not be checked. Manual authoring is available.",
          );
      });
    if (draft.draft)
      api
        .getProposal(draft.draft.id)
        .then((value) => {
          if (active && loadGeneration === generation.current)
            setProposal(value);
        })
        .catch(() => {
          if (active)
            setMessage(
              "Saved AI suggestions could not be loaded. Your manual draft is available.",
            );
        });
    return () => {
      active = false;
      scope.abort();
      controller.current?.abort();
      generation.current++;
      locked.current = false;
    };
  }, [key, draft.draft?.id]);
  const stale = Boolean(
    proposal &&
    (draft.dirty ||
      draft.contextDirty ||
      draft.status === "conflict" ||
      draft.draft?.revision !== proposal.draftRevision ||
      draft.contextRevision !== proposal.contextRevision),
  );
  function remember(value: Pending | null) {
    setPending(value);
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
    } catch {
      /* In-memory retry remains available. */
    }
  }
  async function run(control: Pending, token: number, signal: AbortSignal) {
    let issued = control;
    if (!issued.requestId) {
      const result = await api.prepareGeneration(
        {
          draft: { id: control.tourId, revision: control.draftRevision },
          contextRevision: control.contextRevision,
        },
        control.scope,
        control.proposalId,
        control.proposalVersion,
        control.preparationId,
        signal,
      );
      if (token !== generation.current || signal.aborted) return;
      issued = { ...control, requestId: result.requestId };
      remember(issued);
    }
    const result = await api.generateProposal(issued.requestId!, signal);
    if (token !== generation.current || signal.aborted) return;
    if (result.status === "ready") {
      setProposal(result.proposal);
      setResetScope(control.scope);
      remember(null);
      setMessage(
        "Suggestions are ready to review. Your private draft has not changed.",
      );
    } else if (result.status === "running")
      setMessage(
        "This request is still running. Check the same request again shortly.",
      );
    else {
      remember(null);
      setMessage(
        "This request is no longer active. Review the current draft before generating again.",
      );
    }
  }
  async function generationOperation(
    control?: Pending,
    scope: AiScope = { kind: "whole" },
  ) {
    if (
      locked.current ||
      !enabled ||
      uploading ||
      !draft.draft ||
      !draft.content
    )
      return;
    if (!control && pending) {
      setMessage(
        "Check or dismiss the existing request before starting another.",
      );
      return;
    }
    if (!control && scope.kind === "fields" && stale) {
      setMessage("The source changed. Generate a fresh whole proposal.");
      return;
    }
    locked.current = true;
    setBusy(true);
    setGenerating(true);
    setMessage(null);
    const token = ++generation.current,
      abort = new AbortController();
    controller.current = abort;
    try {
      let next = control;
      if (!next) {
        const saved = await draft.save();
        if (!saved || token !== generation.current) return;
        if (
          scope.kind === "fields" &&
          (!proposal ||
            saved.draft.revision !== proposal.draftRevision ||
            saved.contextRevision !== proposal.contextRevision)
        )
          throw Error(
            "The saved source changed. Generate a fresh whole proposal.",
          );
        next = {
          preparationId: crypto.randomUUID(),
          tourId: saved.draft.id,
          draftRevision: saved.draft.revision,
          contextRevision: saved.contextRevision,
          proposalId: proposal?.id ?? null,
          proposalVersion: proposal?.version ?? null,
          scope,
        };
        remember(next);
        // First dispatch uses the exact bundle returned by Save, never an earlier render.
        const issued = await api.prepareGeneration(
          saved,
          scope,
          next.proposalId,
          next.proposalVersion,
          next.preparationId,
          abort.signal,
        );
        if (token !== generation.current || abort.signal.aborted) return;
        next = { ...next, requestId: issued.requestId };
        remember(next);
      }
      await run(next, token, abort.signal);
    } catch (error) {
      if (token === generation.current && !abort.signal.aborted)
        setMessage(
          error instanceof Error
            ? error.message
            : "The AI request could not finish.",
        );
    } finally {
      if (token === generation.current) {
        locked.current = false;
        setBusy(false);
        setGenerating(false);
      }
    }
  }
  function cancel() {
    generation.current++;
    controller.current?.abort();
    locked.current = false;
    setBusy(false);
    setGenerating(false);
    setMessage(
      "Stopped waiting. The server may still finish this request; check it before starting another.",
    );
  }
  async function apply(selection: AiSelection) {
    if (
      locked.current ||
      stale ||
      !proposal ||
      !draft.draft ||
      !draft.content ||
      uploading ||
      draft.status !== "ready"
    )
      return;
    locked.current = true;
    setBusy(true);
    setMessage(null);
    const token = generation.current;
    const submitted = { content: draft.content, context: draft.context };
    const signature = JSON.stringify({
      id: proposal.id,
      version: proposal.version,
      selection,
    });
    if (applyAttempt.current?.signature !== signature)
      applyAttempt.current = { signature, id: crypto.randomUUID() };
    try {
      const result = await api.applyProposal(
        draft.draft.id,
        proposal,
        selection,
        applyAttempt.current.id,
      );
      if (token !== generation.current) return;
      latest.current.acceptAppliedBundle(result.bundle, submitted);
      setProposal(null);
      applyAttempt.current = null;
      setMessage(
        "Selected changes were applied to your private draft. Publish separately when ready.",
      );
    } catch (error) {
      if (token === generation.current)
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not apply these suggestions.",
        );
    } finally {
      if (token === generation.current) {
        locked.current = false;
        setBusy(false);
        setGenerating(false);
      }
    }
  }
  async function dismiss() {
    if (locked.current || !proposal || !draft.draft) return;
    locked.current = true;
    setBusy(true);
    const token = generation.current;
    try {
      await api.dismissProposal(draft.draft.id, proposal.id, proposal.version);
      if (token === generation.current) {
        setProposal(null);
        setMessage("Suggestions dismissed. Your draft has not changed.");
      }
    } catch (error) {
      if (token === generation.current)
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not dismiss these suggestions.",
        );
    } finally {
      if (token === generation.current) {
        locked.current = false;
        setBusy(false);
        setGenerating(false);
      }
    }
  }
  return {
    proposal,
    enabled,
    busy,
    generating,
    message,
    pending,
    stale,
    resetScope,
    generate: (scope: AiScope) => generationOperation(undefined, scope),
    retry: () => (pending ? generationOperation(pending) : Promise.resolve()),
    cancel,
    apply,
    dismiss,
    forgetRequest: () => {
      remember(null);
      setMessage(
        "The request reference was dismissed. A running server request still counts toward your allowance.",
      );
    },
  };
}
