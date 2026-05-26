import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { getConfig } from "./config.js";
import { readFile as fsRead } from "node:fs/promises";
import { collectPipeline, dispatchPipeline } from "./pipeline.js";
import { createSiteBrief } from "./siteBrief.js";
import { appendEvent, listSiteBriefs, loadLeadsCsv, readSiteBrief, saveSiteBrief, updateLead } from "./storage.js";
import { postWebhook } from "./webhooks.js";
import { WA_STATUS_EVENTS } from "./types.js";
import { buildSiteFromBrief } from "./builder/siteBuilder.js";
import { loadCampaign, saveCampaign, DEFAULT_CAMPAIGN } from "./campaign/campaign.js";
import { generateOutreachCopy } from "./copy/outreachCopy.js";

const config = getConfig();

export function startServer(options = {}) {
  const runtime = { ...config, ...options };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

      if (req.method === "GET" && req.url === "/health") {
        return sendJson(res, 200, { ok: true, service: "local-site-sales-automation" });
      }

      if (req.method === "GET" && url.pathname === "/") {
        return sendStatic(res, "public/index.html");
      }

      if (req.method === "GET" && url.pathname.startsWith("/assets/")) {
        return sendStatic(res, join("public", url.pathname));
      }

      if (req.method === "GET" && url.pathname.startsWith("/sites/")) {
        const rel = url.pathname.replace(/^\/sites\//, "");
        return sendStatic(res, join("data/output/sites", rel));
      }

      if (req.method === "GET" && url.pathname === "/api/leads") {
        const leads = await loadLeadsCsv("data/output/leads.csv");
        return sendJson(res, 200, { ok: true, leads });
      }

      if (req.method === "POST" && url.pathname === "/api/collect") {
        const result = await collectPipeline({ out: "data/output/leads.csv" });
        return sendJson(res, 200, { ok: true, count: result.leads.length, leads: result.leads });
      }

      if (req.method === "POST" && url.pathname === "/api/dispatch/dry-run") {
        const results = await dispatchPipeline({ leads: "data/output/leads.csv", dryRun: true });
        return sendJson(res, 200, { ok: true, results });
      }

      const leadActionMatch = url.pathname.match(/^\/api\/leads\/([^/]+)\/(approve|reject)$/);
      if (req.method === "POST" && leadActionMatch) {
        const body = await readJson(req);
        const action = leadActionMatch[2];
        const patch = action === "approve"
          ? { approvedForOutreach: true, outreachConsent: Boolean(body.consent), status: "approved_for_outreach" }
          : { approvedForOutreach: false, outreachConsent: false, status: "rejected" };
        const lead = await updateLead("data/output/leads.csv", leadActionMatch[1], patch);
        await appendEvent({ type: `lead_${action}`, leadId: lead.id });
        return sendJson(res, 200, { ok: true, lead });
      }

      if (req.method === "GET" && url.pathname === "/api/site-briefs") {
        const briefs = await listSiteBriefs();
        return sendJson(res, 200, { ok: true, briefs });
      }

      if (req.method === "GET" && url.pathname === "/api/stats") {
        const stats = await computeStats();
        return sendJson(res, 200, { ok: true, ...stats });
      }

      if (req.method === "GET" && url.pathname === "/api/events") {
        const limit = Number(url.searchParams.get("limit") || 50);
        const events = await readRecentEvents(limit);
        return sendJson(res, 200, { ok: true, events });
      }

      if (req.method === "GET" && url.pathname === "/api/campaign") {
        const campaign = await loadCampaign();
        return sendJson(res, 200, { ok: true, campaign, defaults: DEFAULT_CAMPAIGN });
      }

      if (req.method === "POST" && url.pathname === "/api/campaign") {
        const patch = await readJson(req);
        const saved = await saveCampaign(patch);
        await appendEvent({ type: "campaign_updated", name: saved.name });
        return sendJson(res, 200, { ok: true, campaign: saved });
      }

      if (req.method === "POST" && url.pathname === "/api/campaign/preview") {
        const body = await readJson(req);
        const sampleLead = body.lead || {
          businessName: "Padaria Boa Vista",
          category: "padaria",
          city: "Curitiba",
          phone: "+5541999990000",
          websiteStatus: "missing",
          reputationTier: "fair",
          rating: "4.2",
          reviewCount: "18",
          reasons: "no website listed; low review volume"
        };
        const campaign = body.campaign ? { ...DEFAULT_CAMPAIGN, ...body.campaign } : await loadCampaign();
        const copy = await generateOutreachCopy(sampleLead, {
          campaign,
          anthropicApiKey: runtime.anthropicApiKey,
          openaiApiKey: runtime.openaiApiKey,
          copyProvider: body.forceTemplate ? "template" : undefined
        });
        return sendJson(res, 200, { ok: true, copy, lead: sampleLead, campaign });
      }

      if (req.method === "POST" && req.url === "/webhooks/sale") {
        assertAuthorized(req, runtime.webhookSecret);
        const saleEvent = await readJson(req);
        const brief = createSiteBrief(saleEvent, saleEvent.lead || {});
        if (!brief.sale.paymentConfirmed) {
          brief.status = "awaiting_payment";
        }
        const filePath = await saveSiteBrief(brief);
        await appendEvent({ type: "sale_received", leadId: brief.leadId, briefId: brief.id, paymentConfirmed: brief.sale.paymentConfirmed });

        let forwarded = false;
        let built = null;
        if (brief.sale.paymentConfirmed) {
          if (runtime.siteBuilderWebhookUrl) {
            await postWebhook(runtime.siteBuilderWebhookUrl, {
              event: "site_brief.created",
              brief
            }, runtime.webhookSecret);
            forwarded = true;
            await appendEvent({ type: "site_builder_forwarded", briefId: brief.id });
          } else if (runtime.autoBuildSite) {
            built = await autoBuild(brief, runtime);
          }
        }
        const savedPath = built ? await saveSiteBrief(brief) : filePath;
        return sendJson(res, 201, { ok: true, briefId: brief.id, filePath: savedPath, status: brief.status, forwarded, built });
      }

      if (req.method === "POST" && req.url === "/webhooks/payment") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        if (!event.briefId) {
          return sendJson(res, 400, { ok: false, error: "briefId required" });
        }
        const brief = await readSiteBrief(event.briefId);
        brief.sale = brief.sale || {};
        brief.sale.paymentConfirmed = true;
        brief.sale.paymentMethod = event.paymentMethod || brief.sale.paymentMethod || "";
        brief.sale.paymentReference = event.paymentReference || brief.sale.paymentReference || "";
        brief.sale.paidAt = new Date().toISOString();
        if (brief.status === "awaiting_payment") brief.status = "pending_review";
        let forwarded = false;
        let built = null;
        if (runtime.siteBuilderWebhookUrl) {
          await postWebhook(runtime.siteBuilderWebhookUrl, {
            event: "site_brief.created",
            brief
          }, runtime.webhookSecret);
          forwarded = true;
          await appendEvent({ type: "site_builder_forwarded", briefId: brief.id, trigger: "payment" });
        } else if (runtime.autoBuildSite) {
          built = await autoBuild(brief, runtime);
        }
        const filePath = await saveSiteBrief(brief);
        await appendEvent({ type: "payment_confirmed", briefId: brief.id, paymentMethod: brief.sale.paymentMethod });
        return sendJson(res, 200, { ok: true, briefId: brief.id, filePath, status: brief.status, forwarded, built });
      }

      if (req.method === "POST" && url.pathname.match(/^\/api\/site-briefs\/([^/]+)\/build$/)) {
        const briefId = url.pathname.match(/^\/api\/site-briefs\/([^/]+)\/build$/)[1];
        const brief = await readSiteBrief(briefId);
        if (!brief.sale?.paymentConfirmed) {
          return sendJson(res, 409, { ok: false, error: "payment_not_confirmed" });
        }
        const built = await autoBuild(brief, runtime);
        const filePath = await saveSiteBrief(brief);
        return sendJson(res, 200, { ok: true, briefId, filePath, built, status: brief.status });
      }

      const approveMatch = url.pathname.match(/^\/(?:api\/)?site-briefs\/([^/]+)\/approve$/);
      if (req.method === "POST" && approveMatch) {
        if (!url.pathname.startsWith("/api/")) {
          assertAuthorized(req, runtime.webhookSecret);
        }
        const body = await readJson(req);
        const brief = await readSiteBrief(approveMatch[1]);
        brief.status = "approved";
        brief.approvedAt = new Date().toISOString();
        brief.approvedBy = body.reviewer || "manual";
        const delivery = await maybeDeliver(brief, runtime);
        const filePath = await saveSiteBrief(brief);
        await appendEvent({ type: "site_brief_approved", briefId: brief.id, reviewer: brief.approvedBy });
        return sendJson(res, 200, { ok: true, briefId: brief.id, filePath, status: brief.status, delivery });
      }

      if (req.method === "POST" && req.url === "/webhooks/wa-status") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        const result = await applyWaStatus(event);
        return sendJson(res, result.ok ? 200 : 400, result);
      }

      if (req.method === "POST" && req.url === "/webhooks/site-built") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        if (!event.briefId) {
          return sendJson(res, 400, { ok: false, error: "briefId required" });
        }
        const brief = await readSiteBrief(event.briefId);
        brief.siteUrl = event.siteUrl || brief.siteUrl || "";
        brief.previewUrl = event.previewUrl || brief.previewUrl || "";
        brief.builtAt = new Date().toISOString();
        if (brief.status !== "approved") {
          brief.status = "built_pending_approval";
        }
        const delivery = await maybeDeliver(brief, runtime);
        const filePath = await saveSiteBrief(brief);
        await appendEvent({ type: "site_built", briefId: brief.id, siteUrl: brief.siteUrl });
        return sendJson(res, 200, { ok: true, briefId: brief.id, filePath, status: brief.status, delivery });
      }

      return sendJson(res, 404, { ok: false, error: "not_found" });
    } catch (error) {
      return sendJson(res, error.statusCode || 500, { ok: false, error: error.message });
    }
  });

  server.listen(runtime.port, () => {
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : runtime.port;
    console.log(`Automation server listening on http://localhost:${port}`);
  });
  return server;
}

