import { appendEvent } from "../storage.js";
import { buildSiteFromBrief } from "./siteBuilder.js";

export async function autoBuild(brief, runtime) {
  const result = await buildSiteFromBrief(brief, {
    publicBaseUrl: runtime.publicBaseUrl,
    anthropicApiKey: runtime.anthropicApiKey,
    openaiApiKey: runtime.openaiApiKey
  });
  brief.siteUrl = result.previewUrl;
  brief.previewUrl = result.previewUrl;
  brief.builtAt = new Date().toISOString();
  if (["interested", "awaiting_payment"].includes(brief.status)) {
    brief.status = "demo_built";
  }
  await appendEvent({ type: "site_built_local", briefId: brief.id, source: result.contentSource, previewUrl: result.previewUrl });
  return result;
}
