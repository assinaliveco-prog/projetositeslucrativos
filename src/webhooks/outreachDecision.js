export function outreachDecision(lead, options) {
  if (String(lead.approvedForOutreach).toLowerCase() !== "true") {
    return { ok: false, reason: "not approved for outreach" };
  }
  if (Number(lead.opportunityScore ?? 0) < Number(options.minOpportunityScore ?? 60)) {
    return { ok: false, reason: "below opportunity threshold" };
  }
  const hasConsent = String(lead.outreachConsent).toLowerCase() === "true";
  if (!hasConsent && !options.allowManualOutreach) {
    return { ok: false, reason: "missing consent/manual outreach override" };
  }
  return { ok: true };
}
