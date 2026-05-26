const state = {
  leads: [],
  briefs: [],
  stats: null,
  events: [],
  filter: "all",
  tab: "dashboard",
  pollMs: 5000,
  pollHandle: null,
  prevLeadIds: new Set(),
  prevBriefIds: new Set()
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
  leadRows: $("#leadRows"),
  runLog: $("#runLog"),
  leadFilter: $("#leadFilter"),
  kpiLeads: $("#kpiLeads"),
  kpiCandidates: $("#kpiCandidates"),
  kpiAvgScore: $("#kpiAvgScore"),
  kpiSold: $("#kpiSold"),
  kpiSoldDelta: $("#kpiSoldDelta"),
  kpiRevenue: $("#kpiRevenue"),
  kpiRevenueSub: $("#kpiRevenueSub"),
  kpiRevenuePending: $("#kpiRevenuePending"),
  navLeadCount: $("#navLeadCount"),
  navBriefCount: $("#navBriefCount"),
  funnel: $("#funnelView"),
  sourcesBars: $("#sourcesBars"),
  strategiesBars: $("#strategiesBars"),
  timeline: $("#timeline"),
  eventsCount: $("#eventsCount"),
  pageTitle: $("#pageTitle"),
  toast: $("#toast"),
  themeToggle: $("#themeToggle"),
  copyEventsBtn: $("#copyEventsBtn"),
  laneAwaitingPayment: $("#laneAwaitingPayment"),
  lanePendingReview: $("#lanePendingReview"),
  laneBuiltPending: $("#laneBuiltPending"),
  laneApproved: $("#laneApproved"),
  laneDelivered: $("#laneDelivered")
};

const TAB_TITLES = {
  dashboard: "Painel",
  leads: "Leads",
  briefs: "Briefs de site",
  pitch: "Pitch da campanha",
  events: "Eventos",
  settings: "Configuração"
};

const PITCH_FIELDS = ["name", "offer", "package", "price", "paymentTerms", "tone", "cta", "restrictions", "audience", "signature"];

initTheme();
bindUI();
bindPitchUI();
await refresh();
await loadPitchIntoForm();
startPolling();

function bindUI() {
  $$(".nav a").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab(a.dataset.tab);
    });
  });
  $("#collectBtn").addEventListener("click", async () => {
    const r = await api("/api/collect", { method: "POST" });
    toast(`Coletados ${r.count} leads`, "success");
    log(r);
    await refresh();
  });
  $("#dryRunBtn").addEventListener("click", async () => {
    const r = await api("/api/dispatch/dry-run", { method: "POST" });
    toast(`Dry-run: ${r.results?.length || 0} processados`, "success");
    log(r);
    await refresh();
  });
  els.leadFilter.addEventListener("change", () => {
    state.filter = els.leadFilter.value;
    renderLeads();
  });
  els.themeToggle.addEventListener("click", toggleTheme);
  els.copyEventsBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(JSON.stringify(state.events, null, 2));
    toast("Eventos copiados", "success");
  });
}

function bindPitchUI() {
  const saveBtn = $("#pitchSaveBtn");
  const previewBtn = $("#pitchPreviewBtn");
  const templateBtn = $("#pitchTemplateBtn");
  if (!saveBtn) return;
  saveBtn.addEventListener("click", savePitch);
  previewBtn.addEventListener("click", () => previewPitch(false));
  templateBtn.addEventListener("click", () => previewPitch(true));
}

async function loadPitchIntoForm() {
  try {
    const r = await api("/api/campaign");
    fillPitchForm(r.campaign);
  } catch (err) {
    toast(`Falha load campanha: ${err.message}`, "error");
  }
}

