export function getConfig(overrides = {}) {
  return {
    googlePlacesApiKey: overrides.googlePlacesApiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? "",
    googlePlacesQuery: overrides.googlePlacesQuery ?? process.env.GOOGLE_PLACES_QUERY ?? "",
    googlePlacesMaxResults: Number(overrides.googlePlacesMaxResults ?? process.env.GOOGLE_PLACES_MAX_RESULTS ?? 20),
    outreachWebhookUrl: overrides.outreachWebhookUrl ?? process.env.OUTREACH_WEBHOOK_URL ?? "",
    siteBuilderWebhookUrl: overrides.siteBuilderWebhookUrl ?? process.env.SITE_BUILDER_WEBHOOK_URL ?? "",
    webhookSecret: overrides.webhookSecret ?? process.env.WEBHOOK_SECRET ?? "",
    port: Number(overrides.port ?? process.env.PORT ?? 8787),
    minOpportunityScore: Number(overrides.minOpportunityScore ?? process.env.MIN_OPPORTUNITY_SCORE ?? 60),
    dispatchDelayMs: Number(overrides.dispatchDelayMs ?? process.env.DISPATCH_DELAY_MS ?? 1200),
    allowManualOutreach: parseBoolean(overrides.allowManualOutreach ?? process.env.ALLOW_MANUAL_OUTREACH ?? false)
  };
}

export function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "y", "sim"].includes(String(value).trim().toLowerCase());
}
