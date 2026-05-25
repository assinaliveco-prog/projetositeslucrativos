import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../src/server.js";

test("sale without paymentConfirmed stays awaiting_payment and does not forward", async () => {
  const builderCalls = [];
  const builder = (await import("node:http")).createServer((req, res) => {
    builderCalls.push(req.url);
    res.writeHead(200);
    res.end("{}");
  });
  await new Promise((r) => builder.listen(0, r));

  const server = startServer({
    port: 0,
    webhookSecret: "test-secret",
    siteBuilderWebhookUrl: `http://localhost:${builder.address().port}/build`
  });
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();

  try {
    const sale = await fetch(`http://localhost:${port}/webhooks/sale`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_pay1", businessName: "Pay Test", package: "basic", soldPrice: 999 })
    });
    const body = await sale.json();
    assert.equal(body.status, "awaiting_payment");
    assert.equal(body.forwarded, false);
    assert.equal(builderCalls.length, 0);

    const pay = await fetch(`http://localhost:${port}/webhooks/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ briefId: body.briefId, paymentMethod: "pix", paymentReference: "txn_123" })
    });
    const payBody = await pay.json();
    assert.equal(payBody.status, "pending_review");
    assert.equal(payBody.forwarded, true);
    assert.equal(builderCalls.length, 1);
  } finally {
    await new Promise((r) => server.close(r));
    await new Promise((r) => builder.close(r));
  }
});

test("sale with paymentConfirmed forwards immediately and brief is pending_review", async () => {
  const builderCalls = [];
  const builder = (await import("node:http")).createServer((req, res) => {
    builderCalls.push(req.url);
    res.writeHead(200);
    res.end("{}");
  });
  await new Promise((r) => builder.listen(0, r));

  const server = startServer({
    port: 0,
    webhookSecret: "test-secret",
    siteBuilderWebhookUrl: `http://localhost:${builder.address().port}/build`
  });
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();

  try {
    const sale = await fetch(`http://localhost:${port}/webhooks/sale`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "test-secret" },
      body: JSON.stringify({ leadId: "lead_pay2", businessName: "Paid Already", package: "basic", soldPrice: 1500, paymentConfirmed: true, paymentMethod: "pix", paymentReference: "txn_pre" })
    });
    const body = await sale.json();
    assert.equal(body.status, "pending_review");
    assert.equal(body.forwarded, true);
    assert.equal(builderCalls.length, 1);
  } finally {
    await new Promise((r) => server.close(r));
    await new Promise((r) => builder.close(r));
  }
});
