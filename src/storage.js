import { appendFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { readCsv, writeCsv } from "./csv.js";
import { LEAD_COLUMNS } from "./types.js";

export async function loadLeadsCsv(filePath) {
  try {
    return await readCsv(filePath);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function saveLeadsCsv(filePath, leads) {
  await writeCsv(filePath, leads, LEAD_COLUMNS);
}

export async function updateLead(filePath, leadId, patch) {
  const leads = await loadLeadsCsv(filePath);
  let found = false;
  const updated = leads.map((lead) => {
    if (lead.id !== leadId) return lead;
    found = true;
    return { ...lead, ...patch };
  });
  if (!found) {
    const error = new Error(`Lead not found: ${leadId}`);
    error.statusCode = 404;
    throw error;
  }
  await saveLeadsCsv(filePath, updated);
  return updated.find((lead) => lead.id === leadId);
}

export async function appendEvent(event, filePath = "data/output/events.jsonl") {
  await mkdir(dirname(filePath), { recursive: true });
  await appendFile(filePath, `${JSON.stringify({ ...event, at: new Date().toISOString() })}\n`, "utf8");
}

export async function saveSiteBrief(brief, dir = "data/output/site-briefs") {
  await mkdir(dir, { recursive: true });
  const filePath = join(dir, `${brief.id}.json`);
  await writeFile(filePath, JSON.stringify(brief, null, 2), "utf8");
  return filePath;
}

export async function readSiteBrief(id, dir = "data/output/site-briefs") {
  const raw = await readFile(join(dir, `${id}.json`), "utf8");
  return JSON.parse(raw);
}

export async function listSiteBriefs(dir = "data/output/site-briefs") {
  await mkdir(dir, { recursive: true });
  const entries = await readdir(dir, { withFileTypes: true });
  const briefs = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const raw = await readFile(join(dir, entry.name), "utf8");
    briefs.push(JSON.parse(raw));
  }
  return briefs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
