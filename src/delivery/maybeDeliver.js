import { appendEvent } from "../storage.js";
import { postWebhookWithRetry } from "../webhooks/postWebhookWithRetry.js";

export async function maybeDeliver(brief, runtime) {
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
  try {
    const response = await postWebhookWithRetry(
      runtime.clientDeliveryWebhookUrl,
      payload,
      runtime.webhookSecret,
      { idempotencyKey: `site.deliver:${brief.id}` }
    );
    brief.deliveredAt = new Date().toISOString();
    brief.status = "delivered";
    await appendEvent({ type: "site_delivered", briefId: brief.id, responseStatus: response.status });
    return { delivered: true, responseStatus: response.status };
  } catch (error) {
    await appendEvent({ type: "site_delivery_failed", briefId: brief.id, error: error.message?.slice(0, 200) });
    return { delivered: false, error: error.message };
  }
}
