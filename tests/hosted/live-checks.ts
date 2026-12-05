import { authoringChecks, authoringForeignChecks } from "./authoring-checks";
import { supabase } from "../../src/lib/supabase";
import { readConfig } from "../../src/lib/config";
const output = document.querySelector("pre")!,
  button = document.querySelector("button")!,
  download = document.querySelector("a")!;
const config = readConfig();
const canonical = (value: unknown) =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
const foreignTour = "394f9f1c-8d88-4fff-a934-038dc9e760e6";
let report: Record<string, unknown>;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
button.addEventListener("click", async () => {
  button.disabled = true;
  output.textContent = "Running real backend checks…";
  const checks: { name: string; passed: boolean }[] = [],
    fixtures: { id: string; title: string; testFixture: true }[] = [],
    runId = crypto.randomUUID();
  try {
    output.textContent = "Verifying session…";
    const session = (await supabase.auth.getSession()).data.session;
    assert(session, "Sign in on this origin before running checks.");
    const verified = await supabase.auth.getUser();
    assert(verified.data.user, "The author session must still be valid.");
    let active = 0,
      maxActive = 0;
    async function call(
      name: string,
      args: Record<string, unknown>,
      anonymous = false,
    ) {
      output.textContent = "Request: " + name;
      active++;
      maxActive = Math.max(maxActive, active);
      try {
        const r = await fetch(config.supabaseUrl + "/rest/v1/rpc/" + name, {
          method: "POST",
          cache: "no-store",
          signal: AbortSignal.timeout(30000),
          headers: {
            apikey: config.publishableKey,
            "Content-Type": "application/json",
            ...(!anonymous
              ? { Authorization: "Bearer " + session!.access_token }
              : {}),
          },
          body: JSON.stringify(args),
        });
        const text = await r.text();
        output.textContent = "Completed " + name + " HTTP " + r.status;
        return {
          ok: r.ok,
          status: r.status,
          data: text ? JSON.parse(text) : null,
        };
      } finally {
        active--;
      }
    }
    const mode =
      new URL(location.href).searchParams.get("mode") || "concurrency";
    if (mode === "authoring") {
      await authoringChecks(call, checks, fixtures, () => maxActive);
    } else if (mode === "authoring-foreign") {
      await authoringForeignChecks(call, checks);
    } else if (mode === "foreign") {
      const owned = await call("get_draft", { p_id: foreignTour });
      assert(
        !owned.ok && owned.data.message === "not_found",
        "Foreign draft must be denied.",
      );
      checks.push({ name: "foreign get_draft RPC denied", passed: true });
      const valid = {
        title: "Foreign write attempt",
        introduction: "Fictional",
        checkpoints: [],
      };
      for (const [name, args] of [
        [
          "save_tour",
          { p_id: foreignTour, p_expected_revision: 1, p_content: valid },
        ],
        ["publish_tour", { p_id: foreignTour, p_expected_revision: 1 }],
        ["unpublish_tour", { p_id: foreignTour }],
      ] as const) {
        const r = await call(name, args);
        assert(
          !r.ok && r.data.message === "not_found",
          "Foreign write/publication RPC must be denied.",
        );
        checks.push({ name: "foreign " + name + " denied", passed: true });
      }
      const p = await call(
        "get_public_tour",
        { p_share_id: "4a44f9c7-f630-4993-87ad-c9c763f13e39" },
        true,
      );
      assert(p.ok && p.data?.content, "Published fixture must be available.");
      const assetId = p.data.content.checkpoints.flatMap(
        (c: { photos: { assetId: string }[] }) => c.photos,
      )[0]?.assetId;
      assert(assetId, "Published photo required.");
      const r = await fetch(config.supabaseUrl + "/functions/v1/sign-photos", {
        method: "POST",
        headers: {
          apikey: config.publishableKey,
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: "author",
          tourId: foreignTour,
          assetIds: [assetId],
        }),
      });
      const data = await r.json();
      assert(
        r.status === 403 && data.error === "forbidden",
        "Foreign author photo signing must be denied.",
      );
      checks.push({
        name: "foreign author media signing denied",
        passed: true,
      });
    } else {
      function content(title: string, marker: string, ids: string[]) {
        return {
          title,
          introduction: "Fictional overlapping request verification.",
          checkpoints: ids.map((id, i) => ({
            id,
            title: "Point " + (i + 1),
            coordinates: { lat: 0, lng: 0 },
            locationDescription: "Fictional guidance",
            explanation: marker + " " + i,
            activityPrompt: "",
            photos: [],
          })),
        };
      }
      for (const scenario of [
        "save/save",
        "save/publish",
        "publish/unpublish",
      ]) {
        const id = crypto.randomUUID(),
          title = "[Test] API race " + runId + " " + scenario,
          ids = [0, 1, 2].map(() => crypto.randomUUID()),
          a = content(title, "A", ids),
          b = content(title, "B", ids);
        assert(
          (await call("create_tour", { p_id: id })).ok,
          "Fixture creation failed.",
        );
        fixtures.push({ id, title, testFixture: true });
        const first = await call("save_tour", {
          p_id: id,
          p_expected_revision: 1,
          p_content: a,
        });
        assert(first.ok, "Initial fixture save failed.");
        const revision = first.data.revision;
        if (scenario === "save/save") {
          const rr = await Promise.all([
            call("save_tour", {
              p_id: id,
              p_expected_revision: revision,
              p_content: a,
            }),
            call("save_tour", {
              p_id: id,
              p_expected_revision: revision,
              p_content: b,
            }),
          ]);
          assert(
            rr.filter((r) => r.ok).length === 1 &&
              rr.filter((r) => r.data.code === "PT409").length === 1,
            "Exactly one save must win and the other report a revision conflict.",
          );
          const draft = await call("get_draft", { p_id: id });
          assert(
            draft.ok &&
              draft.data.revision === revision + 1 &&
              canonical(draft.data.content) ===
                canonical(rr.find((r) => r.ok)!.data.content),
            "Final draft must match one whole winning content.",
          );
        } else if (scenario === "save/publish") {
          const [saved, published] = await Promise.all([
            call("save_tour", {
              p_id: id,
              p_expected_revision: revision,
              p_content: b,
            }),
            call("publish_tour", { p_id: id, p_expected_revision: revision }),
          ]);
          assert(saved.ok, "The save must succeed.");
          assert(
            published.ok || published.data.code === "PT409",
            "Publish must succeed atomically or conflict.",
          );
          const draft = await call("get_draft", { p_id: id });
          assert(
            draft.data.revision === revision + 1 &&
              canonical(draft.data.content) === canonical(b),
            "New draft must be whole B.",
          );
          if (published.ok) {
            const pub = await call(
              "get_public_tour",
              { p_share_id: published.data.share_id },
              true,
            );
            assert(
              pub.ok && canonical(pub.data.content) === canonical(a),
              "Concurrent publication must be whole prior A.",
            );
          }
        } else {
          const baseline = await call("publish_tour", {
            p_id: id,
            p_expected_revision: revision,
          });
          assert(baseline.ok, "Initial publication failed.");
          const rr = await Promise.all([
            call("publish_tour", { p_id: id, p_expected_revision: revision }),
            call("unpublish_tour", { p_id: id }),
          ]);
          assert(
            rr.every((r) => r.ok),
            "Both serialized publication changes must succeed.",
          );
          const pub = await call(
            "get_public_tour",
            { p_share_id: baseline.data.share_id },
            true,
          );
          assert(
            pub.ok &&
              (pub.data === null ||
                canonical(pub.data.content) === canonical(a)),
            "Result must be unavailable or one complete current snapshot.",
          );
          assert(
            rr[0].data.share_id === baseline.data.share_id,
            "Stable share ID changed.",
          );
        }
        checks.push({
          name: "overlapping HTTP " + scenario + " atomic result",
          passed: true,
        });
      }
      assert(maxActive >= 2, "Two HTTP requests must overlap.");
      checks.push({
        name: "two requests in flight concurrently",
        passed: true,
      });
    }
    report = {
      format: 1,
      projectRef: "uxyejxmhhtwalfhqzuac",
      runId,
      mode,
      executedAt: new Date().toISOString(),
      passed: true,
      checks,
      fixtures,
      limits:
        "Actual browser sessions and real HTTP requests. Does not instrument server connection IDs or force every possible SQL lock ordering.",
    };
  } catch (e) {
    report = {
      format: 1,
      projectRef: "uxyejxmhhtwalfhqzuac",
      runId,
      executedAt: new Date().toISOString(),
      passed: false,
      checks,
      fixtures,
      error: e instanceof Error ? e.message : "Check failed",
    };
  }
  output.textContent = JSON.stringify(report, null, 2);
  download.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  download.download = "fyp-hosted-checks-" + runId + ".json";
  download.hidden = false;
});
