import type { Page } from "@playwright/test";
import { authoringFixture, proposalFixture } from "../fixtures/authoring";
import {
  applyProposalSelection,
  type AiProposal,
  type AiSelection,
} from "../../src/domain/authoring";
export const fixtureShareId = "80000000-0000-4000-8000-000000000001";
export async function installAppFixtures(
  page: Page,
  {
    author = false,
    restoredProposal = false,
  }: { author?: boolean; restoredProposal?: boolean } = {},
) {
  let bundle = authoringFixture();
  const assetId = "40000000-0000-4000-8000-000000000001";
  bundle.draft.content.checkpoints[0].photos = [
    {
      assetId,
      role: "location",
      description: "Invented observation board",
      useForMatching: true,
    },
  ];
  bundle.context.checkpoints[bundle.draft.content.checkpoints[0].id] = {
    placeLabel: "Invented sign",
    notes: "A fictional board with coloured shapes. No historical claims.",
    aiPhotoIds: [assetId],
  };
  let proposal: AiProposal | null = restoredProposal
    ? proposalFixture(bundle)
    : null;
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  if (author)
    await page.addInitScript(() => {
      const user = {
        id: "90000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
        email: "author@example.test",
        app_metadata: { provider: "google", providers: ["google"] },
        user_metadata: { full_name: "Development Author" },
        created_at: "2026-10-01T00:00:00Z",
      };
      const expires_at = Math.floor(Date.now() / 1000) + 3600;
      const encode = (value: unknown) =>
        btoa(JSON.stringify(value))
          .replaceAll("=", "")
          .replaceAll("+", "-")
          .replaceAll("/", "_");
      const token =
        encode({ alg: "HS256", typ: "JWT" }) +
        "." +
        encode({ sub: user.id, exp: expires_at, aud: "authenticated" }) +
        ".fixture";
      localStorage.setItem(
        "sb-fixture-auth-token",
        JSON.stringify({
          access_token: token,
          refresh_token: "fictional-refresh",
          expires_at,
          expires_in: 3600,
          token_type: "bearer",
          user,
        }),
      );
    });
  await page.route("https://fixture.supabase.co/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      body = request.postDataJSON() ?? {};
    calls.push({ path, body });
    const respond = (value: unknown) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(value),
      });
    if (path.endsWith("/get_public_tour"))
      return respond({
        share_id: fixtureShareId,
        revision: 8,
        content: bundle.draft.content,
        published_at: "2026-10-19T12:00:00Z",
      });
    if (path.endsWith("/sign-photos"))
      return respond(
        (body.assetIds as string[]).map((assetId) => ({
          assetId,
          url: "http://127.0.0.1:5174/tests/fixtures/matching/reference.png",
          expiresAt: "2099-01-01T00:00:00Z",
        })),
      );
    if (path.endsWith("/get_authoring_bundle")) return respond(bundle);
    if (path.endsWith("/list_tours"))
      return respond([
        {
          id: bundle.draft.id,
          title: bundle.draft.content.title,
          revision: bundle.draft.revision,
          updated_at: bundle.draft.updatedAt,
          share_id: null,
          published_draft_revision: null,
          is_published: false,
        },
      ]);
    if (path.endsWith("/get_ai_proposal")) return respond(proposal);
    if (path.endsWith("/save_authoring_bundle")) {
      const content = body.p_content as typeof bundle.draft.content,
        context = body.p_context as typeof bundle.context;
      bundle = {
        draft: {
          ...bundle.draft,
          revision:
            bundle.draft.revision +
            (JSON.stringify(content) !== JSON.stringify(bundle.draft.content)
              ? 1
              : 0),
          content,
        },
        contextRevision:
          bundle.contextRevision +
          (JSON.stringify(context) !== JSON.stringify(bundle.context) ? 1 : 0),
        context,
      };
      return respond(bundle);
    }
    if (path.endsWith("/generate-experience")) {
      if (body.action === "capabilities") return respond({ enabled: true });
      if (body.action === "prepare")
        return respond({
          status: "prepared",
          requestId: "30000000-0000-4000-8000-000000000001",
          expiresAt: "2099-01-01T00:00:00Z",
        });
      if (body.action === "generate") {
        proposal = proposalFixture(bundle);
        return respond({ status: "ready", proposal });
      }
    }
    if (path.endsWith("/apply_ai_proposal") && proposal) {
      bundle = {
        ...bundle,
        draft: {
          ...bundle.draft,
          revision: bundle.draft.revision + 1,
          content: applyProposalSelection(
            bundle.draft.content,
            proposal,
            body.p_selection as AiSelection,
          ),
        },
      };
      proposal = null;
      return respond({
        bundle,
        operationId: body.p_operation_id,
        appliedRevision: bundle.draft.revision,
      });
    }
    if (path.endsWith("/dismiss_ai_proposal")) {
      proposal = null;
      return respond(null);
    }
    return route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Unexpected local fixture request" }),
    });
  });
  return { calls, getBundle: () => bundle };
}
