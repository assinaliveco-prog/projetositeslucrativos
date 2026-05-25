# Roadmap: Local Site Sales Automation

**Created:** 2026-05-21

## Phase 1 - Foundation, CSV Intake, and Qualification

**Goal:** Build the local lead pipeline that reads candidate businesses, normalizes records, scores opportunity, and writes a reviewable CSV.

**Requirements:** LEAD-01, LEAD-03, LEAD-04, QUAL-01, QUAL-02, QUAL-03, QUAL-04, CSV-01, CSV-02, OPS-01, OPS-02, OPS-03

**Deliverables:**
- Project scaffold with npm scripts and environment docs.
- Seed CSV provider.
- Lead schema and normalization.
- Qualification/scoring engine.
- CSV writer and event log helpers.
- Tests for core scoring and CSV behavior.

**Success Criteria:**
- `npm test` passes.
- `npm run collect` creates `data/output/leads.csv`.
- Generated CSV contains scoring reasons and outreach gates.

## Phase 2 - Provider Expansion and Outreach Webhook

**Goal:** Add optional official API collection and dispatch approved leads to the sales bot webhook.

**Requirements:** LEAD-02, CSV-03, HOOK-01, HOOK-02, HOOK-03, HOOK-04

**Deliverables:**
- Google Places Text Search provider.
- Dry-run dispatch command.
- Signed webhook client.
- Rate-limited dispatch loop.
- Event log entries for sent/skipped/failed leads.

**Success Criteria:**
- Dry run shows eligible leads without network calls.
- Webhook dispatch skips unapproved leads.
- Signature header is present when `WEBHOOK_SECRET` is configured.

## Phase 3 - Sale Webhook and Site-Build Handoff

**Goal:** Receive sales from the bot, create a site brief, store it for review, and optionally forward it to a site-builder automation.

**Requirements:** SALE-01, SALE-02, SALE-03, SALE-04, SALE-05

**Deliverables:**
- Local HTTP server with health and sale webhook endpoints.
- Site brief generator.
- Pending review storage.
- Optional site-builder webhook forwarder.
- Approval endpoint for site briefs.

**Success Criteria:**
- Sale webhook returns a generated brief id.
- Brief file is written with `pending_review`.
- Forwarding to site-builder webhook is controlled by configuration.

## Phase 4 - Review Dashboard and CRM Integrations

**Goal:** Add a browser UI and optional CRM/sheet sync once the automation path is proven.

**Status:** Partially complete - local review dashboard and site brief approval are implemented; CRM/sheet sync remains deferred.

**Requirements:** INT-01, INT-02, INT-03, INT-04, AI-01, AI-02, AI-03

**Deliverables:**
- Lead review dashboard.
- Site brief approval dashboard.
- CRM/Google Sheets sync.
- Copy/site critique assistants.

**Success Criteria:**
- User can review, approve, reject, and export from a UI.
- CRM sync does not bypass approval gates.

---
*Roadmap initialized: 2026-05-21*
