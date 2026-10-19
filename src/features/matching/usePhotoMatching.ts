import { useEffect, useRef, useState } from "react";
import { PhotoError } from "../media/api";
import { inspectImage } from "../media/images";
import { loadMatchingReferences, type MatchingReference } from "./references";
import type { MatchingIdentity, MatchResult } from "./types";
export type MatchingWorker = {
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
};
type Options = {
  createWorker?: () => MatchingWorker;
  loadReferences?: typeof loadMatchingReferences;
};
type State = {
  phase: "idle" | "preparing" | "ready" | "comparing" | "result" | "error";
  message: string | null;
  reloadRequired?: boolean;
};
const workerMessages: Record<string, string> = {
  unsupported:
    "Photo comparison is unavailable in this browser. You can continue exploring.",
  invalid_image:
    "This photo could not be decoded. Choose another JPEG, PNG or WebP photo.",
  reference_unavailable:
    "The saved reference photos could not be loaded. Reload this tour or continue without comparing.",
  runtime_unavailable:
    "The optional comparison engine could not start. Try another browser or continue exploring.",
  processing_error:
    "The photo comparison could not finish. Choose another photo or continue exploring.",
};
const createNativeWorker = () =>
  new Worker("/vendor/matching-worker.js", {
    name: "Locreation photo comparison",
  });
export function usePhotoMatching(
  identity: MatchingIdentity | null,
  options: Options = {},
) {
  const key = JSON.stringify(identity),
    latestKey = useRef(key);
  latestKey.current = key;
  const [state, setState] = useState<State>({ phase: "idle", message: null }),
    [previewUrl, setPreviewUrl] = useState<string | null>(null),
    [result, setResult] = useState<MatchResult | null>(null);
  const worker = useRef<MatchingWorker | null>(null),
    preview = useRef<string | null>(null),
    operation = useRef(""),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    controller = useRef<AbortController | null>(null),
    phase = useRef<State["phase"]>("idle");
  function update(next: State) {
    phase.current = next.phase;
    setState(next);
  }
  function stopTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }
  function cleanup() {
    operation.current = "";
    stopTimer();
    controller.current?.abort();
    controller.current = null;
    worker.current?.terminate();
    worker.current = null;
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = null;
  }
  function reset() {
    cleanup();
    setPreviewUrl(null);
    setResult(null);
    update({ phase: "idle", message: null });
  }
  function fail(message: string, reloadRequired = false) {
    cleanup();
    setPreviewUrl(null);
    setResult(null);
    update({ phase: "error", message, reloadRequired });
  }
  function startTimer() {
    stopTimer();
    timer.current = setTimeout(
      () =>
        fail(
          "Photo comparison took too long. Choose a smaller photo, try again or continue exploring.",
        ),
      20000,
    );
  }
  useEffect(() => {
    reset();
    return cleanup;
  }, [key]);
  async function prepare(file: File) {
    reset();
    if (!identity || !identity.assetIds.length || identity.assetIds.length > 5)
      return;
    const id = crypto.randomUUID();
    operation.current = id;
    update({
      phase: "preparing",
      message: "Preparing your photo on this device…",
    });
    startTimer();
    try {
      if (file.size > 10_000_000)
        throw Error("Choose a photo smaller than 10 MB.");
      inspectImage(new Uint8Array(await file.arrayBuffer()), {
        maxPixels: 16_000_000,
        maxBytes: 10_000_000,
      });
      if (id !== operation.current || key !== latestKey.current) return;
      let target: MatchingWorker;
      try {
        target = (options.createWorker ?? createNativeWorker)();
      } catch {
        throw Error(workerMessages.unsupported);
      }
      worker.current = target;
      target.onerror = () => {
        if (id === operation.current && key === latestKey.current)
          fail(workerMessages.processing_error);
      };
      target.onmessage = (event) => {
        const message = event.data;
        if (
          id !== operation.current ||
          key !== latestKey.current ||
          message.operationId !== id ||
          JSON.stringify(message.identity) !== key
        )
          return;
        if (
          message.type === "preview" &&
          phase.current === "preparing" &&
          message.blob instanceof Blob
        ) {
          stopTimer();
          const url = URL.createObjectURL(message.blob);
          preview.current = url;
          setPreviewUrl(url);
          update({
            phase: "ready",
            message:
              "Your photo is ready. Choose Compare when you want to check it.",
          });
        } else if (message.type === "error")
          fail(workerMessages[message.code] ?? workerMessages.processing_error);
        else if (message.type === "ready" && phase.current === "comparing")
          update({
            phase: "comparing",
            message: "Comparing visible features on this device…",
          });
        else if (message.type === "progress" && phase.current === "comparing")
          update({
            phase: "comparing",
            message: "Checking the saved reference photos…",
          });
        else if (
          message.type === "result" &&
          phase.current === "comparing" &&
          ["similarities", "unconfirmed"].includes(message.status)
        ) {
          stopTimer();
          setResult({
            operationId: id,
            identity,
            status: message.status,
            methodVersion: message.methodVersion,
          });
          update({ phase: "result", message: null });
        }
      };
      target.postMessage({ type: "prepare", operationId: id, identity, file });
    } catch (error) {
      if (id === operation.current && key === latestKey.current)
        fail(
          error instanceof Error ? error.message : workerMessages.invalid_image,
        );
    }
  }
  async function compare() {
    if (phase.current !== "ready" || !identity || !worker.current) return;
    const id = operation.current,
      abort = new AbortController();
    controller.current = abort;
    update({
      phase: "comparing",
      message: "Loading the saved reference photos…",
    });
    startTimer();
    try {
      const references: MatchingReference[] = await (
        options.loadReferences ?? loadMatchingReferences
      )(identity, abort.signal);
      if (
        id !== operation.current ||
        key !== latestKey.current ||
        abort.signal.aborted
      )
        return;
      if (
        references.length !== identity.assetIds.length ||
        new Set(references.map((item) => item.assetId)).size !==
          references.length ||
        references.some(
          (item) =>
            !identity.assetIds.includes(item.assetId) ||
            item.bytes.byteLength < 1 ||
            item.bytes.byteLength > 2_000_000,
        )
      )
        throw Error("reference_unavailable");
      worker.current?.postMessage(
        { type: "compare", operationId: id, identity, references },
        references.map((item) => item.bytes),
      );
    } catch (error) {
      if (
        id === operation.current &&
        key === latestKey.current &&
        !abort.signal.aborted
      )
        fail(
          error instanceof PhotoError && error.code === "publication_changed"
            ? "This published tour changed. Reload it before comparing the current reference photos."
            : workerMessages.reference_unavailable,
          error instanceof PhotoError && error.code === "publication_changed",
        );
    }
  }
  return {
    state,
    previewUrl,
    result,
    prepare,
    compare,
    cancel: reset,
    retry: reset,
  };
}
