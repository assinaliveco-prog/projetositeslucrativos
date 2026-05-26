import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const DEFAULT_MODEL_ANTHROPIC = "claude-haiku-4-5";
const DEFAULT_MODEL_OPENAI = "gpt-4o-mini";
const DEFAULT_ANTHROPIC_BASE = "https://api.anthropic.com";

export async function buildSiteFromBrief(brief, options = {}) {
  const outDir = options.outDir || `data/output/sites/${brief.id}`;
  await mkdir(outDir, { recursive: true });

  const content = await generateContent(brief, options);
  const html = renderHtml(brief, content);

  const htmlPath = join(outDir, "index.html");
  const jsonPath = join(outDir, "content.json");
  await writeFile(htmlPath, html, "utf8");
  await writeFile(jsonPath, JSON.stringify(content, null, 2), "utf8");

  const baseUrl = (options.publicBaseUrl || process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, "");
  const previewUrl = baseUrl ? `${baseUrl}/sites/${brief.id}/index.html` : `file://${htmlPath.replace(/\\/g, "/")}`;

  return {
    briefId: brief.id,
    outDir,
    htmlPath,
    jsonPath,
    previewUrl,
    contentSource: content._source
  };
}

async function generateContent(brief, options) {
  const business = brief.business || {};
  const provider = chooseProvider(options);
  const fallback = templateContent(business);

  if (!provider) {
    return { ...fallback, _source: "template" };
  }

  try {
    const prompt = buildPrompt(business, brief);
    const raw = provider === "anthropic"
      ? await callAnthropic(prompt, options)
      : await callOpenAI(prompt, options);
    const parsed = safeParseJson(raw);
    if (!parsed) return { ...fallback, _source: "template_fallback_parse_error" };
    return { ...fallback, ...parsed, _source: provider };
  } catch (error) {
    return { ...fallback, _source: "template_fallback", _error: error.message };
  }
}

function chooseProvider(options) {
  if (options.builderProvider === "template" || process.env.BUILDER_PROVIDER === "template") return null;
  if (options.anthropicApiKey || process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (options.openaiApiKey || process.env.OPENAI_API_KEY) return "openai";
  return null;
}

function templateContent(business) {
  const name = business.name || "Sua Empresa";
  const category = business.category || "negocio local";
  const city = business.city || "sua cidade";
  return {
    headline: `${name} — Atendimento de qualidade em ${city}`,
    subheadline: `${capitalize(category)} com avaliações reais e atendimento próximo.`,
    ctaPrimary: "Fale conosco no WhatsApp",
    ctaSecondary: "Ver serviços",
    about: `${name} atua em ${city} oferecendo ${category} com foco no cliente. Trabalhamos para entregar atendimento ágil, preço justo e qualidade que os clientes recomendam.`,
    services: [
      { title: `${capitalize(category)} - Consulta inicial`, description: "Avaliação rápida e orçamento sem compromisso." },
      { title: "Atendimento personalizado", description: "Soluções pensadas para o seu caso." },
      { title: "Pós-atendimento", description: "Acompanhamento após o serviço para garantir resultado." }
    ],
    proofPoints: [
      "Atendimento próximo e humano",
      "Profissionais experientes",
      "Avaliações reais de clientes locais"
    ],
    faq: [
      { q: "Como funciona o atendimento?", a: "Você nos chama no WhatsApp, alinhamos a necessidade e marcamos o atendimento." },
      { q: "Atendem em toda a cidade?", a: `Sim, atendemos em ${city} e região próxima.` }
    ]
  };
}

function buildPrompt(business, brief) {
  return `Você é um copywriter brasileiro especializado em sites de conversão para negócios locais.
Gere o conteúdo do site em JSON estrito, sem prefácio.

Negócio: ${business.name || ""}
Categoria: ${business.category || ""}
Cidade: ${business.city || ""}
Endereço: ${business.address || ""}
Telefone: ${business.phone || ""}
Email: ${business.email || ""}
Site atual: ${business.currentWebsite || "(nenhum)"}
Notas da venda: ${brief.sale?.notes || ""}

Formato JSON exato (sem campos extras):
{
  "headline": "string curta, máx 60 chars, com nome do negócio e cidade",
  "subheadline": "string máx 120 chars, descreve a oferta principal",
  "ctaPrimary": "string máx 30 chars, ação principal no botão",
  "ctaSecondary": "string máx 30 chars, ação secundária",
  "about": "parágrafo de 2-3 frases sobre o negócio",
  "services": [{"title":"string","description":"string máx 120 chars"}, ...],
  "proofPoints": ["string", "string", "string"],
  "faq": [{"q":"pergunta","a":"resposta curta"}, ...]
}

Regras:
- Português do Brasil natural.
- Não invente certificações, números de clientes, anos no mercado nem premiações.
- 3 a 5 services.
- 3 a 4 proofPoints.
- 2 a 4 faq.
- Devolva APENAS o JSON.`;
}

async function callAnthropic(prompt, options) {
  const apiKey = options.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
  const model = options.anthropicModel || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL_ANTHROPIC;
  const base = (options.anthropicBaseUrl || process.env.ANTHROPIC_BASE_URL || DEFAULT_ANTHROPIC_BASE).replace(/\/+$/, "");
  const response = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) throw new Error(`Anthropic ${response.status}: ${await response.text()}`);
  const data = await response.json();
  return data.content?.[0]?.text || "";
}