function fillPitchForm(campaign) {
  const map = {
    name: "#pitchName",
    offer: "#pitchOffer",
    package: "#pitchPackage",
    price: "#pitchPrice",
    paymentTerms: "#pitchPayment",
    tone: "#pitchTone",
    cta: "#pitchCta",
    restrictions: "#pitchRestrictions",
    audience: "#pitchAudience",
    signature: "#pitchSignature"
  };
  for (const [field, sel] of Object.entries(map)) {
    const el = $(sel);
    if (el) el.value = campaign[field] ?? "";
  }
  if (campaign.updatedAt) $("#pitchSavedAt").textContent = `salvo ${new Date(campaign.updatedAt).toLocaleString("pt-BR")}`;
}

function readPitchForm() {
  return {
    name: $("#pitchName").value,
    offer: $("#pitchOffer").value,
    package: $("#pitchPackage").value,
    price: $("#pitchPrice").value,
    paymentTerms: $("#pitchPayment").value,
    tone: $("#pitchTone").value,
    cta: $("#pitchCta").value,
    restrictions: $("#pitchRestrictions").value,
    audience: $("#pitchAudience").value,
    signature: $("#pitchSignature").value
  };
}

async function savePitch() {
  try {
    const r = await api("/api/campaign", { method: "POST", body: JSON.stringify(readPitchForm()) });
    fillPitchForm(r.campaign);
    toast("Campanha salva", "success");
  } catch (err) {
    toast(`Erro salvar: ${err.message}`, "error");
  }
}

async function previewPitch(forceTemplate) {
  $("#previewMessage").textContent = "Gerando...";
  $("#previewSource").textContent = "...";
  $("#previewVariant").textContent = "...";
  try {
    const r = await api("/api/campaign/preview", {
      method: "POST",
      body: JSON.stringify({ campaign: readPitchForm(), forceTemplate })
    });
    $("#previewMessage").textContent = r.copy.whatsappOpener || "(vazio)";
    $("#previewSource").textContent = r.copy.source;
    $("#previewVariant").textContent = r.copy.variant;
    $("#previewFollowup").textContent = r.copy.followUp || "—";
    $("#previewVoicemail").textContent = r.copy.voicemail || "—";
    if (r.copy.error) toast(`IA erro: ${r.copy.error}`, "error");
  } catch (err) {
    $("#previewMessage").textContent = `Erro: ${err.message}`;
    toast(err.message, "error");
  }
}

function initTheme() {
  const saved = localStorage.getItem("ls-theme") || "dark";
  document.body.dataset.theme = saved;
}
function toggleTheme() {
  const next = document.body.dataset.theme === "dark" ? "light" : "dark";
  document.body.dataset.theme = next;
  localStorage.setItem("ls-theme", next);
}

