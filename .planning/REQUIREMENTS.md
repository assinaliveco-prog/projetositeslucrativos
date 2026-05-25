# Requirements: Local Site Sales Automation

**Defined:** 2026-05-21
**Core Value:** Find local businesses that likely need a better website and move only approved leads through the sales and site-generation pipeline.

## v1 Requirements

### Lead Collection

- [ ] **LEAD-01**: User can load local business candidates from `data/input/local-businesses.csv`.
- [ ] **LEAD-02**: User can optionally collect businesses from Google Places Text Search when `GOOGLE_PLACES_API_KEY` is configured.
- [ ] **LEAD-03**: The system normalizes business name, category, city, address, phone, email, website, source, and reputation fields into one lead schema.
- [ ] **LEAD-04**: Duplicate leads are merged by stable business identity instead of producing repeated CSV rows.

### Qualification

- [ ] **QUAL-01**: The system detects whether a business has a website.
- [ ] **QUAL-02**: The system classifies reputation from rating and review count.
- [ ] **QUAL-03**: The system computes an opportunity score with human-readable reasons.
- [ ] **QUAL-04**: Leads below the configured score threshold are kept for review but not dispatched.

### Review and Export

- [ ] **CSV-01**: The system writes reviewed lead candidates to `data/output/leads.csv`.
- [ ] **CSV-02**: The CSV includes `approvedForOutreach` and `outreachConsent` gates.
- [ ] **CSV-03**: The user can run a dry-run dispatch that shows what would be sent without calling webhooks.

### Outreach Webhook

- [ ] **HOOK-01**: The system dispatches only leads that are approved and eligible.
- [ ] **HOOK-02**: The system signs webhook requests with HMAC when `WEBHOOK_SECRET` is configured.
- [ ] **HOOK-03**: The system rate-limits webhook sends to reduce account and deliverability risk.
- [ ] **HOOK-04**: Dispatch results are written to an event log.

### Sale and Site Build Flow

- [ ] **SALE-01**: The system exposes a sale webhook endpoint for the sales bot.
- [ ] **SALE-02**: A sale event creates a site-build brief from the lead and offer data.
- [ ] **SALE-03**: The site-build brief is stored locally for manual review.
- [ ] **SALE-04**: The system can forward the brief to a site-builder webhook.
- [ ] **SALE-05**: Site briefs start in `pending_review` and require approval before final handoff.

### Operations

- [ ] **OPS-01**: The project can be run locally from npm scripts.
- [ ] **OPS-02**: Environment variables are documented in `.env.example`.
- [ ] **OPS-03**: Tests cover CSV parsing/writing and qualification scoring.

## v2 Requirements

### Integrations

- **INT-01**: Add CRM sync for HubSpot, Airtable, or Google Sheets.
- **INT-02**: Add WhatsApp Business API status callbacks.
- **INT-03**: Add payment/contract event ingestion before site generation.
- **INT-04**: Add browser dashboard for reviewing leads and site briefs.

### Intelligence

- **AI-01**: Add an LLM-based business profile summarizer.
- **AI-02**: Add generated personalized outreach copy for approved leads.
- **AI-03**: Add site draft critique before the user review gate.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mass unsolicited WhatsApp sending | Spam risk and platform/account risk; v1 sends only approved eligible leads to a webhook. |
| Circumventing provider rate limits or Terms of Service | Must use official APIs or user-owned datasets. |
| Publishing generated sites automatically | User requested review before approval. |
| Payment processing | Separate commercial workflow after the lead-to-sale loop is validated. |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| LEAD-01 | Phase 1 | Done |
| LEAD-02 | Phase 2 | Done |
| LEAD-03 | Phase 1 | Done |
| LEAD-04 | Phase 1 | Done |
| QUAL-01 | Phase 1 | Done |
| QUAL-02 | Phase 1 | Done |
| QUAL-03 | Phase 1 | Done |
| QUAL-04 | Phase 1 | Done |
| CSV-01 | Phase 1 | Done |
| CSV-02 | Phase 1 | Done |
| CSV-03 | Phase 2 | Done |
| HOOK-01 | Phase 2 | Done |
| HOOK-02 | Phase 2 | Done |
| HOOK-03 | Phase 2 | Done |
| HOOK-04 | Phase 2 | Done |
| SALE-01 | Phase 3 | Done |
| SALE-02 | Phase 3 | Done |
| SALE-03 | Phase 3 | Done |
| SALE-04 | Phase 3 | Done |
| SALE-05 | Phase 3 | Done |
| OPS-01 | Phase 1 | Done |
| OPS-02 | Phase 1 | Done |
| OPS-03 | Phase 1 | Done |
| INT-04 | Phase 4 | Done |
| INT-02 | Phase 4 | Done |
| INT-03 | Phase 4 | Done |
| AI-02  | Phase 4 | Done |
| AI-03  | Phase 4 | Done (template-based site builder; LLM optional) |

**Coverage:**
- v1 requirements: 23 total
- Mapped to phases: 23
- Unmapped: 0

---
*Requirements defined: 2026-05-21*
*Last updated: 2026-05-21 after project initialization*
