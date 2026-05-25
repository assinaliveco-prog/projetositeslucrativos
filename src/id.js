import { createHash } from "node:crypto";

export function leadId(record) {
  const basis = [
    record.businessName,
    record.city,
    record.address,
    record.phone,
    record.website
  ].map((part) => String(part ?? "").trim().toLowerCase()).join("|");

  return `lead_${createHash("sha256").update(basis).digest("hex").slice(0, 12)}`;
}

export function slug(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
