import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { startServer } from "../src/server.js";

test("WA status webhook updates lead status and engagement", async () => {
  await mkdir("data/output", { recursive: true });
  const leadsCsv = [
    "id,businessName,category,city,address,phone,email,website,googleMapsUri,rating,reviewCount,websiteStatus,reputationTier,opportunityScore,reasons,approvedForOutreach,outreachConsent,salesStrategy,source,sourceUrl,capturedAt,status,lastEngagement,lastEngagementAt",
    "lead_wa1,Padaria Teste,padaria,Curitiba,,11999990000,,,,,,missing,unknown,80,no website,true,true,adaptive,seed,,2026-05-25T00:00:00Z,candidate,,"
  ].join("\n") + "\n";
  await writeFile("data/output/leads.csv", leadsCsv, "utf8");

  const server = startServer({ port: 0, webhookSecret: "test-secret" });
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();

  try {
    const replied = await fetch(`http://localhost:${port}/webhooks/wa-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_wa1", status: "replied" })
    });
    assert.equal(replied.status, 200);
    const repliedBody = await replied.json();
    assert.equal(repliedBody.ok, true);
    assert.equal(repliedBody.status, "in_conversation");
    assert.equal(repliedBody.lastEngagement, "replied");

    const optedOut = await fetch(`http://localhost:${port}/webhooks/wa-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_wa1", status: "opted_out" })
    });
    assert.equal((await optedOut.json()).status, "opted_out");

    const unknown = await fetch(`http://localhost:${port}/webhooks/wa-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_wa1", status: "marciano" })
    });
    assert.equal(unknown.status, 400);

    const missing = await fetch(`http://localhost:${port}/webhooks/wa-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "ghost", status: "replied" })
    });
    assert.equal(missing.status, 400);

    const unauth = await fetch(`http://localhost:${port}/webhooks/wa-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId: "lead_wa1", status: "replied" })
    });
    assert.equal(unauth.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm("data/output/leads.csv", { force: true });
  }
});
