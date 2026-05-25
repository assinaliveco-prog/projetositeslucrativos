import test from "node:test";
import assert from "node:assert/strict";
import { classifyReputation, qualifyBusiness } from "../src/scoring.js";

test("scores missing website with contact as strong opportunity", () => {
  const result = qualifyBusiness({
    website: "",
    phone: "+5511999990000",
    rating: 4.4,
    reviewCount: 18
  });

  assert.equal(result.websiteStatus, "missing");
  assert.equal(result.status, "candidate");
  assert.ok(result.opportunityScore >= 60);
  assert.match(result.reasons, /no website listed/);
});

test("classifies reputation tiers", () => {
  assert.equal(classifyReputation(null, 0), "unknown");
  assert.equal(classifyReputation(3.2, 12), "weak");
  assert.equal(classifyReputation(4.0, 12), "fair");
  assert.equal(classifyReputation(4.6, 44), "strong");
});
