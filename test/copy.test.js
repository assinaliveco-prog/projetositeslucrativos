import test from "node:test";
import assert from "node:assert/strict";
import { generateOutreachCopy, pickVariant, renderTemplate } from "../src/copy/outreachCopy.js";

test("pickVariant prioritizes missing website over reputation", () => {
  assert.equal(pickVariant({ websiteStatus: "missing", reputationTier: "strong" }), "no_website");
  assert.equal(pickVariant({ websiteStatus: "present", reputationTier: "weak" }), "weak_reputation");
  assert.equal(pickVariant({ websiteStatus: "present", reputationTier: "strong" }), "strong_reputation");
  assert.equal(pickVariant({ websiteStatus: "present", reputationTier: "fair" }), "fair_reputation");
  assert.equal(pickVariant({}), "generic");
});

test("renderTemplate mentions business and city", () => {
  const tpl = renderTemplate({ businessName: "Padaria Boa Vista", city: "Curitiba", category: "padarias" }, "no_website", { offer: "Site rápido.", cta: "Topa ver?" });
  assert.match(tpl.whatsappOpener, /Padaria Boa Vista/);
  assert.match(tpl.whatsappOpener, /Curitiba/);
  assert.match(tpl.whatsappOpener, /Site rápido/);
  assert.match(tpl.whatsappOpener, /Topa ver\?/);
  assert.ok(tpl.followUp.length > 0);
  assert.ok(tpl.voicemail.length > 0);
});

test("generateOutreachCopy falls back to template when no AI key", async () => {
  const prevAnth = process.env.ANTHROPIC_API_KEY;
  const prevOai = process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const copy = await generateOutreachCopy({
      businessName: "Salao Brilho",
      city: "Sao Paulo",
      category: "salao de beleza",
      reputationTier: "fair",
      websiteStatus: "present"
    });
    assert.equal(copy.source, "template");
    assert.equal(copy.variant, "fair_reputation");
    assert.match(copy.whatsappOpener, /Salao Brilho/);
  } finally {
    if (prevAnth) process.env.ANTHROPIC_API_KEY = prevAnth;
    if (prevOai) process.env.OPENAI_API_KEY = prevOai;
  }
});

test("generateOutreachCopy returns template when copyProvider forced", async () => {
  const copy = await generateOutreachCopy(
    { businessName: "X", category: "y" },
    { copyProvider: "template", anthropicApiKey: "fake" }
  );
  assert.equal(copy.source, "template");
});
