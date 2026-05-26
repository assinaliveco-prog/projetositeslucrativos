export function normalizeStrategy(value) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "direct" || v === "call" || v === "adaptive") return v;
  return "adaptive";
}

export function strategyHint(strategy) {
  if (strategy === "direct") return "Go straight for the close. Skip discovery call unless lead asks for it.";
  if (strategy === "call") return "Always schedule a call before closing.";
  return "Try direct close first. Only schedule a call if the lead shows hesitation, distrust, price objection, or asks to speak with a human.";
}
