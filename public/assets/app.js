const state = {
  leads: [],
  briefs: [],
  filter: "all"
};

const els = {
  leadRows: document.querySelector("#leadRows"),
  briefList: document.querySelector("#briefList"),
  runLog: document.querySelector("#runLog"),
  leadFilter: document.querySelector("#leadFilter"),
  leadCount: document.querySelector("#leadCount"),
  candidateCount: document.querySelector("#candidateCount"),
  approvedCount: document.querySelector("#approvedCount"),
  briefCount: document.querySelector("#briefCount")
};

document.querySelector("#collectBtn").addEventListener("click", async () => {
  const result = await api("/api/collect", { method: "POST" });
  log(result);
  await refresh();
});

document.querySelector("#dryRunBtn").addEventListener("click", async () => {
  const result = await api("/api/dispatch/dry-run", { method: "POST" });
  log(result);
});

els.leadFilter.addEventListener("change", () => {
  state.filter = els.leadFilter.value;
  renderLeads();
});

await refresh();

async function refresh() {
  const [leads, briefs] = await Promise.all([
    api("/api/leads"),
    api("/api/site-briefs")
  ]);
  state.leads = leads.leads ?? [];
  state.briefs = briefs.briefs ?? [];
  render();
}

function render() {
  els.leadCount.textContent = state.leads.length;
  els.candidateCount.textContent = state.leads.filter((lead) => lead.status === "candidate").length;
  els.approvedCount.textContent = state.leads.filter((lead) => bool(lead.approvedForOutreach)).length;
  els.briefCount.textContent = state.briefs.length;
  renderLeads();
  renderBriefs();
}

function renderLeads() {
  const leads = state.leads.filter((lead) => {
    if (state.filter === "candidate") return lead.status === "candidate";
    if (state.filter === "approved") return bool(lead.approvedForOutreach);
    if (state.filter === "rejected") return lead.status === "rejected";
    return true;
  });

  els.leadRows.innerHTML = leads.map((lead) => `
    <tr>
      <td>
        <strong>${escapeHtml(lead.businessName)}</strong><br>
        <small>${escapeHtml(lead.category)} · ${escapeHtml(lead.reasons)}</small>
      </td>
      <td>${escapeHtml(lead.city)}</td>
      <td>${websitePill(lead)}</td>
      <td>${escapeHtml(lead.reputationTier)}</td>
      <td class="score">${escapeHtml(lead.opportunityScore)}</td>
      <td>${strategyPill(lead)}</td>
      <td>${statusPill(lead)}</td>
      <td>${engagementCell(lead)}</td>
      <td>
        <div class="row-actions">
          <button type="button" data-action="approve" data-id="${lead.id}">Aprovar</button>
          <button type="button" class="danger" data-action="reject" data-id="${lead.id}">Rejeitar</button>
        </div>
      </td>
    </tr>
  `).join("");

  els.leadRows.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.id;
      const action = button.dataset.action;
      const result = await api(`/api/leads/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ consent: action === "approve" })
      });
      log(result);
      await refresh();
    });
  });
}

function renderBriefs() {
  if (state.briefs.length === 0) {
    els.briefList.innerHTML = `<div class="brief"><strong>Nenhum brief ainda</strong><p>Quando o bot vender, o webhook cria o brief aqui.</p></div>`;
    return;
  }

  els.briefList.innerHTML = state.briefs.map((brief) => {
    const paid = brief.sale?.paymentConfirmed;
    const builtUrl = brief.siteUrl || brief.previewUrl || "";
    const localPreview = builtUrl ? toLocalPreview(builtUrl, brief.id) : "";
    return `
    <div class="brief">
      <strong>${escapeHtml(brief.business?.name ?? brief.id)}</strong>
      <p>
        <span class="pill ${paid ? "" : "warn"}">${paid ? "pago" : "aguardando pgto"}</span>
        <span class="pill">${escapeHtml(brief.status)}</span>
        <span class="pill">${escapeHtml(brief.sale?.package ?? "")} ${escapeHtml(brief.sale?.soldPrice ?? "")}</span>
        ${brief.deliveredAt ? `<span class="pill">entregue</span>` : ""}
      </p>
      <p>${escapeHtml(brief.siteDirection?.goal ?? "")}</p>
      ${localPreview ? `<p><a href="${escapeHtml(localPreview)}" target="_blank" rel="noopener">Abrir preview do site</a></p>` : ""}
      <div class="row-actions">
        ${paid && !builtUrl ? `<button type="button" data-build="${brief.id}">Gerar site</button>` : ""}
        ${brief.status === "pending_review" || brief.status === "built_pending_approval" ? `<button type="button" class="ghost" data-approve="${brief.id}">Aprovar brief</button>` : ""}
      </div>
    </div>`;
  }).join("");

  els.briefList.querySelectorAll("button[data-approve]").forEach((button) => {
    button.addEventListener("click", async () => {
      const result = await api(`/api/site-briefs/${button.dataset.approve}/approve`, {
        method: "POST",
        body: JSON.stringify({ reviewer: "LO" })
      });
      log(result);
      await refresh();
    });
  });

  els.briefList.querySelectorAll("button[data-build]").forEach((button) => {
    button.addEventListener("click", async () => {
      const result = await api(`/api/site-briefs/${button.dataset.build}/build`, { method: "POST" });
      log(result);
      await refresh();
    });
  });
}

function toLocalPreview(siteUrl, briefId) {
  if (siteUrl && siteUrl.startsWith("http")) return siteUrl;
  return `/sites/${briefId}/index.html`;
}

function strategyPill(lead) {
  const strat = String(lead.salesStrategy || "adaptive").toLowerCase();
  return `<span class="pill ${strat === "direct" ? "" : strat === "call" ? "warn" : ""}">${escapeHtml(strat)}</span>`;
}

function engagementCell(lead) {
  if (!lead.lastEngagement) return `<span class="pill">—</span>`;
  const when = lead.lastEngagementAt ? new Date(lead.lastEngagementAt).toLocaleString("pt-BR") : "";
  const cls = ["sold", "call_scheduled"].includes(lead.lastEngagement) ? "" :
              ["lost", "opted_out", "failed"].includes(lead.lastEngagement) ? "bad" :
              ["replied", "read"].includes(lead.lastEngagement) ? "" : "warn";
  return `<span class="pill ${cls}">${escapeHtml(lead.lastEngagement)}</span><br><small>${escapeHtml(when)}</small>`;
}

function websitePill(lead) {
  const missing = lead.websiteStatus === "missing";
  const label = missing ? "sem site" : "tem site";
  return `<span class="pill ${missing ? "warn" : ""}">${label}</span>`;
}

function statusPill(lead) {
  if (lead.status === "rejected") return `<span class="pill bad">rejeitado</span>`;
  if (bool(lead.approvedForOutreach)) return `<span class="pill">aprovado</span>`;
  if (lead.status === "review_low_score") return `<span class="pill warn">score baixo</span>`;
  return `<span class="pill">candidato</span>`;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

function log(payload) {
  els.runLog.textContent = JSON.stringify(payload, null, 2);
}

function bool(value) {
  return String(value).toLowerCase() === "true" || value === true;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}
