import { appendEvent, updateLead } from "../storage.js";
import { WA_STATUS_EVENTS } from "../types.js";
import { mapStatusToLeadStatus } from "./mapStatusToLeadStatus.js";

export async function applyWaStatus(event) {
  if (!event || !event.leadId || !event.status) {
    return { ok: false, error: "leadId and status required" };
  }
  const status = String(event.status).toLowerCase();
  if (!WA_STATUS_EVENTS.includes(status)) {
    return { ok: false, error: `unknown status: ${status}. allowed: ${WA_STATUS_EVENTS.join(",")}` };
  }
  try {
    const lead = await updateLead("data/output/leads.csv", event.leadId, {
      status: mapStatusToLeadStatus(status),
      lastEngagement: status,
      lastEngagementAt: new Date().toISOString()
    });
    await appendEvent({ type: "wa_status", leadId: event.leadId, status, meta: event.meta || null });
    return { ok: true, leadId: lead.id, status: lead.status, lastEngagement: lead.lastEngagement };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}