function switchTab(tab) {
  state.tab = tab;
  $$(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
  $$(".tab").forEach((t) => t.classList.toggle("hidden", t.dataset.tab !== tab));
  els.pageTitle.textContent = TAB_TITLES[tab] || tab;
}

function startPolling() {
  if (state.pollHandle) clearInterval(state.pollHandle);
  state.pollHandle = setInterval(() => refresh().catch(() => {}), state.pollMs);
}

async function refresh() {
  try {
    const [leads, briefs, stats, events] = await Promise.all([
      api("/api/leads"),
      api("/api/site-briefs"),
      api("/api/stats"),
      api("/api/events?limit=60")
    ]);
    state.leads = leads.leads ?? [];
    state.briefs = briefs.briefs ?? [];
    state.stats = stats;
    state.events = events.events ?? [];
    render();
  } catch (err) {
    toast(`Erro: ${err.message}`, "error");
  }
}

function render() {
  renderKpis();
  renderFunnel();
  renderBars();
  renderTimeline();
  renderLeads();
  renderKanban();
  renderLog();
  els.navLeadCount.textContent = state.leads.length;
  els.navBriefCount.textContent = state.briefs.length;
}

function renderKpis() {
  const s = state.stats || {};
  const f = s.funnel || {};
  const r = s.revenue || {};
  els.kpiLeads.textContent = f.total ?? 0;
  els.kpiCandidates.textContent = f.candidates ?? 0;
  els.kpiAvgScore.textContent = s.avgScore ?? 0;
  els.kpiSold.textContent = f.sold ?? 0;
  els.kpiSoldDelta.textContent = `${f.sold ?? 0}/${f.approved ?? 0} aprovados`;
  els.kpiRevenue.textContent = brl(r.paid ?? 0);
  els.kpiRevenuePending.textContent = brl((r.total ?? 0) - (r.paid ?? 0));
}

function renderFunnel() {
  const f = state.stats?.funnel;
  if (!f) { els.funnel.innerHTML = ""; return; }
  const steps = [
    { label: "Leads coletados", value: f.total },
    { label: "Candidatos qualificados", value: f.candidates },
    { label: "Aprovados outreach", value: f.approved },
    { label: "Em conversa", value: f.replied },
    { label: "Vendas fechadas", value: f.sold }
  ];
  const max = Math.max(1, ...steps.map((s) => s.value));
  els.funnel.innerHTML = steps.map((s) => {
    const pct = Math.round((s.value / max) * 100);
    return `
      <div class="funnel-step">
        <div class="fill" style="width: ${Math.max(pct, 6)}%">${escapeHtml(s.label)}</div>
        <div class="label">${s.value}</div>
      </div>`;
  }).join("");
}

function renderBars() {
  const sources = state.stats?.sources || {};
  const strategies = state.stats?.strategies || {};
  els.sourcesBars.innerHTML = `<h3 style="margin-bottom: 8px">Fontes</h3>${barsFor(sources)}`;
  els.strategiesBars.innerHTML = `<h3 style="margin-bottom: 8px">Estratégia</h3>${barsFor(strategies)}`;
}

function barsFor(obj) {
  const entries = Object.entries(obj);
  if (entries.length === 0) return `<div class="empty-lane">Sem dados</div>`;
  const total = entries.reduce((a, [, v]) => a + v, 0);
  return entries.map(([k, v]) => {
    const pct = total ? Math.round((v / total) * 100) : 0;
    return `
      <div class="bar-row">
        <span class="bar-label">${escapeHtml(k)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span class="bar-count">${v}</span>
      </div>`;
  }).join("");
}

function renderTimeline() {
  const evts = state.events.slice(0, 50);
  els.eventsCount.textContent = `${state.events.length} eventos`;
  if (evts.length === 0) {
    els.timeline.innerHTML = `<div class="empty-lane">Sem atividade ainda. Rode "Coletar leads" para começar.</div>`;
    return;
  }
  els.timeline.innerHTML = evts.map((e) => {
    const cls = classifyEvent(e.type);
    return `
      <div class="timeline-item ${cls}">
        <span class="when">${formatTime(e.at)}</span>
        <span class="dot"></span>
        <div class="body">
          <strong>${escapeHtml(humanizeEvent(e.type))}</strong>
          <small>${escapeHtml(eventDetail(e))}</small>
        </div>
      </div>`;
  }).join("");
}

function classifyEvent(type) {
  if (!type) return "";
  if (["sale_received", "payment_confirmed", "site_delivered", "wa_status"].includes(type)) return "good";
  if (["outreach_skipped", "outreach_failed"].includes(type)) return "warn";
  if (["lead_reject"].includes(type)) return "bad";
  return "";
}
function humanizeEvent(t) {
  return ({
    sale_received: "Venda recebida",
    payment_confirmed: "Pagamento confirmado",
    site_built_local: "Site construído (local)",
    site_builder_forwarded: "Brief enviado ao builder",
    site_brief_approved: "Brief aprovado",
    site_delivered: "Site entregue ao cliente",
    outreach_sent: "Outreach enviado",
    outreach_dry_run: "Dry-run",
    outreach_skipped: "Outreach pulado",
    outreach_failed: "Outreach falhou",
    wa_status: "Status WhatsApp",
    lead_approve: "Lead aprovado",
    lead_reject: "Lead rejeitado"
  })[t] || t;
}
function eventDetail(e) {
  const parts = [];
  if (e.leadId) parts.push(`lead ${e.leadId}`);
  if (e.briefId) parts.push(`brief ${e.briefId.slice(0, 24)}…`);
  if (e.status) parts.push(`status ${e.status}`);
  if (e.reason) parts.push(`motivo: ${e.reason}`);
  return parts.join(" · ");
}
function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function renderLeads() {
  const leads = state.leads.filter((lead) => {
    if (state.filter === "candidate") return lead.status === "candidate";
    if (state.filter === "approved") return bool(lead.approvedForOutreach);
    if (state.filter === "in_conversation") return ["in_conversation", "outreach_read", "outreach_replied"].includes(lead.status);
    if (state.filter === "sold") return lead.status === "sold";
    if (state.filter === "rejected") return lead.status === "rejected";
    return true;
  });

  if (leads.length === 0) {
    els.leadRows.innerHTML = `<tr><td colspan="9"><div class="empty-lane">Nenhum lead encontrado para esse filtro.</div></td></tr>`;
    return;
  }

  els.leadRows.innerHTML = leads.map((lead) => `
    <tr>
      <td>
        <strong>${escapeHtml(lead.businessName)}</strong>
        <small>${escapeHtml(lead.category)}${lead.reasons ? ` · ${escapeHtml(lead.reasons)}` : ""}</small>
      </td>
      <td>${escapeHtml(lead.city)}</td>
      <td>${websitePill(lead)}</td>
      <td><span class="pill">${escapeHtml(lead.reputationTier)}</span></td>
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

  els.leadRows.querySelectorAll("button[data-action]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.id;
      const action = button.dataset.action;
      const result = await api(`/api/leads/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ consent: action === "approve" })
      });
      toast(`Lead ${action === "approve" ? "aprovado" : "rejeitado"}`, "success");
      log(result);
      await refresh();
    });
  });
}

