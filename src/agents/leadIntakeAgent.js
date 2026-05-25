import { getConfig } from "../config.js";
import { leadId } from "../id.js";
import { qualifyBusiness } from "../scoring.js";
import { collectFromSeedCsv } from "../providers/seedCsvProvider.js";
import { collectFromGooglePlaces } from "../providers/googlePlacesProvider.js";
import { collectFromApify } from "../providers/apifyProvider.js";

export async function runLeadIntakeAgent(options = {}) {
  const config = getConfig(options);
  const provider = options.provider ?? "seed";
  let rawRecords;
  if (provider === "google") {
    rawRecords = await collectFromGooglePlaces(config, options.query);
  } else if (provider === "apify") {
    rawRecords = await collectFromApify(config, options);
  } else {
    rawRecords = await collectFromSeedCsv(options.input ?? "data/input/local-businesses.csv");
  }

  const leadsById = new Map();
  for (const record of rawRecords) {
    const normalized = normalizeLead(record, config);
    leadsById.set(normalized.id, { ...leadsById.get(normalized.id), ...normalized });
  }

  return [...leadsById.values()].sort((a, b) => b.opportunityScore - a.opportunityScore);
}

function normalizeLead(record, config) {
  const base = {
    businessName: clean(record.businessName || record.name),
    category: clean(record.category),
    city: clean(record.city),
    address: clean(record.address),
    phone: clean(record.phone),
    email: clean(record.email),
    website: clean(record.website),
    googleMapsUri: clean(record.googleMapsUri),
    rating: record.rating === "" ? null : record.rating,
    reviewCount: record.reviewCount || 0,
    source: clean(record.source || "seed_csv"),
    sourceUrl: clean(record.sourceUrl),
    capturedAt: new Date().toISOString()
  };

  const qualification = qualifyBusiness(record, {
    minOpportunityScore: config.minOpportunityScore
  });

  return {
    id: leadId(base),
    ...base,
    rating: base.rating ?? "",
    reviewCount: Number(base.reviewCount || 0),
    salesStrategy: clean(record.salesStrategy) || config.defaultSalesStrategy || "adaptive",
    lastEngagement: clean(record.lastEngagement),
    lastEngagementAt: clean(record.lastEngagementAt),
    ...qualification
  };
}

function clean(value) {
  return String(value ?? "").trim();
}
