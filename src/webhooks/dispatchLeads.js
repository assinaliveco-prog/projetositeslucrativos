import { appendEvent } from "../storage.js";
import { generateOutreachCopy } from "../copy/outreachCopy.js";
import { postWebhookWithRetry } from "./postWebhookWithRetry.js";
import { outreachDecision } from "./outreachDecision.js";
import { normalizeStrategy, strategyHint } from "./normalizeStrategy.js";

export async function dispatchLeads(leads, options) {
  const results = [];
  for (const lead of leads) {
    const decision = outreachDecision(lead, options);
    if (!decision.ok) {
      results.push({ id: lead.id, status: "skipped", reason: decision.reason });
      await appendEvent({ type: "outreach_skipped", leadId: lead.id, reason: decision.reason });
      continue;
    }

    const strategy = normalizeStrategy(lead.salesStrategy);
    const copy = options.skipCopy ? null : await generateOutreachCopy(lead, options);
    const payload = {
      event: "lead.approved",
      lead,
      strategy: {
        mode: strategy,
        preferDirect: strategy === "direct" || strategy === "adaptive",
        escalateToCallOn: strategy === "call" ? ["always"] : ["hesitation", "distrust", "price_objection", "requests_human"],
        hint: strategyHint(strategy)
      },
      copy,
      meta: { source: "local-site-sales-automation", sentAt: new Date().toISOString() }
    };

    if (options.dryRun) {
      results.push({ id: lead.id, status: "dry_run", payload });
      await appendEvent({ type: "outreach_dry_run", leadId: lead.id });
      continue;
    }

    if (!options.webhookUrl) {
      throw new Error("OUTREACH_WEBHOOK_URL or --webhook is required when not using --dry-run");
    }

    try {
      const response = await postWebhookWithRetry(options.webhookUrl, payload, options.webhookSecret, {
        idempotencyKey: `lead.approved:${lead.id}`
      });
      results.push({ id: lead.id, status: "sent", responseStatus: response.status });
      await appendEvent({ type: "outreach_sent", leadId: lead.id, responseStatus: response.status });
    } catch (error) {
      results.push({ id: lead.id, status: "failed", error: error.message });
      await appendEvent({ type: "outreach_failed", leadId: lead.id, error: error.message?.slice(0, 200) });
    }
    await delay(Number(options.dispatchDelayMs ?? 1200));
  }
  return results;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
