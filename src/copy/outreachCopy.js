import { loadCampaign } from "../campaign/campaign.js";

const DEFAULT_MODEL_ANTHROPIC = "claude-haiku-4-5";
const DEFAULT_MODEL_OPENAI = "gpt-4o-mini";
const DEFAULT_ANTHROPIC_BASE = "https://api.anthropic.com";

export async function generateOutreachCopy(lead, config = {}) {
  const campaign = config.campaign || await loadCampaign();
  const variant = pickVariant(lead);
  const template = renderTemplate(lead, variant, campaign);

  const provider = chooseProvider(config);
  if (!provider) {
    return { source: "template", variant, campaignName: campaign.name, ...template };
  }

  try {
    const prompt = buildPrompt(lead, variant, campaign);
    const aiText = provider === "anthropic"
      ? await callAnthropic(prompt, config)
      : await callOpenAI(prompt, config);
    if (!aiText) return { source: "template", variant, campaignName: campaign.name, ...template };
    return {
      source: provider,
      variant,
      campaignName: campaign.name,
      whatsappOpener: aiText.trim(),
      followUp: template.followUp,
      voicemail: template.voicemail
    };
  } catch (error) {
    return { source: "template_fallback", variant, campaignName: campaign.name, error: error.message, ...template };
  }
}

export function pickVariant(lead = {}) {
  const tier = String(lead.reputationTier || "").toLowerCase();
  const websiteStatus = String(lead.websiteStatus || "").toLowerCase();
  if (websiteStatus === "missing") return "no_website";
  if (tier === "weak") return "weak_reputation";
  if (tier === "strong") return "strong_reputation";
  if (tier === "fair") return "fair_reputation";
  return "generic";
}

export function renderTemplate(lead = {}, variant = "generic", campaign = {}) {
  const name = String(lead.businessName || "").trim() || "vocês";
  const city = String(lead.city || "").trim();
  const category = String(lead.category || "").trim() || "negocio";
  const cityLine = city ? ` em ${city}` : "";
  const offer = campaign.offer || "site profissional pronto rápido";
  const cta = campaign.cta || "Posso te mandar um exemplo?";

  const openers = {
    no_website: `Oi! Vi a ${name}${cityLine} no Google e percebi que vocês ainda não têm site próprio. ${offer} ${cta}`,
    weak_reputation: `Oi! Olhei a ${name}${cityLine} e quero te mostrar como um site bem feito ajuda ${category} a atrair clientes melhores. ${offer} ${cta}`,
    fair_reputation: `Oi! Vi que a ${name}${cityLine} já tem boas avaliações no Google. Um site próprio costuma dobrar contatos. ${offer} ${cta}`,
    strong_reputation: `Oi! A ${name}${cityLine} tem reputação top no Google. Vocês têm site à altura disso? ${offer} ${cta}`,
    generic: `Oi! Vi a ${name}${cityLine} no Google. ${offer} ${cta}`
  };

  return {
    whatsappOpener: openers[variant] || openers.generic,
    followUp: `Bom dia! Conseguiu ver minha mensagem? Se preferir, marco 10 min no WhatsApp para alinhar.`,
    voicemail: `Olá, sou da equipe de sites locais. Tenho uma oportunidade para a ${name}. Responde no WhatsApp quando puder.`
  };
}

function chooseProvider(config) {
  if (config.copyProvider === "template" || process.env.COPY_PROVIDER === "template") return null;
  if (config.anthropicApiKey || process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (config.openaiApiKey || process.env.OPENAI_API_KEY) return "openai";
  return null;
}

function buildPrompt(lead, variant, campaign) {
  const c = campaign || {};
  return `Você é um vendedor brasileiro humano escrevendo a PRIMEIRA mensagem de WhatsApp para um lead. Use o briefing da campanha como sua estratégia comercial e adapte ao lead específico.

## BRIEFING DA CAMPANHA (sua oferta e regras)
- Oferta: ${c.offer || "(não definida)"}
- Pacote: ${c.package || ""} ${c.price ? `(${c.price})` : ""}
- Pagamento: ${c.paymentTerms || ""}
- Tom: ${c.tone || "natural, brasileiro, direto"}
- CTA preferido: ${c.cta || "fazer uma pergunta direta"}
- Restrições: ${c.restrictions || "sem inventar"}
- Público-alvo: ${c.audience || "negócios locais"}
${c.signature ? `- Assinatura: ${c.signature}` : ""}

## DADOS DO LEAD
- Empresa: ${lead.businessName || ""}
- Categoria: ${lead.category || ""}
- Cidade: ${lead.city || ""}
- Tem site: ${lead.websiteStatus === "missing" ? "NÃO" : "Sim"}${lead.website ? ` (${lead.website})` : ""}
- Reputação: ${lead.reputationTier || "?"} (rating ${lead.rating || "?"}, ${lead.reviewCount || 0} reviews)
- Sinais de oportunidade: ${lead.reasons || ""}
- Variante semântica detectada: ${variant}

## TAREFA
Escreva a mensagem de WhatsApp que será enviada AGORA para esse lead. Aplique 100% do briefing. Personalize com o nome da empresa, cidade, categoria. Aproveite a variante para abordar a dor mais clara. Use o CTA do briefing literalmente OU adapte minimamente. Respeite TODAS as restrições. Português do Brasil natural. Devolva APENAS a mensagem, sem aspas, sem prefácio, sem explicação.`;
}

async function callAnthropic(prompt, config) {
  const apiKey = config.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
  const model = config.anthropicModel || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL_ANTHROPIC;
  const base = (config.anthropicBaseUrl || process.env.ANTHROPIC_BASE_URL || DEFAULT_ANTHROPIC_BASE).replace(/\/+$/, "");
  const response = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) {
    throw new Error(`Anthropic ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  return data.content?.[0]?.text || "";
}

async function callOpenAI(prompt, config) {
  const apiKey = config.openaiApiKey || process.env.OPENAI_API_KEY;
  const model = config.openaiModel || process.env.OPENAI_MODEL || DEFAULT_MODEL_OPENAI;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      max_tokens: 500,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) {
    throw new Error(`OpenAI ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}
