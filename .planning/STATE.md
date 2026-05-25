# State: Local Site Sales Automation

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-05-21)

**Core value:** Find local businesses that likely need a better website and move only approved leads through the sales and site-generation pipeline.

## Current Phase

Phase 4 - Review Dashboard, Integrations, AI (substantially complete; CRM sync still v2)

## Completed

- Project initialized with GSD planning artifacts.
- Phase 1 foundation implemented: seed CSV intake, normalization, scoring, CSV export, and tests.
- Phase 2 webhook dispatch implemented: approval gates, consent/manual override gate, dry-run mode, event logging, HMAC signing.
- Phase 3 sale flow implemented: sale webhook, pending site brief generation, optional site-builder webhook forwarding, manual approval endpoint.
- Phase 4 review dashboard implemented: local UI, lead approval/rejection, dry-run dispatch, site brief listing and approval.

## Active Notes

- User requested no additional questions; defaults are set for a full multi-phase build.
- Outreach dispatch is intentionally gated by approval/consent fields.
- Use official APIs or user-supplied datasets for lead sources.

## Quick Tasks Completed

| Date | Mode | Task | Status |
|------|------|------|--------|
| 2026-05-21 | gsd-new-project | Initialize and build local site sales automation | Complete |
| 2026-05-21 | gsd-autonomous | Add review dashboard and complete local approval loop | Complete |
| 2026-05-25 | gsd-quick | Apify provider + adaptive sales strategy + auto-delivery on approval | Complete |
| 2026-05-25 | gsd-quick | AI outreach copy + WA status callbacks + payment gate + reference site builder + dashboard surfaces | Complete |