async function callOpenAI(prompt, options) {
  const apiKey = options.openaiApiKey || process.env.OPENAI_API_KEY;
  const model = options.openaiModel || process.env.OPENAI_MODEL || DEFAULT_MODEL_OPENAI;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" }
    })
  });
  if (!response.ok) throw new Error(`OpenAI ${response.status}: ${await response.text()}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

function safeParseJson(raw) {
  if (!raw) return null;
  const trimmed = String(raw).trim().replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  try { return JSON.parse(trimmed); } catch { return null; }
}

function capitalize(s) {
  const str = String(s || "");
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function renderHtml(brief, content) {
  const business = brief.business || {};
  const phone = (business.phone || "").replace(/\D/g, "");
  const waLink = phone ? `https://wa.me/${phone.startsWith("55") ? phone : `55${phone}`}` : "#";
  const services = (content.services || []).map((s) =>
    `<li><strong>${esc(s.title)}</strong><br><span>${esc(s.description)}</span></li>`
  ).join("\n");
  const proof = (content.proofPoints || []).map((p) => `<li>${esc(p)}</li>`).join("\n");
  const faq = (content.faq || []).map((f) =>
    `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`
  ).join("\n");

  return `<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(business.name || "Site")}</title>
<style>
:root{--brand:#0f766e;--ink:#0b1320;--mute:#5b6b78;--bg:#fafafa}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
header{background:linear-gradient(135deg,var(--brand),#0e7a73);color:#fff;padding:64px 24px;text-align:center}
header h1{margin:0 0 12px;font-size:clamp(28px,4vw,44px)}
header p{margin:0 0 24px;font-size:18px;opacity:.95}
.cta{display:inline-block;padding:14px 24px;background:#fff;color:var(--brand);border-radius:999px;text-decoration:none;font-weight:700;margin:6px}
.cta.secondary{background:transparent;color:#fff;border:2px solid #fff}
main{max-width:900px;margin:0 auto;padding:32px 24px;display:grid;gap:48px}
section h2{margin:0 0 16px;font-size:24px}
ul{padding:0;list-style:none;display:grid;gap:12px}
ul.services li{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px}
ul.proof li{padding-left:24px;position:relative}
ul.proof li::before{content:"✓";position:absolute;left:0;color:var(--brand);font-weight:700}
details{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px}
summary{cursor:pointer;font-weight:600}
footer{padding:32px 24px;text-align:center;color:var(--mute);font-size:14px}
</style>
</head>
<body>
<header>
  <h1>${esc(content.headline)}</h1>
  <p>${esc(content.subheadline)}</p>
  <a class="cta" href="${esc(waLink)}">${esc(content.ctaPrimary)}</a>
  <a class="cta secondary" href="#servicos">${esc(content.ctaSecondary)}</a>
</header>
<main>
  <section><h2>Sobre</h2><p>${esc(content.about)}</p></section>
  <section id="servicos"><h2>Serviços</h2><ul class="services">${services}</ul></section>
  <section><h2>Por que nos escolher</h2><ul class="proof">${proof}</ul></section>
  ${faq ? `<section><h2>Dúvidas frequentes</h2>${faq}</section>` : ""}
  <section><h2>Contato</h2>
    <p>${esc(business.address || "")}</p>
    ${business.phone ? `<p>Telefone: ${esc(business.phone)}</p>` : ""}
    ${business.email ? `<p>Email: ${esc(business.email)}</p>` : ""}
    <p><a class="cta" href="${esc(waLink)}" style="color:#fff;background:var(--brand)">${esc(content.ctaPrimary)}</a></p>
  </section>
</main>
<footer>© ${new Date().getFullYear()} ${esc(business.name || "")}</footer>
</body>
</html>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
