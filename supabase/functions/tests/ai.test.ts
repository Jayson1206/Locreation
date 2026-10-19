import { strict as assert } from "node:assert";
import {
  generateExperience,
  buildAiInput,
  aiInputFingerprint,
  type AiPort,
  type AiClaim,
} from "../_shared/ai.ts";
import {
  parseAuthoringContext,
  type AuthoringBundle,
  type AiProposal,
} from "../../../src/domain/authoring.ts";
import { ApiError } from "../_shared/http.ts";
const owner = "10000000-0000-4000-8000-000000000001",
  tour = "20000000-0000-4000-8000-000000000001",
  checkpoint = "30000000-0000-4000-8000-000000000001",
  requestId = "40000000-0000-4000-8000-000000000001",
  asset = "50000000-0000-4000-8000-000000000001";
function bundle(): AuthoringBundle {
  return {
    draft: {
      id: tour,
      revision: 2,
      updatedAt: "2026-10-19T12:00:00Z",
      content: {
        title: "Fictional signs",
        introduction: "A permitted development example.",
        checkpoints: [
          {
            id: checkpoint,
            title: "Fictional notice",
            coordinates: { lat: 1.234567, lng: 9.876543 },
            locationDescription: "Use the pictured sign.",
            explanation: "Look at the supplied details.",
            activityPrompt: "Count two features.",
            photos: [],
          },
        ],
      },
    },
    contextRevision: 1,
    context: parseAuthoringContext({
      brief: "Develop an observation walk from these supplied details.",
    }),
  };
}
const output = () => ({
  suggestions: [
    { checkpointLabel: null, field: "title", value: "An observation walk" },
    {
      checkpointLabel: null,
      field: "introduction",
      value: "Look closely at the fictional signs.",
    },
    ...["title", "locationDescription", "explanation", "activityPrompt"].map(
      (field) => ({
        checkpointLabel: "checkpoint_1",
        field,
        value: "A reviewed fictional description.",
      }),
    ),
  ],
  suggestedOrder: null,
  questions: [],
});
function request(body: unknown, origin = "https://locreation.pages.dev") {
  return new Request("https://example.test", {
    method: "POST",
    headers: {
      authorization: "Bearer fictional",
      origin,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
function preparedBody() {
  return {
    action: "prepare",
    preparationId: "60000000-0000-4000-8000-000000000001",
    tourId: tour,
    draftRevision: 2,
    contextRevision: 1,
    proposalId: null,
    proposalVersion: null,
    scope: { kind: "whole" },
    testConsent: true,
  };
}
async function fakePort(overrides: Partial<AiPort> = {}) {
  const source = bundle();
  let completed: AiProposal | null = null,
    calls = 0;
  const claim: AiClaim = {
    status: "claimed",
    bundle: source,
    scope: { kind: "whole" },
    requestId,
    inputFingerprint: await aiInputFingerprint(
      source,
      { kind: "whole" },
      "gemini-3.5-flash-lite",
    ),
    previousProposal: null,
  };
  const port: AiPort = {
    config: {
      apiKey: "fictional-key",
      model: "gemini-3.5-flash-lite",
      authorIds: [owner],
      limits: { burst: 5, authorDay: 20, globalDay: 100 },
    },
    authenticate: async () => owner,
    readBundle: async () => source,
    findPreparation: async () => null,
    inspectPhotos: async () => [],
    readSelectedPhotos: async () => [],
    prepare: async () => ({ requestId, expiresAt: "2026-10-20T12:00:00Z" }),
    claim: async () =>
      completed ? { status: "completed", proposal: completed } : claim,
    complete: async (_owner, _request, proposal) => {
      completed = proposal;
      return proposal;
    },
    fail: async () => {},
    generate: async () => {
      calls++;
      return {
        output: output(),
        usage: { inputTokens: 100, outputTokens: 80 },
      };
    },
    ...overrides,
  };
  return {
    port,
    source,
    claim,
    calls: () => calls,
    completed: () => completed,
  };
}
Deno.test(
  "AI input contains only selected author material with request-local labels",
  () => {
    const source = bundle();
    source.draft.content.checkpoints[0].photos = [
      {
        assetId: asset,
        role: "illustration",
        description: "A permitted fictional sketch",
      },
    ];
    source.context.checkpoints[checkpoint] = {
      placeLabel: "Fictional sign",
      notes: "A source fact to verify",
      aiPhotoIds: [asset],
    };
    const input = buildAiInput(source, { kind: "whole" });
    assert.equal(input.photos[0].assetId, asset);
    assert.equal(input.labelToCheckpointId.checkpoint_1, checkpoint);
    for (const excluded of [tour, checkpoint, asset, "1.234567", "9.876543"])
      assert.equal(input.text.includes(excluded), false);
    assert.match(input.text, /A source fact to verify/);
    assert.match(input.text, /A permitted fictional sketch/);
  },
);
Deno.test(
  "foreign checkpoint/photo selections and overlong whole inputs are rejected before provider use",
  () => {
    const source = bundle();
    source.context.checkpoints[checkpoint] = {
      placeLabel: "",
      notes: "",
      aiPhotoIds: [asset],
    };
    assert.throws(
      () => buildAiInput(source, { kind: "whole" }),
      /invalid_source_selection/,
    );
    const many = bundle();
    many.draft.content.checkpoints = Array.from({ length: 11 }, (_, i) => ({
      ...many.draft.content.checkpoints[0],
      id: "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
    }));
    assert.throws(
      () => buildAiInput(many, { kind: "whole" }),
      /ai_checkpoint_limit/,
    );
    const verbose = bundle();
    verbose.draft.content.checkpoints = Array.from({ length: 10 }, (_, i) => ({
      ...verbose.draft.content.checkpoints[0],
      id: "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
      explanation: "x".repeat(6000),
    }));
    assert.throws(
      () => buildAiInput(verbose, { kind: "whole" }),
      /ai_text_limit/,
    );
  },
);
Deno.test(
  "non-allowlisted, unsigned and unconfigured AI never reads source or calls a provider",
  async () => {
    for (const mode of ["unsigned", "unconfigured", "foreign"] as const) {
      const f = await fakePort();
      f.port.readBundle = async () => {
        throw Error("must not read private source");
      };
      if (mode === "unsigned")
        f.port.authenticate = async () => {
          throw new ApiError("sign_in_required", 401);
        };
      if (mode === "unconfigured") f.port.config.apiKey = "";
      if (mode === "foreign") f.port.config.authorIds = [];
      assert.equal(
        (await generateExperience(request(preparedBody()), f.port)).status,
        mode === "unsigned" ? 401 : mode === "foreign" ? 403 : 503,
      );
      assert.equal(f.calls(), 0);
    }
  },
);
Deno.test(
  "prepared request controls are bounded and adult non-sensitive test consent is required",
  async () => {
    const f = await fakePort();
    assert.equal(
      (
        await generateExperience(
          request({ ...preparedBody(), testConsent: false }),
          f.port,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await generateExperience(
          request({ ...preparedBody(), extra: "x".repeat(8193) }),
          f.port,
        )
      ).status,
      413,
    );
    assert.equal(
      (
        await generateExperience(
          request(preparedBody(), "https://locreation.pages.dev.evil.test"),
          f.port,
        )
      ).status,
      403,
    );
    assert.equal(f.calls(), 0);
  },
);
Deno.test(
  "completed or terminal request retries never create another model call",
  async () => {
    const f = await fakePort();
    const response = await generateExperience(
      request({ action: "generate", requestId }),
      f.port,
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).status, "ready");
    assert.equal(f.calls(), 1);
    const replay = await generateExperience(
      request({ action: "generate", requestId }),
      f.port,
    );
    assert.equal((await replay.json()).status, "ready");
    assert.equal(f.calls(), 1);
    f.port.claim = async () => ({ status: "terminal", code: "applied" });
    assert.equal(
      (
        await (
          await generateExperience(
            request({ action: "generate", requestId }),
            f.port,
          )
        ).json()
      ).status,
      "terminal",
    );
    assert.equal(f.calls(), 1);
  },
);
Deno.test(
  "malformed or incomplete model output cannot become a saved proposal",
  async () => {
    for (const bad of [
      { ...output(), suggestions: [] },
      { ...output(), coordinates: { lat: 1, lng: 2 } },
      {
        ...output(),
        suggestions: [
          { checkpointLabel: "unknown", field: "title", value: "Bad" },
        ],
      },
    ]) {
      const f = await fakePort({
        generate: async () => ({
          output: bad,
          usage: { inputTokens: 0, outputTokens: 0 },
        }),
      });
      const response = await generateExperience(
        request({ action: "generate", requestId }),
        f.port,
      );
      assert.equal(response.status, 502);
      assert.equal(f.completed(), null);
    }
  },
);
Deno.test(
  "prepare replay returns the issued request even when current source was later edited",
  async () => {
    const f = await fakePort();
    f.port.findPreparation = async () => ({
      requestId,
      expiresAt: "2026-10-20T12:00:00Z",
    });
    f.port.readBundle = async () => {
      throw Error("must not reread changed source for exact replay");
    };
    const response = await generateExperience(request(preparedBody()), f.port);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).requestId, requestId);
    assert.equal(f.calls(), 0);
  },
);
Deno.test(
  "metadata and actual downloaded image budgets are enforced before provider dispatch",
  async () => {
    for (const mode of ["foreign", "oversize", "changed"] as const) {
      const f = await fakePort();
      f.source.draft.content.checkpoints[0].photos = [
        { assetId: asset, role: "location", description: "Fictional photo" },
      ];
      f.source.context.checkpoints[checkpoint] = {
        placeLabel: "",
        notes: "",
        aiPhotoIds: [asset],
      };
      f.claim.inputFingerprint = await aiInputFingerprint(
        f.source,
        { kind: "whole" },
        f.port.config.model,
      );
      f.port.inspectPhotos = async () => [
        {
          assetId: mode === "foreign" ? requestId : asset,
          bytes: mode === "oversize" ? 2000001 : 2,
        },
      ];
      f.port.readSelectedPhotos = async () => [
        {
          checkpointLabel: "checkpoint_1",
          mimeType: "image/jpeg",
          bytes: new Uint8Array(mode === "changed" ? 3 : 2),
        },
      ];
      const response = await generateExperience(
        request({ action: "generate", requestId }),
        f.port,
      );
      assert.equal(response.status, 400);
      assert.equal(f.calls(), 0);
    }
  },
);
Deno.test(
  "a provider that does not settle is bounded by the provider deadline and never finalizes",
  async () => {
    const f = await fakePort({ generate: () => new Promise(() => {}) });
    f.port.config.providerMs = 5;
    f.port.config.overallMs = 100;
    const response = await generateExperience(
      request({ action: "generate", requestId }),
      f.port,
    );
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "ai_timeout");
    assert.equal(f.completed(), null);
  },
);
Deno.test(
  "fields regeneration preserves every unrequested value and previous order on the same source base",
  async () => {
    const f = await fakePort();
    const first = await generateExperience(
      request({ action: "generate", requestId }),
      f.port,
    );
    const previous: AiProposal = (await first.json()).proposal;
    f.claim.scope = {
      kind: "fields",
      targets: [{ checkpointId: checkpoint, field: "title" }],
    };
    f.claim.previousProposal = previous;
    f.claim.inputFingerprint = await aiInputFingerprint(
      f.source,
      f.claim.scope,
      f.port.config.model,
    );
    f.port.claim = async () => f.claim;
    f.port.generate = async () => ({
      output: {
        suggestions: [
          {
            checkpointLabel: "checkpoint_1",
            field: "title",
            value: "Revised only this field",
          },
        ],
        suggestedOrder: null,
        questions: ["Verify the sign wording."],
      },
      usage: { inputTokens: 10, outputTokens: 10 },
    });
    const response = await generateExperience(
      request({ action: "generate", requestId }),
      f.port,
    );
    const proposal: AiProposal = (await response.json()).proposal;
    assert.equal(response.status, 200);
    assert.equal(proposal.id, previous.id);
    assert.equal(proposal.version, 2);
    assert.deepEqual(
      proposal.suggestions.filter(
        (item) => !(item.checkpointId === checkpoint && item.field === "title"),
      ),
      previous.suggestions.filter(
        (item) => !(item.checkpointId === checkpoint && item.field === "title"),
      ),
    );
    assert.deepEqual(proposal.suggestedOrder, previous.suggestedOrder);
  },
);
Deno.test(
  "capabilities reveal no source or credential and distinguish disabled development access",
  async () => {
    const f = await fakePort();
    f.port.config.apiKey = "";
    f.port.readBundle = async () => {
      throw Error("must not read private source");
    };
    const response = await generateExperience(
      request({ action: "capabilities" }),
      f.port,
    );
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.equal(JSON.parse(body).enabled, false);
    assert.equal(body.includes("fictional-key"), false);
  },
);

Deno.test(
  "scoped provider schema permits only the requested field, label and no reorder",
  async () => {
    const f = await fakePort();
    const input = buildAiInput(f.source, {
      kind: "fields",
      targets: [{ checkpointId: null, field: "introduction" }],
    });
    const schema = input.responseSchema as {
      properties: {
        suggestions: {
          items: {
            properties: {
              field: { enum: string[] };
              checkpointLabel: unknown;
              value: { maxLength: number };
            };
          };
        };
        suggestedOrder: unknown;
      };
    };
    assert.deepEqual(
      schema.properties.suggestions.items.properties.field.enum,
      ["introduction"],
    );
    assert.deepEqual(
      schema.properties.suggestions.items.properties.checkpointLabel,
      { type: "null" },
    );
    assert.equal(
      schema.properties.suggestions.items.properties.value.maxLength,
      2000,
    );
    assert.deepEqual(schema.properties.suggestedOrder, { type: "null" });
  },
);
