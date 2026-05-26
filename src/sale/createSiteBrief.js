import { slug } from "../id.js";

export function createSiteBrief(event, lead = {}) {
  const id = `brief_${Date.now()}_${slug(event.leadId || lead.businessName || "site")}`;
  const businessName = lead.businessName || event.businessName || "Novo cliente";
  const category = lead.category || event.category || "negocio local";
  const city = lead.city || event.city || "";

  return {
    id,
    status: "interested",
    createdAt: new Date().toISOString(),
    leadId: event.leadId || lead.id || "",
    business: {
      name: businessName,
      category,
      city,
      address: lead.address || event.address || "",
      phone: lead.phone || event.phone || "",
      email: lead.email || event.email || "",
      currentWebsite: lead.website || event.website || ""
    },
    sale: {
      package: event.package || "standard",
      soldPrice: event.soldPrice || "",
      notes: event.notes || "",
      paymentConfirmed: Boolean(event.paymentConfirmed),
      paymentMethod: event.paymentMethod || "",
      paymentReference: event.paymentReference || "",
      paidAt: event.paymentConfirmed ? new Date().toISOString() : ""
    },
    siteUrl: "",
    previewUrl: "",
    builtAt: "",
    sentToLeadAt: "",
    deliveredAt: "",
    interestSignals: event.signals || [],
    siteDirection: {
      goal: `Site focado em conversão para ${businessName}.`,
      pages: ["Home", "Servicos", "Sobre", "Contato"],
      tone: "professional, local, direct",
      requiredSections: [
        "hero com oferta clara",
        "trust/reputação",
        "lista de serviços",
        "CTA WhatsApp",
        "endereço/mapa"
      ],
      approvalRequired: true
    }
  };
}
