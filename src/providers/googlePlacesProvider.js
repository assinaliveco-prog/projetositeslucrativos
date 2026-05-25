export async function collectFromGooglePlaces(config, queryOverride = "") {
  const query = queryOverride || config.googlePlacesQuery;
  if (!config.googlePlacesApiKey) {
    throw new Error("GOOGLE_PLACES_API_KEY is required for the google provider");
  }
  if (!query) {
    throw new Error("A query is required for the google provider");
  }

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": config.googlePlacesApiKey,
      "X-Goog-FieldMask": [
        "places.displayName",
        "places.formattedAddress",
        "places.nationalPhoneNumber",
        "places.websiteUri",
        "places.rating",
        "places.userRatingCount",
        "places.googleMapsUri",
        "places.primaryTypeDisplayName"
      ].join(",")
    },
    body: JSON.stringify({
      textQuery: query,
      maxResultCount: config.googlePlacesMaxResults
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Google Places request failed: ${response.status} ${text}`);
  }

  const payload = await response.json();
  return (payload.places ?? []).map((place) => ({
    businessName: place.displayName?.text ?? "",
    category: place.primaryTypeDisplayName?.text ?? "",
    city: "",
    address: place.formattedAddress ?? "",
    phone: place.nationalPhoneNumber ?? "",
    email: "",
    website: place.websiteUri ?? "",
    googleMapsUri: place.googleMapsUri ?? "",
    rating: place.rating ?? "",
    reviewCount: place.userRatingCount ?? "",
    outreachConsent: false,
    sourceUrl: place.googleMapsUri ?? "",
    source: "google_places"
  }));
}
