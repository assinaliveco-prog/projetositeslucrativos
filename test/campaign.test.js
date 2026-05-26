import test from "node:test";
import assert from "node:assert/strict";
import { rm, mkdir } from "node:fs/promises";
import { DEFAULT_CAMPAIGN, loadCampaign, saveCampaign, sanitize } from "../src/campaign/campaign.js";
import { generateOutreachCopy } from "../src/copy/outreachCopy.js";

const TMP = "data/output/__test_campaign.json";

test("loadCampaign returns DEFAULT_CAMPAIGN when file missing", async () => {
  await rm(TMP, { force: true });
  const c = await loadCampaign(TMP);
  assert.equal(c.name, DEFAULT_CAMPAIGN.name);
  assert.equal(c.package, "BASIC");
});

test("saveCampaign merges patch with defaults + persists", async () => {
  await mkdir("data/output", { recursive: true });
  await rm(TMP, { force: true });
  const saved = await saveCampaign({ name: "Test Camp", price: "R$ 999" }, TMP);
  assert.equal(saved.name, "Test Camp");
  assert.equal(saved.price, "R$ 999");
  assert.equal(saved.package, "BASIC"); // default preserved
  assert.ok(saved.updatedAt);

  const reloaded = await loadCampaign(TMP);
  assert.equal(reloaded.name, "Test Camp");
  assert.equal(reloaded.price, "R$ 999");
  await rm(TMP, { force: true });
});

test("sanitize trims strings and drops null overrides", () => {
  const c = sanitize({ name: "  X  ", offer: null, package: "Y " });
  assert.equal(c.name, "X");
  assert.equal(c.offer, DEFAULT_CAMPAIGN.offer); // null kept default
  assert.equal(c.package, "Y");
});

test("generateOutreachCopy uses campaign offer + cta in template fallback", async () => {
  const prevAnth = process.env.ANTHROPIC_API_KEY;
  const prevOai = process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const campaign = {
      ...DEFAULT_CAMPAIGN,
      offer: "Site barato e rápido.",
      cta: "Topa ver um exemplo agora?"
    };
    const copy = await generateOutreachCopy(
      { businessName: "Padaria X", city: "SP", category: "padaria", websiteStatus: "missing", reputationTier: "fair" },
      { campaign }
    );
    assert.equal(copy.source, "template");
    assert.match(copy.whatsappOpener, /Site barato e rápido\./);
    assert.match(copy.whatsappOpener, /Topa ver um exemplo agora\?/);
    assert.match(copy.whatsappOpener, /Padaria X/);
  } finally {
    if (prevAnth) process.env.ANTHROPIC_API_KEY = prevAnth;
    if (prevOai) process.env.OPENAI_API_KEY = prevOai;
  }
});
