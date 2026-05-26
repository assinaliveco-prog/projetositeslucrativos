import { createServer } from "node:http";
import { join } from "node:path";
import { getConfig } from "./config.js";
import { collectPipeline, dispatchPipeline } from "./pipeline.js";
import { appendEvent, listSiteBriefs, loadLeadsCsv, readSiteBrief, saveSiteBrief, updateLead } from "./storage.js";
import { computeStats } from "./observability/computeStats.js";
import { readRecentEvents } from "./observability/readRecentEvents.js";
import { loadCampaign, saveCampaign, DEFAULT_CAMPAIGN } from "./campaign/campaign.js";
import { generateOutreachCopy } from "./copy/outreachCopy.js";
import { applyWaStatus } from "./webhooks/applyWaStatus.js";
import { handleInterest } from "./interest/handleInterest.js";
import { handleSale } from "./sale/handleSale.js";
import { applyPayment } from "./payment/applyPayment.js";
import { autoBuild } from "./builder/autoBuild.js";
import { maybeDeliver } from "./delivery/maybeDeliver.js";
import { sendDemo } from "./delivery/sendDemo.js";
import { assertAuthorized, assertDashboardAuth, readJson, sendJson, sendStatic } from "./server/helpers.js";

const config = getConfig();

export function startServer(options = {}) {
  const runtime = { ...config, ...options };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

      // Public endpoints (no auth).
      if (req.method === "GET" && url.pathname === "/health") {
        return sendJson(res, 200, { ok: true, service: "lead-studio" });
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

      // Inbound webhooks (HMAC secret).
      if (req.method === "POST" && url.pathname === "/webhooks/interest") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        const result = await handleInterest(event, runtime);
        return sendJson(res, result.status, result.body);
      }
      if (req.method === "POST" && url.pathname === "/webhooks/sale") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        const result = await handleSale(event, runtime);
        return sendJson(res, result.status, result.body);
      }
      if (req.method === "POST" && url.pathname === "/webhooks/payment") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        const result = await applyPayment(event);
        return sendJson(res, result.status, result.body);
      }
      if (req.method === "POST" && url.pathname === "/webhooks/wa-status") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        const result = await applyWaStatus(event);
        return sendJson(res, result.ok ? 200 : 400, result);
      }
      if (req.method === "POST" && url.pathname === "/webhooks/site-built") {
        assertAuthorized(req, runtime.webhookSecret);
        const event = await readJson(req);
        if (!event.briefId) return sendJson(res, 400, { ok: false, error: "briefId required" });
        const brief = await readSiteBrief(event.briefId);
        brief.siteUrl = event.siteUrl || brief.siteUrl || "";
        brief.previewUrl = event.previewUrl || brief.previewUrl || "";
        brief.builtAt = new Date().toISOString();
        if (!["approved", "delivered"].includes(brief.status)) {
          brief.status = "demo_built";
        }
        const delivery = await maybeDeliver(brief, runtime);
        const filePath = await saveSiteBrief(brief);
        await appendEvent({ type: "site_built", briefId: brief.id, siteUrl: brief.siteUrl });
        return sendJson(res, 200, { ok: true, briefId: brief.id, filePath, status: brief.status, delivery });
      }

      // Dashboard APIs (cookie/header token).
      assertDashboardAuth(req, runtime.dashboardToken);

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
          businessName: "Padaria Boa Vista", category: "padaria", city: "Curitiba",
          phone: "+5541999990000", websiteStatus: "missing", reputationTier: "fair",
          rating: "4.2", reviewCount: "18", reasons: "no website listed; low review volume"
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
      const buildMatch = url.pathname.match(/^\/api\/site-briefs\/([^/]+)\/build$/);
      if (req.method === "POST" && buildMatch) {
        const brief = await readSiteBrief(buildMatch[1]);
        const built = await autoBuild(brief, runtime);
        await saveSiteBrief(brief);
        return sendJson(res, 200, { ok: true, briefId: brief.id, built, status: brief.status });
      }
      const sendDemoMatch = url.pathname.match(/^\/api\/site-briefs\/([^/]+)\/send-demo$/);
      if (req.method === "POST" && sendDemoMatch) {
        const result = await sendDemo(sendDemoMatch[1], runtime);
        return sendJson(res, result.ok ? 200 : 400, result);
      }
      const approveMatch = url.pathname.match(/^\/(?:api\/)?site-briefs\/([^/]+)\/approve$/);
      if (req.method === "POST" && approveMatch) {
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

      return sendJson(res, 404, { ok: false, error: "not_found" });
    } catch (error) {
      return sendJson(res, error.statusCode || 500, { ok: false, error: error.message });
    }
  });

  server.listen(runtime.port, () => {
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : runtime.port;
    console.log(`Lead Studio listening on http://localhost:${port}`);
  });
  return server;
}

if (process.argv[1] && process.argv[1].endsWith("server.js")) {
  startServer();
}
