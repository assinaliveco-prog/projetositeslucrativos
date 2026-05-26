import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderThemed } from "./templates/renderThemed.js";

const DEFAULT_MODEL_ANTHROPIC = "claude-haiku-4-5";
const DEFAULT_MODEL_OPENAI = "gpt-4o-mini";
const DEFAULT_ANTHROPIC_BASE = "https://api.anthropic.com";

export async function buildSiteFromBrief(brief, options = {}) {
  const outDir = options.outDir || `data/output/sites/${brief.id}`;
  await mkdir(outDir, { recursive: true });

  const content = await generateContent(brief, options);
  const html = renderThemed(brief, content);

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

export { renderThemed as renderHtml } from "./templates/renderThemed.js";
