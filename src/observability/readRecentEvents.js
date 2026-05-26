import { readFile } from "node:fs/promises";

export async function readRecentEvents(limit = 50) {
  try {
    const raw = await readFile("data/output/events.jsonl", "utf8");
    const lines = raw.trim().split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).reverse().map((line) => {
      try { return JSON.parse(line); } catch { return { type: "parse_error", line }; }
    });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
