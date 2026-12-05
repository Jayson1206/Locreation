# Locreation

Turn places into experiences.

Working website: https://locreation.pages.dev

The previous address, https://fyp-educational-tours.pages.dev, remains available for existing shared links. Both websites use the same authored data.

Locreation lets authors sign in with Google, create checkpoints, write guidance and learning content, upload photos, and pin places on a map. Save a private draft, preview it, then publish a stable link. Learners open that link without signing in and can visit any checkpoint. Start and Finish indicate the suggested order. GPS never controls access.

The manual workflow now includes development-only Gemini authoring suggestions and optional on-device checkpoint photo comparison. AI suggestions require review and explicit Apply; publishing stays separate. Matching is experimental and never gates access. It is a separate application from the older Fieldnotes prototype.

See [trying the features](docs/trying-ai-and-photo-matching.md), [release verification](docs/combined-release-2026-10-20.md) and [evaluation budget](docs/evaluation-ai-budget.md).

## Run locally

```powershell
Set-Location C:\Users\User\Downloads\Github\FinalYearProject
npm.cmd ci
npm.cmd run dev
```

The local website uses http://127.0.0.1:5173. Public browser configuration belongs in ignored .env.local, following .env.example. Google client secrets and Supabase service credentials never belong in VITE variables.

## Authoring

1. Choose My tours, sign in with Google and create a tour.
2. Add checkpoints. Fill the title, finding guidance and educational explanation. Activities and photos are optional.
3. Select a checkpoint and click the map to place its pin. Drag the selected pin or enter coordinates to adjust it.
4. Upload JPEG, PNG or WebP photos, select their purpose and describe them. Uploading is separate from saving.
5. Save draft. Use Preview, then Publish. Copy the published link.
6. Later edits remain private until Publish updates. Unpublish stops new visits; republish keeps the same link.

Source photos must be under 10 MB and at most 40 megapixels. Very large phone images should be resized first. The browser prepares a JPEG and the server independently validates and re-encodes it. Only processed JPEGs up to 1600 pixels per side and 2 MB are stored; embedded metadata is removed. A checkpoint supports up to 5 photos and a tour up to 100 checkpoints.

## Checks and maintenance

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:database
npm.cmd run test:edge
npm.cmd run test:reports
npm.cmd run check:config
npm.cmd run build
```

[Setup](docs/setup.md) records the actual accounts, redirects and deployment commands. [Verification](docs/verification.md) distinguishes automated, live and user-reported phone evidence. [Operations](docs/operations.md) explains backups, free limits and recovery. [Continuation](docs/continuation.md) records the current state for future work.

All implementation work is in this repository, branch feat/manual-tour-website. No Git remote has been configured, and no push has been performed.
