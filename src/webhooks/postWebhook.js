import { signPayload } from "./signPayload.js";

export async function postWebhook(url, payload, secret = "") {
  const body = JSON.stringify(payload);
  const headers = { "Content-Type": "application/json" };
  if (secret) {
    headers["x-webhook-secret"] = secret;
    headers["x-automation-signature"] = signPayload(body, secret);
  }
  const response = await fetch(url, { method: "POST", headers, body });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Webhook failed: ${response.status} ${text}`);
  }
  return response;
}
