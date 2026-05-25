# Phase 4: Review Dashboard - Context

**Gathered:** 2026-05-21
**Status:** Ready for implementation
**Mode:** Autonomous continuation

## Phase Boundary

Add a local dashboard so the user can review leads, approve/reject outreach, run dry-run dispatch, inspect site briefs created after sales, and approve briefs before final handoff.

## Implementation Decisions

- Keep the dashboard served by the existing Node HTTP server to avoid framework overhead.
- Use static HTML/CSS/JS under `public/`.
- Keep data source as the existing CSV and JSON files.
- Do not bypass outreach approval/consent gates.
- Dashboard approval actions are local same-origin API calls; external sale webhooks still use `WEBHOOK_SECRET`.

## Existing Code Insights

- `src/server.js` already owns HTTP routing.
- `src/storage.js` owns CSV and site brief persistence.
- `src/pipeline.js` owns collection and dispatch flows.

## Deferred Ideas

- CRM sync.
- Authenticated multi-user dashboard.
- Full generated-site preview iframe.
