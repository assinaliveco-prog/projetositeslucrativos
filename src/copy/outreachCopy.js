const DEFAULT_MODEL_ANTHROPIC = "claude-haiku-4-5-20251001";
const DEFAULT_MODEL_OPENAI = "gpt-4o-mini";

export async function generateOutreachCopy(lead, config = {}) {
  const variant = pickVariant(lead);
  const template = renderTemplate(lead, variant);

  const provider = chooseProvider(config);
  if (!provider) {
    return { source: "template", variant, ...template };
  }

  try {
    const prompt = buildPrompt(lead, variant);
    const aiText = provider === "anthropic"
      ? await callAnthropic(prompt, config)
      : await callOpenAI(prompt, config);
    if (!aiText) return { source: "template", variant, ...template };
    return {
      source: provider,
      variant,
      whatsappOpener: aiText.trim(),
      followUp: template.followUp,
      voicemail: template.voicemail
    };
  } catch (error) {
    return { source: "template_fallback", variant, error: error.message, ...template };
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

export function renderTemplate(lead = {}, variant = "generic") {
  const name = String(lead.businessName || "").trim() || "vocês";
  const city = String(lead.city || "").trim();
  const category = String(lead.category || "").trim() || "negocio";
  const cityLine = city ? ` aqui em ${city}` : "";

  const openers = {
    no_website: `Oi! Vi a ${name}${cityLine} no Google e percebi que vocês ainda não têm um site próprio. Hoje a maioria dos clientes de ${category} procura no Google antes de ligar — sem um site, vocês perdem essa primeira impressão. Faço sites prontos em até 7 dias com WhatsApp integrado. Posso te mandar 2 exemplos?`,
    weak_reputation: `Oi! Sou ${"{seller}"} e ajudo ${category}${cityLine} a melhorar a presença online. Vi a página da ${name} e quero te mostrar uma forma de o site atrair clientes melhores e reduzir o impacto de avaliações antigas. Posso te enviar 1 exemplo?`,
    fair_reputation: `Oi! Vi que a ${name}${cityLine} já tem boas avaliações no Google — um site próprio bem feito normalmente dobra o número de contatos que vocês recebem por mês. Posso te mostrar dois exemplos em 2 minutos?`,
    strong_reputation: `Oi! A ${name}${cityLine} tem reputação excelente no Google. Vocês têm um site próprio à altura disso? Tenho um modelo focado em conversão para ${category} que posso te mostrar agora.`,
    generic: `Oi! Vi a ${name}${cityLine} no Google e queria te mostrar um site simples e direto que costuma trazer mais clientes para ${category}. Posso enviar 1 exemplo?`
  };

  const followUp = `Bom dia! Só pra não perder o contato — consegue dar uma olhada nos exemplos que mandei? Se preferir, marco uma call rapidinha de 10 min para te explicar.`;

  const voicemail = `Olá, aqui é da equipe de sites locais. Estamos com uma oportunidade para a ${name}. Por favor responda no WhatsApp quando puder. Obrigado!`;

  return {
    whatsappOpener: openers[variant] || openers.generic,
    followUp,
    voicemail
  };
}

function chooseProvider(config) {
  if (config.copyProvider === "template" || process.env.COPY_PROVIDER === "template") return null;
  if (config.anthropicApiKey || process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (config.openaiApiKey || process.env.OPENAI_API_KEY) return "openai";
  return null;
}

function buildPrompt(lead, variant) {
  return `Você é um vendedor brasileiro educado, direto e conversacional escrevendo a primeira mensagem de WhatsApp para um negócio local.

Negócio: ${lead.businessName || ""}
Categoria: ${lead.category || ""}
Cidade: ${lead.city || ""}
Tem site: ${lead.websiteStatus === "missing" ? "NÃO" : "Sim"}
Reputação: ${lead.reputationTier || "desconhecida"} (rating ${lead.rating || "?"}, reviews ${lead.reviewCount || 0})
Razões da oportunidade: ${lead.reasons || ""}
Variante: ${variant}

Regras estritas:
- Português do Brasil, máximo 4 linhas curtas.
- Tom humano, sem emojis excessivos (no máx 1).
- Não invente preço.
- Termine com uma pergunta direta para destravar resposta.
- Não use saudação genérica tipo "Olá, tudo bem?". Vá direto.
- Não use a palavra "parceria" nem "podemos conversar?".

Devolva APENAS a mensagem, sem prefácio.`;
}

async function callAnthropic(prompt, config) {
  const apiKey = config.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
  const model = config.anthropicModel || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL_ANTHROPIC;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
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
      max_tokens: 400,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) {
    throw new Error(`OpenAI ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}
