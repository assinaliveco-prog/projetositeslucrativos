export function mapStatusToLeadStatus(waStatus) {
  switch (waStatus) {
    case "sent": return "outreach_sent";
    case "delivered": return "outreach_delivered";
    case "read": return "outreach_read";
    case "replied": return "in_conversation";
    case "interest": return "interested";
    case "call_scheduled": return "call_scheduled";
    case "sold": return "sold";
    case "lost": return "lost";
    case "opted_out": return "opted_out";
    case "failed": return "outreach_failed";
    default: return waStatus;
  }
}
