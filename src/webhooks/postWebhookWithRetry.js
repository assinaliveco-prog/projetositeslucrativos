import { postWebhook } from "./postWebhook.js";
import { appendEvent } from "../storage.js";

const DEFAULT_DELAYS_MS = [1000, 3000, 9000];

export async function postWebhookWithRetry(url, payload, secret = "", options = {}) {
  const delays = options.delays || DEFAULT_DELAYS_MS;
  const idempotencyKey = options.idempotencyKey || "";
  let lastError;
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try {
      const enriched = idempotencyKey ? { ...payload, idempotencyKey } : payload;
      const response = await postWebhook(url, enriched, secret);
      if (attempt > 0) {
        await appendEvent({ type: "webhook_retry_success", url, attempt });
      }
      return response;
    } catch (error) {
      lastError = error;
      const msg = String(error.message || "");
      const is5xx = /Webhook failed: 5\d{2}/.test(msg);
      const isTransport = !msg.startsWith("Webhook failed:");
      if (!(is5xx || isTransport)) {
        throw error;
      }
      if (attempt >= delays.length) break;
      await appendEvent({ type: "webhook_retry", url, attempt, error: msg.slice(0, 200) });
      await delay(delays[attempt] * jitter());
    }
  }
  await appendEvent({ type: "webhook_dead_letter", url, error: lastError?.message?.slice(0, 200), payload: redact(payload) });
  throw lastError;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitter() {
  return 0.85 + Math.random() * 0.3;
}

function redact(payload = {}) {
  const { copy, ...rest } = payload;
  return rest;
}
