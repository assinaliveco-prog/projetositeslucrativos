import { appendEvent, readSiteBrief, saveSiteBrief } from "../storage.js";
import { postWebhookWithRetry } from "../webhooks/postWebhookWithRetry.js";

// Sends the built demo site URL to the bot so the bot can forward it to the lead via WhatsApp.
export async function sendDemo(briefId, runtime) {
  let brief;
  try {
    brief = await readSiteBrief(briefId);
  } catch {
    return { ok: false, error: "brief_not_found" };
  }
  if (!brief.siteUrl) {
    return { ok: false, error: "site_not_built" };
  }
  if (brief.sentToLeadAt) {
    return { ok: true, duplicate: true, sentToLeadAt: brief.sentToLeadAt };
  }
  if (!runtime.clientDeliveryWebhookUrl) {
    return { ok: false, error: "no_client_delivery_webhook" };
  }
  const payload = {
    event: "site.demo",
    briefId: brief.id,
    leadId: brief.leadId,
    business: brief.business,
    siteUrl: brief.siteUrl,
    previewUrl: brief.previewUrl || ""
  };
  try {
    const response = await postWebhookWithRetry(
      runtime.clientDeliveryWebhookUrl,
      payload,
      runtime.webhookSecret,
      { idempotencyKey: `site.demo:${brief.id}` }
    );
    brief.sentToLeadAt = new Date().toISOString();
    brief.status = "demo_sent";
    await saveSiteBrief(brief);
    await appendEvent({ type: "demo_sent", briefId: brief.id, responseStatus: response.status });
    return { ok: true, responseStatus: response.status };
  } catch (error) {
    await appendEvent({ type: "demo_send_failed", briefId: brief.id, error: error.message?.slice(0, 200) });
    return { ok: false, error: error.message };
  }
}
