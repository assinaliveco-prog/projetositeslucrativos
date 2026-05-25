import { slug } from "./id.js";

export function createSiteBrief(saleEvent, lead = {}) {
  const id = `brief_${Date.now()}_${slug(saleEvent.leadId || lead.businessName || "site")}`;
  const businessName = lead.businessName || saleEvent.businessName || "Novo cliente";
  const category = lead.category || saleEvent.category || "negocio local";
  const city = lead.city || saleEvent.city || "";

  return {
    id,
    status: "pending_review",
    createdAt: new Date().toISOString(),
    leadId: saleEvent.leadId || lead.id || "",
    business: {
      name: businessName,
      category,
      city,
      address: lead.address || saleEvent.address || "",
      phone: lead.phone || saleEvent.phone || "",
      email: lead.email || saleEvent.email || "",
      currentWebsite: lead.website || saleEvent.website || ""
    },
    sale: {
      package: saleEvent.package || "standard",
      soldPrice: saleEvent.soldPrice || "",
      notes: saleEvent.notes || "",
      paymentConfirmed: Boolean(saleEvent.paymentConfirmed),
      paymentMethod: saleEvent.paymentMethod || "",
      paymentReference: saleEvent.paymentReference || "",
      paidAt: saleEvent.paymentConfirmed ? new Date().toISOString() : ""
    },
    siteUrl: "",
    previewUrl: "",
    builtAt: "",
    deliveredAt: "",
    siteDirection: {
      goal: `Create a conversion-focused website for ${businessName}.`,
      pages: ["Home", "Servicos", "Sobre", "Contato"],
      tone: "professional, local, direct",
      requiredSections: [
        "hero with clear offer",
        "trust/reputation block",
        "services list",
        "WhatsApp contact call-to-action",
        "map/address block"
      ],
      approvalRequired: true
    }
  };
}