if (process.argv[1] && process.argv[1].endsWith("server.js")) {
  startServer();
}

async function computeStats() {
  const leads = await loadLeadsCsv("data/output/leads.csv").catch(() => []);
  const briefs = await listSiteBriefs().catch(() => []);
  const boolish = (v) => String(v).toLowerCase() === "true" || v === true;

  const total = leads.length;
  const candidates = leads.filter((l) => l.status === "candidate" || l.status === "outreach_sent" || l.status === "outreach_delivered" || l.status === "outreach_read" || l.status === "in_conversation").length;
  const approved = leads.filter((l) => boolish(l.approvedForOutreach)).length;
  const replied = leads.filter((l) => ["in_conversation", "call_scheduled", "sold"].includes(l.status)).length;
  const sold = leads.filter((l) => l.status === "sold").length;
  const lost = leads.filter((l) => l.status === "lost" || l.status === "opted_out").length;

  const scores = leads.map((l) => Number(l.opportunityScore || 0)).filter((n) => !Number.isNaN(n));
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const briefStatus = briefs.reduce((acc, b) => {
    const k = b.status || "unknown";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const totalSales = briefs.reduce((sum, b) => sum + Number(b.sale?.soldPrice || 0), 0);
  const paidSales = briefs.filter((b) => b.sale?.paymentConfirmed).reduce((sum, b) => sum + Number(b.sale?.soldPrice || 0), 0);
  const delivered = briefs.filter((b) => b.deliveredAt).length;

  const sourceCounts = leads.reduce((acc, l) => {
    const k = l.source || "unknown";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const strategyCounts = leads.reduce((acc, l) => {
    const k = (l.salesStrategy || "adaptive").toLowerCase();
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});

  return {
    funnel: { total, candidates, approved, replied, sold, lost },
    avgScore,
    briefs: { total: briefs.length, byStatus: briefStatus, delivered },
    revenue: { total: totalSales, paid: paidSales },
    sources: sourceCounts,
    strategies: strategyCounts
  };
}

async function readRecentEvents(limit = 50) {
  try {
    const raw = await fsRead("data/output/events.jsonl", "utf8");
    const lines = raw.trim().split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).reverse().map((line) => {
      try { return JSON.parse(line); } catch { return { type: "parse_error", line }; }
    });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function autoBuild(brief, runtime) {
  const result = await buildSiteFromBrief(brief, {
    publicBaseUrl: runtime.publicBaseUrl,
    anthropicApiKey: runtime.anthropicApiKey,
    openaiApiKey: runtime.openaiApiKey
  });
  brief.siteUrl = result.previewUrl;
  brief.previewUrl = result.previewUrl;
  brief.builtAt = new Date().toISOString();
  if (brief.status === "pending_review" || brief.status === "awaiting_payment") {
    brief.status = "built_pending_approval";
  }
  await appendEvent({ type: "site_built_local", briefId: brief.id, source: result.contentSource, previewUrl: result.previewUrl });
  return result;
}

async function applyWaStatus(event) {
  if (!event || !event.leadId || !event.status) {
    return { ok: false, error: "leadId and status required" };
  }
  const status = String(event.status).toLowerCase();
  if (!WA_STATUS_EVENTS.includes(status)) {
    return { ok: false, error: `unknown status: ${status}. allowed: ${WA_STATUS_EVENTS.join(",")}` };
  }
  try {
    const lead = await updateLead("data/output/leads.csv", event.leadId, {
      status: mapStatusToLeadStatus(status),
      lastEngagement: status,
      lastEngagementAt: new Date().toISOString()
    });
    await appendEvent({
      type: "wa_status",
      leadId: event.leadId,
      status,
      meta: event.meta || null
    });
    return { ok: true, leadId: lead.id, status: lead.status, lastEngagement: lead.lastEngagement };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function mapStatusToLeadStatus(waStatus) {
  switch (waStatus) {
    case "sent": return "outreach_sent";
    case "delivered": return "outreach_delivered";
    case "read": return "outreach_read";
    case "replied": return "in_conversation";
    case "call_scheduled": return "call_scheduled";
    case "sold": return "sold";
    case "lost": return "lost";
    case "opted_out": return "opted_out";
    case "failed": return "outreach_failed";
    default: return waStatus;
  }
}

async function maybeDeliver(brief, runtime) {
  if (brief.deliveredAt) {
    return { skipped: true, reason: "already_delivered" };
  }
  if (brief.status !== "approved") {
    return { skipped: true, reason: "not_approved" };
  }
  if (!brief.sale?.paymentConfirmed) {
    return { skipped: true, reason: "payment_not_confirmed" };
  }
  if (!brief.siteUrl) {
    return { skipped: true, reason: "site_not_built" };
  }
  if (!runtime.autoDeliverSite) {
    return { skipped: true, reason: "auto_deliver_disabled" };
  }
  if (!runtime.clientDeliveryWebhookUrl) {
    return { skipped: true, reason: "no_client_delivery_webhook" };
  }
  const payload = {
    event: "site.deliver",
    briefId: brief.id,
    leadId: brief.leadId,
    business: brief.business,
    siteUrl: brief.siteUrl,
    previewUrl: brief.previewUrl || "",
    sale: brief.sale
  };
  const response = await postWebhook(runtime.clientDeliveryWebhookUrl, payload, runtime.webhookSecret);
  brief.deliveredAt = new Date().toISOString();
  brief.status = "delivered";
  await appendEvent({ type: "site_delivered", briefId: brief.id, responseStatus: response.status });
  return { delivered: true, responseStatus: response.status };
}

function assertAuthorized(req, secret) {
  if (!secret) return;
  const provided = req.headers["x-webhook-secret"] || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (provided !== secret) {
    const error = new Error("unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8") || "{}";
  return JSON.parse(raw);
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload, null, 2));
}

async function sendStatic(res, filePath) {
  const safePath = filePath.replace(/^[/\\]+/, "");
  if (safePath.includes("..")) {
    return sendJson(res, 400, { ok: false, error: "invalid_path" });
  }
  const raw = await readFile(safePath);
  res.writeHead(200, { "Content-Type": contentType(safePath) });
  res.end(raw);
}

function contentType(filePath) {
  const extension = extname(filePath);
  if (extension === ".html") return "text/html; charset=utf-8";
  if (extension === ".css") return "text/css; charset=utf-8";
  if (extension === ".js") return "text/javascript; charset=utf-8";
  return "application/octet-stream";
}
