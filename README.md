# Local Site Sales Automation

Automation for finding local businesses that may need better websites, scoring them, exporting reviewable CSV leads, and moving approved leads through webhook-based sales/site-generation bots.

## What It Does

1. Collects business candidates from `data/input/local-businesses.csv`.
2. Optionally enriches with Google Places Text Search when `GOOGLE_PLACES_API_KEY` is set.
3. Scores each business for website opportunity and reputation/contact fit.
4. Writes `data/output/leads.csv` for review.
5. Dispatches only approved and eligible leads to `OUTREACH_WEBHOOK_URL`.
6. Receives sale events at `POST /webhooks/sale`.
7. Creates a pending site-build brief and optionally forwards it to `SITE_BUILDER_WEBHOOK_URL`.

The Google provider uses the official Places API Text Search endpoint documented by Google: https://developers.google.com/maps/documentation/places/web-service/text-search

## Commands

```bash
npm run collect
npm run dispatch:dry
npm run dashboard
npm run server
npm test
```

## Dashboard

Run:

```bash
npm run dashboard
```

Open `http://localhost:8787`.

The dashboard lets you review scored leads, approve or reject outreach, run dry-run dispatches, review site briefs created from sales, and approve briefs before final handoff.

Direct CLI:

```bash
node src/cli.js collect --input data/input/local-businesses.csv --out data/output/leads.csv
node src/cli.js collect --provider google --query "restaurantes em Curitiba" --out data/output/leads.csv
node src/cli.js approve --leads data/output/leads.csv --ids lead_123 --consent true
node src/cli.js dispatch --leads data/output/leads.csv --webhook https://example.com/bot --dry-run
node src/cli.js dispatch --leads data/output/leads.csv --webhook https://example.com/bot
```

## Outreach Gate

Dispatch is intentionally gated:

- `approvedForOutreach` must be `true`.
- `outreachConsent` must be `true`, unless `ALLOW_MANUAL_OUTREACH=true`.
- `opportunityScore` must be at least `MIN_OPPORTUNITY_SCORE`.

This keeps the pipeline useful for sales without turning it into an accidental spam sender.

## Sale Webhook

Start the server:

```bash
npm run server
```

Send a sale event:

```bash
curl -X POST http://localhost:8787/webhooks/sale \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d "{\"leadId\":\"lead_123\",\"package\":\"basic\",\"soldPrice\":1200,\"notes\":\"Cliente quer site simples\"}"
```

The server writes a pending brief to `data/output/site-briefs/`.

Approve a brief:

```bash
curl -X POST http://localhost:8787/site-briefs/<briefId>/approve \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d "{\"reviewer\":\"LO\"}"
```

## Apify Provider

Collect leads from any Apify actor (e.g. `compass~google-maps-scraper`):

```bash
APIFY_TOKEN=apify_xxx \
node src/cli.js collect --provider apify \
  --apifyActorId compass~google-maps-scraper \
  --apifyInput '{"searchStringsArray":["restaurantes em Curitiba"],"maxCrawledPlacesPerSearch":50}' \
  --out data/output/leads.csv
```

Or fetch an existing dataset:

```bash
APIFY_TOKEN=apify_xxx \
node src/cli.js collect --provider apify --apifyDatasetId <dataset-id>
```

## Sales Strategy

Each lead carries a `salesStrategy` column. The outreach webhook payload includes a `strategy` block that tells your WhatsApp sales bot how to behave:

- `direct` — bot pushes straight to close, no call
- `call` — bot always schedules a discovery call before closing
- `adaptive` (default) — bot tries direct close first and only escalates to a call if the lead shows hesitation, distrust, price objection, or asks to speak with a human

Set the project-wide default via `DEFAULT_SALES_STRATEGY`. Override per lead by editing the CSV column.

## Site Build and Auto-Delivery

End-to-end automated flow (only the human approval gate is manual):

1. Sale bot posts sale → `POST /webhooks/sale` → brief created (`pending_review`) → optional forward to `SITE_BUILDER_WEBHOOK_URL`.
2. Your site builder generates the site, then posts back:

   ```bash
   curl -X POST http://localhost:8787/webhooks/site-built \
     -H "Content-Type: application/json" \
     -H "x-webhook-secret: $WEBHOOK_SECRET" \
     -d "{\"briefId\":\"brief_xxx\",\"siteUrl\":\"https://built.example.com\",\"previewUrl\":\"https://preview.example.com\"}"
   ```

3. You review and approve the brief in the dashboard (or `POST /api/site-briefs/<id>/approve`).
4. When the brief has both `status=approved` AND `siteUrl`, the server automatically POSTs the delivery payload to `CLIENT_DELIVERY_WEBHOOK_URL` (your client-facing WhatsApp bot) and marks the brief `delivered`.

Disable auto-delivery with `AUTO_DELIVER_SITE=false`.
