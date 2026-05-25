import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../src/server.js";

test("serves dashboard and core APIs", async () => {
  const server = startServer({ port: 0, webhookSecret: "test-secret", siteBuilderWebhookUrl: "", autoBuildSite: false });
  await once(server, "listening");
  const { port } = server.address();

  try {
    const home = await fetch(`http://localhost:${port}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Pipeline de venda de sites/);

    const leads = await fetch(`http://localhost:${port}/api/leads`);
    assert.equal(leads.status, 200);

    const sale = await fetch(`http://localhost:${port}/webhooks/sale`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": "test-secret"
      },
      body: JSON.stringify({
        leadId: "lead_test",
        businessName: "Teste Local",
        package: "basic",
        soldPrice: 1200,
        paymentConfirmed: true
      })
    });
    assert.equal(sale.status, 201);
    const salePayload = await sale.json();
    assert.equal(salePayload.status, "pending_review");

    const approve = await fetch(`http://localhost:${port}/api/site-briefs/${salePayload.briefId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewer: "test" })
    });
    assert.equal(approve.status, 200);
    assert.equal((await approve.json()).status, "approved");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("auto-delivers built site to client webhook only after approval", async () => {
  const calls = [];
  const clientServer = (await import("node:http")).createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      calls.push({ url: req.url, body: Buffer.concat(chunks).toString("utf8") });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise((resolve) => clientServer.listen(0, resolve));
  const clientPort = clientServer.address().port;

  const server = startServer({
    port: 0,
    webhookSecret: "test-secret",
    siteBuilderWebhookUrl: "",
    clientDeliveryWebhookUrl: `http://localhost:${clientPort}/deliver`,
    autoDeliverSite: true,
    autoBuildSite: false
  });
  await once(server, "listening");
  const { port } = server.address();

  try {
    const sale = await fetch(`http://localhost:${port}/webhooks/sale`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_auto", businessName: "AutoDeliver Ltda", package: "basic", soldPrice: 1500, paymentConfirmed: true })
    });
    const { briefId } = await sale.json();

    const builtBefore = await fetch(`http://localhost:${port}/webhooks/site-built`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ briefId, siteUrl: "https://built.example" })
    });
    const builtBeforeBody = await builtBefore.json();
    assert.equal(builtBeforeBody.delivery.skipped, true, "should not deliver before approval");
    assert.equal(calls.length, 0);

    const approveRes = await fetch(`http://localhost:${port}/api/site-briefs/${briefId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewer: "test" })
    });
    const approveBody = await approveRes.json();
    assert.equal(approveBody.delivery.delivered, true, "should deliver at approval when site already built");
    assert.equal(approveBody.status, "delivered");
    assert.equal(calls.length, 1);
    assert.match(calls[0].body, /"event":"site.deliver"/);
    assert.match(calls[0].body, /"siteUrl":"https:\/\/built\.example"/);

    const builtAgain = await fetch(`http://localhost:${port}/webhooks/site-built`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ briefId, siteUrl: "https://built.example" })
    });
    const builtAgainBody = await builtAgain.json();
    assert.equal(builtAgainBody.delivery.reason, "already_delivered");
    assert.equal(calls.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => clientServer.close(resolve));
  }
});

function once(emitter, event) {
  return new Promise((resolve) => emitter.once(event, resolve));
}
