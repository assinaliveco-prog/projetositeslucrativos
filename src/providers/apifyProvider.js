const APIFY_BASE = "https://api.apify.com/v2";

export async function collectFromApify(config, overrides = {}) {
  const token = overrides.apifyToken ?? config.apifyToken;
  const actorId = overrides.apifyActorId ?? config.apifyActorId;
  const datasetId = overrides.apifyDatasetId ?? config.apifyDatasetId;
  const input = parseInput(overrides.apifyInput ?? config.apifyInput);

  if (!token) {
    throw new Error("APIFY_TOKEN is required for the apify provider");
  }

  let items;
  if (datasetId) {
    items = await fetchDatasetItems(datasetId, token);
  } else {
    if (!actorId) {
      throw new Error("APIFY_ACTOR_ID or APIFY_DATASET_ID is required for the apify provider");
    }
    items = await runActorSync(actorId, input, token, config.apifyTimeoutSecs);
  }

  return items.map(mapApifyItem);
}

async function runActorSync(actorId, input, token, timeoutSecs = 300) {
  const url = `${APIFY_BASE}/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=${timeoutSecs}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input || {})
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Apify actor run failed: ${response.status} ${text}`);
  }
  return response.json();
}

async function fetchDatasetItems(datasetId, token) {
  const url = `${APIFY_BASE}/datasets/${encodeURIComponent(datasetId)}/items?token=${encodeURIComponent(token)}&clean=true&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Apify dataset fetch failed: ${response.status} ${text}`);
  }
  return response.json();
}

function parseInput(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return {};
  }
}

export function mapApifyItem(item = {}) {
  const name = item.title || item.name || item.businessName || item.placeName || "";
  const phone = item.phone || item.phoneNumber || item.telephone || "";
  const website = item.website || item.websiteUrl || item.site || "";
  const rating = item.totalScore ?? item.rating ?? item.averageRating ?? "";
  const reviewCount = item.reviewsCount ?? item.userRatingsTotal ?? item.reviewCount ?? "";
  const address = item.address || item.formattedAddress || item.fullAddress || "";
  const city = item.city || item.locality || item.addressParts?.city || "";
  const category = item.categoryName || item.category || item.primaryCategory || (Array.isArray(item.categories) ? item.categories[0] : "") || "";
  const mapsUri = item.url || item.googleMapsUrl || item.googleMapsUri || "";
  const email = item.email || (Array.isArray(item.emails) ? item.emails[0] : "") || "";

  return {
    businessName: String(name || ""),
    category: String(category || ""),
    city: String(city || ""),
    address: String(address || ""),
    phone: String(phone || ""),
    email: String(email || ""),
    website: String(website || ""),
    googleMapsUri: String(mapsUri || ""),
    rating: rating === null || rating === undefined ? "" : rating,
    reviewCount: reviewCount === null || reviewCount === undefined ? "" : reviewCount,
    outreachConsent: false,
    sourceUrl: String(mapsUri || ""),
    source: "apify"
  };
}