function renderKanban() {
  const lanes = {
    awaiting_payment: [],
    pending_review: [],
    built_pending_approval: [],
    approved: [],
    delivered: []
  };
  for (const b of state.briefs) {
    const key = b.deliveredAt ? "delivered" : (lanes[b.status] ? b.status : "pending_review");
    if (!lanes[key]) lanes[key] = [];
    lanes[key].push(b);
  }

  renderLane(els.laneAwaitingPayment, lanes.awaiting_payment);
  renderLane(els.lanePendingReview, lanes.pending_review);
  renderLane(els.laneBuiltPending, lanes.built_pending_approval);
  renderLane(els.laneApproved, lanes.approved);
  renderLane(els.laneDelivered, lanes.delivered);
}

function renderLane(container, briefs) {
  if (briefs.length === 0) {
    container.innerHTML = `<div class="empty-lane">Vazio</div>`;
    return;
  }
  container.innerHTML = briefs.map((b) => {
    const paid = b.sale?.paymentConfirmed;
    const built = b.siteUrl || b.previewUrl;
    const localPreview = built ? toLocalPreview(b.siteUrl || b.previewUrl, b.id) : "";
    return `
      <div class="brief-card">
        <div class="title">${escapeHtml(b.business?.name ?? b.id)}</div>
        <div class="meta">
          <span class="pill ${paid ? "good" : "warn"}">${paid ? "pago" : "aguarda pgto"}</span>
          <span class="pill">${escapeHtml(b.sale?.package ?? "—")}</span>
          ${b.sale?.soldPrice ? `<span class="pill accent"><strong>${brl(b.sale.soldPrice)}</strong></span>` : ""}
          ${b.deliveredAt ? `<span class="pill good">entregue</span>` : ""}
        </div>
        ${localPreview ? `<a class="preview" href="${escapeHtml(localPreview)}" target="_blank" rel="noopener">↗ Abrir preview</a>` : ""}
        <div class="row-actions">
          ${paid && !built ? `<button type="button" data-build="${b.id}">Gerar site</button>` : ""}
          ${b.status === "pending_review" || b.status === "built_pending_approval" ? `<button type="button" class="ghost" data-approve="${b.id}">Aprovar</button>` : ""}
        </div>
      </div>`;
  }).join("");

  container.querySelectorAll("button[data-approve]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = await api(`/api/site-briefs/${btn.dataset.approve}/approve`, {
        method: "POST",
        body: JSON.stringify({ reviewer: "LO" })
      });
      toast(r.delivery?.delivered ? "Aprovado + entregue ao cliente" : "Brief aprovado", "success");
      log(r);
      await refresh();
    });
  });
  container.querySelectorAll("button[data-build]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = await api(`/api/site-briefs/${btn.dataset.build}/build`, { method: "POST" });
      toast("Site gerado", "success");
      log(r);
      await refresh();
    });
  });
}

