# Local Site Sales Automation

## What This Is

An automation that discovers local businesses, enriches them with website and reputation signals, qualifies them as site-sales opportunities, and exports approved contacts to CSV and webhooks. The system is built for a human-approved sales workflow: lead discovery and scoring are automated, while outreach and generated site delivery require explicit approval or consent fields before external bots receive the lead.

## Core Value

Find local businesses that likely need a better website and move only approved leads through the sales and site-generation pipeline.

## Requirements

### Validated

(None yet - ship to validate)

### Active

- [ ] Collect local business records from seed CSV and optional compliant provider APIs.
- [ ] Analyze website presence, reputation, contactability, and opportunity fit.
- [ ] Save scored leads into a CSV list for review and downstream processing.
- [ ] Dispatch approved leads to an outreach webhook with signing metadata.
- [ ] Receive sale webhooks from the sales bot and generate a site-build brief.
- [ ] Send sale/site-build payloads to a site automation webhook only after a sale event.
- [ ] Store site briefs for manual review before final approval.

### Out of Scope

- Automated unsolicited WhatsApp blasts - mass unsolicited messaging is spam risk and can get accounts/domains blocked.
- Scraping private, authenticated, or ToS-protected pages - providers must be public, user-supplied, or official APIs.
- Fully automatic website publishing without owner approval - generated sites must pass review first.
- Payment processing and contract signing - later phase after the lead-to-sale loop works.

## Context

The project starts as a greenfield Node automation in an empty repository. The intended business workflow is: collect local company candidates, score who lacks a site or has weak online presence, export a lead list, send approved leads to a WhatsApp/sales bot webhook, receive a sale webhook, then hand the sold account to a site-building bot that creates a draft for manual approval.

The implementation uses a provider model so lead sources can be swapped. v1 includes a seed CSV provider and an optional Google Places Text Search provider using the official Places API endpoint (`https://places.googleapis.com/v1/places:searchText`) with a field mask.

## Constraints

- **Compliance**: Outreach dispatch requires `approvedForOutreach=true` and either consent or explicit manual override - prevents accidental spam runs.
- **Tech stack**: Node.js ESM with no runtime framework dependency - simple to run, inspect, and deploy.
- **Data format**: CSV for lead review - easy to open in spreadsheets and pass into existing operations.
- **Integrations**: External bots communicate through webhooks - keeps this project independent from the WhatsApp and site-building bot internals.
- **Review gate**: Site generation creates a brief and approval state before final approval - avoids publishing unreviewed output.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Provider-based lead collection | Allows seed CSV now and official/local APIs later without changing the pipeline | Pending |
| CSV as the first lead store | Matches the requested workflow and keeps review simple | Pending |
| Signed webhooks | Gives downstream bots a way to verify events came from this automation | Pending |
| Approval flags before outreach | Keeps the automation useful without building a spam cannon | Pending |

---
*Last updated: 2026-05-21 after project initialization*
