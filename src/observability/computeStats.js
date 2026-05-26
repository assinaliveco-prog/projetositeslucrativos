import { listSiteBriefs, loadLeadsCsv } from "../storage.js";

export async function computeStats() {
  const leads = await loadLeadsCsv("data/output/leads.csv").catch(() => []);
  const briefs = await listSiteBriefs().catch(() => []);
  const boolish = (v) => String(v).toLowerCase() === "true" || v === true;

  const total = leads.length;
  const candidates = leads.filter((l) => ["candidate", "outreach_sent", "outreach_delivered", "outreach_read", "in_conversation"].includes(l.status)).length;
  const approved = leads.filter((l) => boolish(l.approvedForOutreach)).length;
  const replied = leads.filter((l) => ["in_conversation", "call_scheduled", "sold"].includes(l.status)).length;
  const interested = leads.filter((l) => l.status === "interested").length;
  const sold = leads.filter((l) => l.status === "sold").length;
  const lost = leads.filter((l) => ["lost", "opted_out"].includes(l.status)).length;

  const scores = leads.map((l) => Number(l.opportunityScore || 0)).filter((n) => !Number.isNaN(n));
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const briefStatus = briefs.reduce((acc, b) => {
    const k = b.status || "unknown";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const totalSales = briefs.reduce((sum, b) => sum + Number(b.sale?.soldPrice || 0), 0);
  const paidSales = briefs.filter((b) => b.sale?.paymentConfirmed).reduce((sum, b) => sum + Number(b.sale?.soldPrice || 0), 0);
  const delivered = briefs.filter((b) => b.deliveredAt).length;

  const sourceCounts = countBy(leads, (l) => l.source || "unknown");
  const strategyCounts = countBy(leads, (l) => (l.salesStrategy || "adaptive").toLowerCase());

  return {
    funnel: { total, candidates, approved, replied, interested, sold, lost },
    avgScore,
    briefs: { total: briefs.length, byStatus: briefStatus, delivered },
    revenue: { total: totalSales, paid: paidSales },
    sources: sourceCounts,
    strategies: strategyCounts
  };
}

function countBy(items, keyFn) {
  return items.reduce((acc, item) => {
    const k = keyFn(item);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
}