function renderLog() {
  if (state.events.length === 0) {
    els.runLog.textContent = "Sem eventos ainda.";
    return;
  }
  els.runLog.textContent = JSON.stringify(state.events.slice(0, 30), null, 2);
}

function toLocalPreview(siteUrl, briefId) {
  if (siteUrl && siteUrl.startsWith("http")) return siteUrl;
  return `/sites/${briefId}/index.html`;
}

function websitePill(lead) {
  const missing = lead.websiteStatus === "missing";
  return `<span class="pill ${missing ? "warn" : ""}">${missing ? "sem site" : "tem site"}</span>`;
}

function strategyPill(lead) {
  const strat = String(lead.salesStrategy || "adaptive").toLowerCase();
  const cls = strat === "direct" ? "accent" : strat === "call" ? "warn" : "info";
  return `<span class="pill ${cls}">${escapeHtml(strat)}</span>`;
}

function statusPill(lead) {
  const map = {
    rejected: ["bad", "rejeitado"],
    sold: ["good", "vendido"],
    lost: ["bad", "perdido"],
    opted_out: ["bad", "opt-out"],
    call_scheduled: ["info", "call marcada"],
    in_conversation: ["accent", "em conversa"],
    outreach_replied: ["accent", "respondeu"],
    outreach_read: ["info", "lido"],
    outreach_delivered: ["info", "entregue"],
    outreach_sent: ["info", "enviado"],
    outreach_failed: ["bad", "falhou"],
    review_low_score: ["warn", "score baixo"],
    candidate: ["", "candidato"],
    approved_for_outreach: ["good", "aprovado"]
  };
  const [cls, label] = map[lead.status] || (bool(lead.approvedForOutreach) ? ["good", "aprovado"] : ["", lead.status || "—"]);
  return `<span class="pill ${cls}">${escapeHtml(label)}</span>`;
}

function engagementCell(lead) {
  if (!lead.lastEngagement) return `<span class="pill">—</span>`;
  const when = lead.lastEngagementAt ? new Date(lead.lastEngagementAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
  const cls = ["sold", "call_scheduled"].includes(lead.lastEngagement) ? "good" :
              ["lost", "opted_out", "failed"].includes(lead.lastEngagement) ? "bad" :
              ["replied"].includes(lead.lastEngagement) ? "accent" :
              ["read", "delivered"].includes(lead.lastEngagement) ? "info" : "warn";
  return `<span class="pill ${cls}">${escapeHtml(lead.lastEngagement)}</span><div><small style="color:var(--muted);font-size:11px">${escapeHtml(when)}</small></div>`;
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
  // already shown in events tab
}

function toast(msg, kind = "") {
  els.toast.textContent = msg;
  els.toast.className = `toast ${kind}`;
  els.toast.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => els.toast.classList.add("hidden"), 3500);
}

function bool(value) {
  return String(value).toLowerCase() === "true" || value === true;
}

function brl(value) {
  const n = Number(value || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}
