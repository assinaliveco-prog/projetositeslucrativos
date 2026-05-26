import { createHmac } from "node:crypto";
import { appendEvent } from "./storage.js";
import { generateOutreachCopy } from "./copy/outreachCopy.js";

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
      meta: {
        source: "local-site-sales-automation",
        sentAt: new Date().toISOString()
      }
    };

    if (options.dryRun) {
      results.push({ id: lead.id, status: "dry_run", payload });
      await appendEvent({ type: "outreach_dry_run", leadId: lead.id });
      continue;
    }

    if (!options.webhookUrl) {
      throw new Error("OUTREACH_WEBHOOK_URL or --webhook is required when not using --dry-run");
    }

    const response = await postWebhook(options.webhookUrl, payload, options.webhookSecret);
    results.push({ id: lead.id, status: "sent", responseStatus: response.status });
    await appendEvent({ type: "outreach_sent", leadId: lead.id, responseStatus: response.status });
    await delay(Number(options.dispatchDelayMs ?? 1200));
  }

  return results;
}

export function outreachDecision(lead, options) {
  if (String(lead.approvedForOutreach).toLowerCase() !== "true") {
    return { ok: false, reason: "not approved for outreach" };
  }
  if (Number(lead.opportunityScore ?? 0) < Number(options.minOpportunityScore ?? 60)) {
    return { ok: false, reason: "below opportunity threshold" };
  }
  const hasConsent = String(lead.outreachConsent).toLowerCase() === "true";
  if (!hasConsent && !options.allowManualOutreach) {
    return { ok: false, reason: "missing consent/manual outreach override" };
  }
  return { ok: true };
}

export async function postWebhook(url, payload, secret = "") {
  const body = JSON.stringify(payload);
  const headers = {
    "Content-Type": "application/json"
  };
  if (secret) {
    headers["x-webhook-secret"] = secret;
    headers["x-automation-signature"] = signPayload(body, secret);
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Webhook failed: ${response.status} ${text}`);
  }

  return response;
}

export function signPayload(body, secret) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeStrategy(value) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "direct" || v === "call" || v === "adaptive") return v;
  return "adaptive";
}

function strategyHint(strategy) {
  if (strategy === "direct") return "Go straight for the close. Skip discovery call unless lead asks for it.";
  if (strategy === "call") return "Always schedule a call before closing.";
  return "Try direct close first. Only schedule a call if the lead shows hesitation, distrust, price objection, or asks to speak with a human.";
}
