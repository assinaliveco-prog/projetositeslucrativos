import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../src/server.js";

test("serves dashboard and core APIs", async () => {
  const server = startServer({ port: 0, webhookSecret: "test-secret", siteBuilderWebhookUrl: "" });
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
        soldPrice: 1200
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

function once(emitter, event) {
  return new Promise((resolve) => emitter.once(event, resolve));
}
