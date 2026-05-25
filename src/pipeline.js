import { getConfig } from "./config.js";
import { runLeadIntakeAgent } from "./agents/leadIntakeAgent.js";
import { saveLeadsCsv, loadLeadsCsv } from "./storage.js";
import { dispatchLeads } from "./webhooks.js";
import { parseBoolean } from "./config.js";

export async function collectPipeline(options = {}) {
  const leads = await runLeadIntakeAgent(options);
  const out = options.out ?? "data/output/leads.csv";
  await saveLeadsCsv(out, leads);
  return { out, leads };
}

export async function dispatchPipeline(options = {}) {
  const config = getConfig(options);
  const leads = await loadLeadsCsv(options.leads ?? "data/output/leads.csv");
  return dispatchLeads(leads, {
    webhookUrl: options.webhook ?? config.outreachWebhookUrl,
    webhookSecret: config.webhookSecret,
    minOpportunityScore: config.minOpportunityScore,
    allowManualOutreach: config.allowManualOutreach,
    dispatchDelayMs: config.dispatchDelayMs,
    dryRun: Boolean(options.dryRun)
  });
}

export async function approveLeadsPipeline(options = {}) {
  const filePath = options.leads ?? "data/output/leads.csv";
  const ids = String(options.ids ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    throw new Error("--ids is required. Use comma-separated lead ids.");
  }

  const leads = await loadLeadsCsv(filePath);
  const idSet = new Set(ids);
  const updated = leads.map((lead) => {
    if (!idSet.has(lead.id)) return lead;
    return {
      ...lead,
      approvedForOutreach: true,
      outreachConsent: options.consent === undefined ? lead.outreachConsent : parseBoolean(options.consent)
    };
  });

  await saveLeadsCsv(options.out ?? filePath, updated);
  return {
    updated: updated.filter((lead) => idSet.has(lead.id)).map((lead) => ({
      id: lead.id,
      businessName: lead.businessName,
      approvedForOutreach: lead.approvedForOutreach,
      outreachConsent: lead.outreachConsent
    }))
  };
}
