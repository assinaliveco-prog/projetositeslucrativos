import { createHmac } from "node:crypto";

export function signPayload(body, secret) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}
