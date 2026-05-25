import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { startServer } from "../src/server.js";

test("/api/stats aggregates funnel, sources, strategies, revenue", async () => {
  await mkdir("data/output", { recursive: true });
  const csv = [
    "id,businessName,category,city,address,phone,email,website,googleMapsUri,rating,reviewCount,websiteStatus,reputationTier,opportunityScore,reasons,approvedForOutreach,outreachConsent,salesStrategy,source,sourceUrl,capturedAt,status,lastEngagement,lastEngagementAt",
    "lead_a,A,padaria,Curitiba,,11,,,,,,missing,unknown,80,nope,true,true,adaptive,apify,,2026-05-25T00:00:00Z,sold,sold,2026-05-25T01:00:00Z",
    "lead_b,B,padaria,Curitiba,,12,,,,,,missing,unknown,70,nope,true,true,direct,apify,,2026-05-25T00:00:00Z,in_conversation,replied,2026-05-25T02:00:00Z",
    "lead_c,C,padaria,Curitiba,,13,,,,,,present,fair,40,nope,false,false,call,seed_csv,,2026-05-25T00:00:00Z,candidate,,"
  ].join("\n") + "\n";
  await writeFile("data/output/leads.csv", csv, "utf8");

  const server = startServer({ port: 0, webhookSecret: "s" });
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();

  try {
    const stats = await (await fetch(`http://localhost:${port}/api/stats`)).json();
    assert.equal(stats.ok, true);
    assert.equal(stats.funnel.total, 3);
    assert.equal(stats.funnel.approved, 2);
    assert.equal(stats.funnel.sold, 1);
    assert.equal(stats.funnel.replied, 2);
    assert.ok(stats.avgScore > 0);
    assert.equal(stats.sources.apify, 2);
    assert.equal(stats.sources.seed_csv, 1);
    assert.equal(stats.strategies.adaptive, 1);
    assert.equal(stats.strategies.direct, 1);
    assert.equal(stats.strategies.call, 1);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("/api/events returns recent events with newest first", async () => {
  await mkdir("data/output", { recursive: true });
  const lines = [
    { type: "lead_approve", leadId: "lead_a", at: "2026-05-25T00:00:00Z" },
    { type: "outreach_sent", leadId: "lead_a", at: "2026-05-25T00:01:00Z" },
    { type: "sale_received", leadId: "lead_a", briefId: "brief_a", at: "2026-05-25T00:02:00Z" }
  ].map((e) => JSON.stringify(e)).join("\n") + "\n";
  await writeFile("data/output/events.jsonl", lines, "utf8");

  const server = startServer({ port: 0, webhookSecret: "s" });
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();

  try {
    const r = await (await fetch(`http://localhost:${port}/api/events?limit=10`)).json();
    assert.equal(r.ok, true);
    assert.equal(r.events.length, 3);
    assert.equal(r.events[0].type, "sale_received");
    assert.equal(r.events[2].type, "lead_approve");
  } finally {
    await new Promise((r) => server.close(r));
  }
});
