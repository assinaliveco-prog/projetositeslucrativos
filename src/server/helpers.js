import { readFile } from "node:fs/promises";
import { extname } from "node:path";

export function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload, null, 2));
}

export async function sendStatic(res, filePath) {
  const safePath = filePath.replace(/^[/\\]+/, "");
  if (safePath.includes("..")) {
    return sendJson(res, 400, { ok: false, error: "invalid_path" });
  }
  const raw = await readFile(safePath);
  res.writeHead(200, { "Content-Type": contentType(safePath) });
  res.end(raw);
}

export function contentType(filePath) {
  const ext = extname(filePath);
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".js") return "text/javascript; charset=utf-8";
  if (ext === ".json") return "application/json; charset=utf-8";
  return "application/octet-stream";
}

export async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8") || "{}";
  return JSON.parse(raw);
}

export function assertAuthorized(req, secret) {
  if (!secret) return;
  const provided = req.headers["x-webhook-secret"] || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (provided !== secret) {
    const error = new Error("unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

export function assertDashboardAuth(req, dashboardToken) {
  if (!dashboardToken) return;
  const provided = req.headers["x-dashboard-token"]
    || req.headers.authorization?.replace(/^Bearer\s+/i, "")
    || parseCookie(req.headers.cookie || "")["dashboard_token"];
  if (provided !== dashboardToken) {
    const error = new Error("unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

function parseCookie(raw) {
  const out = {};
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
