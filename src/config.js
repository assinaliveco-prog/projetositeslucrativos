export function getConfig(overrides = {}) {
  return {
    googlePlacesApiKey: overrides.googlePlacesApiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? "",
    googlePlacesQuery: overrides.googlePlacesQuery ?? process.env.GOOGLE_PLACES_QUERY ?? "",
    googlePlacesMaxResults: Number(overrides.googlePlacesMaxResults ?? process.env.GOOGLE_PLACES_MAX_RESULTS ?? 20),
    outreachWebhookUrl: overrides.outreachWebhookUrl ?? process.env.OUTREACH_WEBHOOK_URL ?? "",
    siteBuilderWebhookUrl: overrides.siteBuilderWebhookUrl ?? process.env.SITE_BUILDER_WEBHOOK_URL ?? "",
    clientDeliveryWebhookUrl: overrides.clientDeliveryWebhookUrl ?? process.env.CLIENT_DELIVERY_WEBHOOK_URL ?? "",
    webhookSecret: overrides.webhookSecret ?? process.env.WEBHOOK_SECRET ?? "",
    port: Number(overrides.port ?? process.env.PORT ?? 8787),
    minOpportunityScore: Number(overrides.minOpportunityScore ?? process.env.MIN_OPPORTUNITY_SCORE ?? 60),
    dispatchDelayMs: Number(overrides.dispatchDelayMs ?? process.env.DISPATCH_DELAY_MS ?? 1200),
    allowManualOutreach: parseBoolean(overrides.allowManualOutreach ?? process.env.ALLOW_MANUAL_OUTREACH ?? false),
    apifyToken: overrides.apifyToken ?? process.env.APIFY_TOKEN ?? "",
    apifyActorId: overrides.apifyActorId ?? process.env.APIFY_ACTOR_ID ?? "",
    apifyDatasetId: overrides.apifyDatasetId ?? process.env.APIFY_DATASET_ID ?? "",
    apifyInput: overrides.apifyInput ?? process.env.APIFY_INPUT ?? "",
    apifyTimeoutSecs: Number(overrides.apifyTimeoutSecs ?? process.env.APIFY_TIMEOUT_SECS ?? 300),
    defaultSalesStrategy: overrides.defaultSalesStrategy ?? process.env.DEFAULT_SALES_STRATEGY ?? "adaptive",
    autoDeliverSite: parseBoolean(overrides.autoDeliverSite ?? process.env.AUTO_DELIVER_SITE ?? true),
    autoBuildSite: parseBoolean(overrides.autoBuildSite ?? process.env.AUTO_BUILD_SITE ?? true),
    publicBaseUrl: overrides.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? "",
    anthropicApiKey: overrides.anthropicApiKey ?? process.env.ANTHROPIC_API_KEY ?? "",
    openaiApiKey: overrides.openaiApiKey ?? process.env.OPENAI_API_KEY ?? "",
    dashboardToken: overrides.dashboardToken ?? process.env.DASHBOARD_TOKEN ?? ""
  };
}

export function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "y", "sim"].includes(String(value).trim().toLowerCase());
}
