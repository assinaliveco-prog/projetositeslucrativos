import { appendEvent, readSiteBrief, saveSiteBrief } from "../storage.js";

export async function applyPayment(event) {
  if (!event.briefId) {
    return { status: 400, body: { ok: false, error: "briefId required" } };
  }
  let brief;
  try {
    brief = await readSiteBrief(event.briefId);
  } catch {
    return { status: 404, body: { ok: false, error: "brief_not_found" } };
  }
  brief.sale = brief.sale || {};
  if (brief.sale.paymentConfirmed && brief.sale.paymentReference === (event.paymentReference || "")) {
    return { status: 200, body: { ok: true, briefId: brief.id, status: brief.status, duplicate: true } };
  }
  brief.sale.paymentConfirmed = true;
  brief.sale.paymentMethod = event.paymentMethod || brief.sale.paymentMethod || "";
  brief.sale.paymentReference = event.paymentReference || brief.sale.paymentReference || "";
  brief.sale.paidAt = new Date().toISOString();
  if (["awaiting_payment", "interested", "demo_sent", "sold"].includes(brief.status)) {
    brief.status = "paid";
  }
  await saveSiteBrief(brief);
  await appendEvent({ type: "payment_confirmed", briefId: brief.id, paymentMethod: brief.sale.paymentMethod });
  return { status: 200, body: { ok: true, briefId: brief.id, status: brief.status, paid: true } };
}
