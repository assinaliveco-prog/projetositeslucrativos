#!/usr/bin/env node
import { approveLeadsPipeline, collectPipeline, dispatchPipeline } from "./pipeline.js";
import { buildSiteFromBrief } from "./builder/siteBuilder.js";
import { readSiteBrief, saveSiteBrief } from "./storage.js";

const [command, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);

try {
  if (command === "build") {
    if (!args.brief) throw new Error("--brief <briefId> required");
    const brief = await readSiteBrief(args.brief);
    if (!brief.sale?.paymentConfirmed && !args.force) {
      throw new Error("Brief is not paid. Use --force to build anyway.");
    }
    const result = await buildSiteFromBrief(brief);
    brief.siteUrl = result.previewUrl;
    brief.previewUrl = result.previewUrl;
    brief.builtAt = new Date().toISOString();
    if (brief.status === "pending_review" || brief.status === "awaiting_payment") {
      brief.status = "built_pending_approval";
    }
    await saveSiteBrief(brief);
    console.log(JSON.stringify({ ok: true, ...result, status: brief.status }, null, 2));
  } else if (command === "collect") {
    const result = await collectPipeline(args);
    console.log(JSON.stringify({
      ok: true,
      output: result.out,
      count: result.leads.length,
      top: result.leads.slice(0, 5).map((lead) => ({
        id: lead.id,
        businessName: lead.businessName,
        opportunityScore: lead.opportunityScore,
        reasons: lead.reasons
      }))
    }, null, 2));
  } else if (command === "dispatch") {
    const results = await dispatchPipeline(args);
    console.log(JSON.stringify({ ok: true, results }, null, 2));
  } else if (command === "approve") {
    const result = await approveLeadsPipeline(args);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  } else {
    console.log("Usage:");
    console.log("  node src/cli.js collect --input data/input/local-businesses.csv --out data/output/leads.csv");
    console.log("  node src/cli.js collect --provider google --query \"dentistas em Sao Paulo\" --out data/output/leads.csv");
    console.log("  node src/cli.js collect --provider apify --apifyActorId compass~google-maps-scraper --apifyInput '{\"searchStringsArray\":[\"restaurantes em Curitiba\"],\"maxCrawledPlacesPerSearch\":50}'");
    console.log("  node src/cli.js collect --provider apify --apifyDatasetId <dataset-id>");
    console.log("  node src/cli.js approve --leads data/output/leads.csv --ids lead_123 --consent true");
    console.log("  node src/cli.js dispatch --leads data/output/leads.csv --webhook https://example.com/bot --dry-run");
    console.log("  node src/cli.js build --brief brief_xxx [--force]");
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.stack || error.message);
  process.exitCode = 1;
}

function parseArgs(tokens) {
  const parsed = {};
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    const next = tokens[i + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      i += 1;
    }
  }
  return parsed;
}
