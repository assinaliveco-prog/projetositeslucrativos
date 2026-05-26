/**
 * @typedef {Object} Lead
 * @property {string} id
 * @property {string} businessName
 * @property {string} category
 * @property {string} city
 * @property {string} address
 * @property {string} phone
 * @property {string} email
 * @property {string} website
 * @property {string} googleMapsUri
 * @property {number|null} rating
 * @property {number} reviewCount
 * @property {string} websiteStatus
 * @property {string} reputationTier
 * @property {number} opportunityScore
 * @property {string} reasons
 * @property {boolean} approvedForOutreach
 * @property {boolean} outreachConsent
 * @property {string} source
 * @property {string} sourceUrl
 * @property {string} capturedAt
 * @property {string} status
 */

export const LEAD_COLUMNS = [
  "id",
  "businessName",
  "category",
  "city",
  "address",
  "phone",
  "email",
  "website",
  "googleMapsUri",
  "rating",
  "reviewCount",
  "websiteStatus",
  "reputationTier",
  "opportunityScore",
  "reasons",
  "approvedForOutreach",
  "outreachConsent",
  "salesStrategy",
  "source",
  "sourceUrl",
  "capturedAt",
  "status",
  "lastEngagement",
  "lastEngagementAt"
];

export const SALES_STRATEGIES = ["direct", "call", "adaptive"];

export const WA_STATUS_EVENTS = [
  "sent",
  "delivered",
  "read",
  "replied",
  "interest",
  "call_scheduled",
  "sold",
  "lost",
  "opted_out",
  "failed"
];

export const BRIEF_STATES = [
  "interested",          // lead demonstrou interesse, brief criado, builder enfileirado
  "demo_built",          // site demo gerado, aguardando review (opcional) antes de enviar
  "demo_sent",           // demo enviado ao lead pelo bot
  "sold",                // lead aceitou comprar
  "awaiting_payment",    // venda fechada mas pgto pendente
  "paid",                // pgto confirmado
  "approved",            // owner aprovou entrega final
  "delivered",           // site entregue oficialmente
  "lost"                 // lead desistiu
];
