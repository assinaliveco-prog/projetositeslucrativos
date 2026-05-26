import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const DEFAULT_PATH = "data/output/campaign.json";

export const DEFAULT_CAMPAIGN = {
  name: "Padrão",
  offer: "Sites prontos para negócios locais. Entrega em 7 dias, WhatsApp integrado, design conversion-focused.",
  package: "BASIC",
  price: "R$ 497",
  paymentTerms: "à vista no PIX ou 2x no cartão",
  tone: "descontraido, brasileiro, direto, sem rodeio, sem giria pesada, primeira pessoa",
  cta: "Posso te mandar 2 exemplos de sites que já fiz?",
  restrictions: "não inventar preço diferente, não prometer prazo menor que 7 dias, não citar concorrente, não usar mais que 1 emoji, mensagem máx 4 linhas curtas, terminar com pergunta",
  audience: "donos de pequenos negócios locais (padaria, dentista, oficina, salão, restaurante, advogado, clínica). Idade 30-60. Não-técnicos.",
  signature: "",
  updatedAt: new Date().toISOString()
};

export async function loadCampaign(filePath = DEFAULT_PATH) {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CAMPAIGN, ...parsed };
  } catch (error) {
    if (error.code === "ENOENT") return { ...DEFAULT_CAMPAIGN };
    throw error;
  }
}

export async function saveCampaign(patch, filePath = DEFAULT_PATH) {
  await mkdir(dirname(filePath), { recursive: true });
  const current = await loadCampaign(filePath);
  const merged = sanitize({ ...current, ...patch, updatedAt: new Date().toISOString() });
  await writeFile(filePath, JSON.stringify(merged, null, 2), "utf8");
  return merged;
}

export function sanitize(campaign = {}) {
  const out = { ...DEFAULT_CAMPAIGN };
  for (const key of Object.keys(DEFAULT_CAMPAIGN)) {
    if (campaign[key] !== undefined && campaign[key] !== null) {
      out[key] = typeof campaign[key] === "string" ? campaign[key].trim() : campaign[key];
    }
  }
  return out;
}
