let worker: Worker | null = null,
  url: string | null = null;
const identity = {
  mode: "public",
  shareId: "fictional",
  revision: 1,
  checkpointId: "fictional-sign",
  assetIds: [] as string[],
};
let operationId = "";
const status = document.querySelector("#status")!,
  runtime = document.querySelector("#runtime")!,
  compare = document.querySelector<HTMLButtonElement>("#compare")!;
document.querySelector("#start")!.addEventListener("click", async () => {
  worker?.terminate();
  if (url) URL.revokeObjectURL(url);
  compare.disabled = true;
  identity.assetIds = Array.from(
    document.querySelector<HTMLInputElement>("#references")!.files ?? [],
    (_, index) => "fixture_" + index,
  );
  document.querySelector("#result")!.textContent = "";
  worker = new Worker("/vendor/matching-worker.js");
  operationId = crypto.randomUUID();
  worker.onerror = () => {
    status.textContent = "worker-error";
  };
  worker.onmessage = async (event) => {
    if (event.data.operationId !== operationId) return;
    const { type } = event.data;
    if (type === "preview") {
      url = URL.createObjectURL(event.data.blob);
      document.querySelector<HTMLImageElement>("#preview")!.src = url;
      compare.disabled = false;
      status.textContent = "prepared";
    }
    if (type === "ready")
      runtime.textContent =
        "runtime ready: ORB, knnMatch and findHomography exercised";
    if (type === "result")
      document.querySelector("#result")!.textContent = event.data.status;
    if (type === "error") status.textContent = "error: " + event.data.code;
  };
  const canvas = document.createElement("canvas");
  canvas.width = 2000;
  canvas.height = 1000;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 2000, 1000);
  context.fillStyle = "#234";
  context.font = "bold 100px sans-serif";
  context.fillText("Fictional observation sign", 100, 300);
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((value) => resolve(value!), "image/png"),
  );
  worker.postMessage({
    type: "prepare",
    identity,
    operationId,
    file:
      document.querySelector<HTMLInputElement>("#query")!.files?.[0] ??
      new File([blob], "fictional.png", { type: "image/png" }),
  });
});
compare.addEventListener("click", async () => {
  const references = [];
  for (const [index, file] of Array.from(
    document.querySelector<HTMLInputElement>("#references")!.files ?? [],
  ).entries())
    references.push({
      assetId: "fixture_" + index,
      bytes: await file.arrayBuffer(),
    });
  worker?.postMessage(
    { type: "compare", identity, operationId, references },
    references.map((item) => item.bytes),
  );
});
