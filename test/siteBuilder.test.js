import test from "node:test";
import assert from "node:assert/strict";
import { rm, readFile, stat } from "node:fs/promises";
import { buildSiteFromBrief, renderHtml } from "../src/builder/siteBuilder.js";

test("buildSiteFromBrief writes index.html and content.json with template fallback", async () => {
  const prevAnth = process.env.ANTHROPIC_API_KEY;
  const prevOai = process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const brief = {
    id: "brief_test_builder",
    leadId: "lead_x",
    sale: { paymentConfirmed: true, package: "basic", soldPrice: 1500 },
    business: {
      name: "Padaria Pão Quente",
      category: "padaria",
      city: "Curitiba",
      address: "Rua A, 1",
      phone: "+55 41 99999-0000",
      email: "contato@paoquente.example"
    }
  };

  try {
    const result = await buildSiteFromBrief(brief);
    assert.equal(result.briefId, brief.id);
    assert.equal(result.contentSource, "template");
    const html = await readFile(result.htmlPath, "utf8");
    assert.match(html, /Padaria Pão Quente/);
    assert.match(html, /wa\.me\/55419999/);
    const content = JSON.parse(await readFile(result.jsonPath, "utf8"));
    assert.ok(Array.isArray(content.services));
    assert.ok(content.headline.length > 0);
    await stat(result.htmlPath);
  } finally {
    if (prevAnth) process.env.ANTHROPIC_API_KEY = prevAnth;
    if (prevOai) process.env.OPENAI_API_KEY = prevOai;
    await rm("data/output/sites/brief_test_builder", { recursive: true, force: true });
  }
});

test("renderHtml escapes content and includes CTA", () => {
  const html = renderHtml(
    { business: { name: "X & Co", phone: "11999990000" } },
    {
      headline: "Title <script>",
      subheadline: "sub",
      ctaPrimary: "Fale conosco",
      ctaSecondary: "Ver mais",
      about: "About",
      services: [{ title: "A", description: "B" }],
      proofPoints: ["P1"],
      faq: [{ q: "Q?", a: "A." }]
    }
  );
  assert.match(html, /X &amp; Co/);
  assert.match(html, /Title &lt;script&gt;/);
  assert.match(html, /wa\.me\/5511999990000/);
  assert.doesNotMatch(html, /<script>/);
});
