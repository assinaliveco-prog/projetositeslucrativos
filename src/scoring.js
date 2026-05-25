import { parseBoolean } from "./config.js";

export function qualifyBusiness(record, options = {}) {
  const minOpportunityScore = Number(options.minOpportunityScore ?? 60);
  const website = String(record.website ?? "").trim();
  const rating = toNullableNumber(record.rating);
  const reviewCount = toNumber(record.reviewCount);
  const reasons = [];
  let score = 20;

  const websiteStatus = website ? "present" : "missing";
  if (websiteStatus === "missing") {
    score += 45;
    reasons.push("no website listed");
  } else {
    score += 8;
    reasons.push("website already listed");
  }

  const reputationTier = classifyReputation(rating, reviewCount);
  if (reputationTier === "unknown") {
    score += 8;
    reasons.push("reputation unknown");
  } else if (reputationTier === "weak") {
    score -= 15;
    reasons.push("weak reputation risk");
  } else if (reputationTier === "fair") {
    score += 12;
    reasons.push("reputation has room to improve");
  } else if (reputationTier === "strong") {
    score += 5;
    reasons.push("strong reputation can convert with better site");
  }

  if (reviewCount > 0 && reviewCount < 15) {
    score += 7;
    reasons.push("low review volume");
  }

  if (record.phone || record.email) {
    score += 10;
    reasons.push("contact available");
  } else {
    score -= 15;
    reasons.push("no direct contact");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const eligibleByScore = score >= minOpportunityScore;

  return {
    websiteStatus,
    reputationTier,
    opportunityScore: score,
    reasons: reasons.join("; "),
    status: eligibleByScore ? "candidate" : "review_low_score",
    approvedForOutreach: parseBoolean(record.approvedForOutreach ?? false),
    outreachConsent: parseBoolean(record.outreachConsent ?? false)
  };
}

export function classifyReputation(rating, reviewCount) {
  if (rating === null || reviewCount === 0) return "unknown";
  if (rating < 3.5) return "weak";
  if (rating >= 4.2 && reviewCount >= 20) return "strong";
  return "fair";
}

function toNullableNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toNumber(value) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}
