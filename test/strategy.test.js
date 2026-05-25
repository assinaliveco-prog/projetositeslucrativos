import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStrategy } from "../src/webhooks.js";

test("normalizes sales strategy", () => {
  assert.equal(normalizeStrategy("direct"), "direct");
  assert.equal(normalizeStrategy("CALL"), "call");
  assert.equal(normalizeStrategy(" Adaptive "), "adaptive");
  assert.equal(normalizeStrategy(""), "adaptive");
  assert.equal(normalizeStrategy(null), "adaptive");
  assert.equal(normalizeStrategy("nonsense"), "adaptive");
});
