import { appendEvent, listSiteBriefs, saveSiteBrief } from "../storage.js";
import { autoBuild } from "../builder/autoBuild.js";
import { postWebhookWithRetry } from "../webhooks/postWebhookWithRetry.js";
import { createSiteBrief } from "./createSiteBrief.js";

export async function handleSale(event, runtime) {
  if (!event.leadId) {
    return { status: 400, body: { ok: false, error: "leadId required" } };
  }

  // Idempotency: if a non-lost brief exists for this lead (created by /webhooks/interest), update it.
  const briefs = await listSiteBriefs().catch(() => []);
  let brief = briefs.find((b) => b.leadId === event.leadId && b.status !== "lost");
  let isNew = false;
  if (brief) {
    brief.sale.package = event.package || brief.sale.package;
    brief.sale.soldPrice = event.soldPrice || brief.sale.soldPrice;
    brief.sale.notes = event.notes || brief.sale.notes;
    brief.sale.paymentConfirmed = Boolean(event.paymentConfirmed);
    brief.sale.paymentMethod = event.paymentMethod || brief.sale.paymentMethod;
    brief.sale.paymentReference = event.paymentReference || brief.sale.paymentReference;
    if (event.paymentConfirmed && !brief.sale.paidAt) brief.sale.paidAt = new Date().toISOString();
    brief.status = event.paymentConfirmed ? "paid" : "awaiting_payment";
  } else {
    brief = createSiteBrief(event, event.lead || {});
    brief.status = event.paymentConfirmed ? "paid" : "awaiting_payment";
    isNew = true;
  }

  // If brief is new (no prior interest webhook) AND payment confirmed AND no demo exists yet,
  // build demo immediately so downstream delivery has a siteUrl.
  let forwarded = false;
  let built = null;
  if (isNew && brief.sale.paymentConfirmed && !brief.siteUrl) {
    if (runtime.siteBuilderWebhookUrl) {
      try {
        await postWebhookWithRetry(runtime.siteBuilderWebhookUrl, {
          event: "site_brief.created",
          trigger: "sale",
          brief
        }, runtime.webhookSecret, { idempotencyKey: `sale:${brief.id}` });
        forwarded = true;
        await appendEvent({ type: "site_builder_forwarded", briefId: brief.id, trigger: "sale" });
      } catch (error) {
        await appendEvent({ type: "site_builder_failed", briefId: brief.id, error: error.message?.slice(0, 200) });
      }
    } else if (runtime.autoBuildSite) {
      built = await autoBuild(brief, runtime);
    }
  }

  await saveSiteBrief(brief);
  await appendEvent({
    type: "sale_received",
    leadId: brief.leadId,
    briefId: brief.id,
    paymentConfirmed: brief.sale.paymentConfirmed
  });

  return {
    status: 201,
    body: {
      ok: true,
      briefId: brief.id,
      status: brief.status,
      paymentConfirmed: brief.sale.paymentConfirmed,
      forwarded,
      built
    }
  };
}
