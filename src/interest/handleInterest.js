import { appendEvent, listSiteBriefs, saveSiteBrief } from "../storage.js";
import { createSiteBrief } from "../sale/createSiteBrief.js";
import { autoBuild } from "../builder/autoBuild.js";
import { postWebhookWithRetry } from "../webhooks/postWebhookWithRetry.js";

export async function handleInterest(event, runtime) {
  if (!event.leadId) {
    return { status: 400, body: { ok: false, error: "leadId required" } };
  }

  // Idempotency: skip if a brief already exists for this lead and was not lost.
  const existing = (await listSiteBriefs().catch(() => [])).find(
    (b) => b.leadId === event.leadId && b.status !== "lost"
  );
  if (existing) {
    return {
      status: 200,
      body: {
        ok: true,
        briefId: existing.id,
        siteUrl: existing.siteUrl,
        previewUrl: existing.previewUrl,
        status: existing.status,
        duplicate: true
      }
    };
  }

  const brief = createSiteBrief(event, event.lead || {});
  brief.status = "interested";
  await saveSiteBrief(brief);
  await appendEvent({ type: "interest_received", leadId: brief.leadId, briefId: brief.id, signals: event.signals || [] });

  let built = null;
  let forwarded = false;
  if (runtime.siteBuilderWebhookUrl) {
    try {
      await postWebhookWithRetry(runtime.siteBuilderWebhookUrl, {
        event: "site_brief.created",
        trigger: "interest",
        brief
      }, runtime.webhookSecret, { idempotencyKey: `interest:${brief.id}` });
      forwarded = true;
      await appendEvent({ type: "site_builder_forwarded", briefId: brief.id, trigger: "interest" });
    } catch (error) {
      await appendEvent({ type: "site_builder_failed", briefId: brief.id, error: error.message?.slice(0, 200) });
    }
  } else if (runtime.autoBuildSite) {
    built = await autoBuild(brief, runtime);
  }

  await saveSiteBrief(brief);

  return {
    status: 201,
    body: {
      ok: true,
      briefId: brief.id,
      status: brief.status,
      siteUrl: brief.siteUrl,
      previewUrl: brief.previewUrl,
      forwarded,
      built
    }
  };
}
