# Projeto Sites Lucrativos — Lead Studio

Sistema que coleta empresas locais, qualifica, dispara para um bot de vendas WhatsApp, gera site automático no interesse do lead, entrega oficialmente quando aprovado e pago.

> **Para o dev do bot:** vai direto para [Integração Bot](#integração-bot) abaixo. Toda a especificação de webhooks, payloads e fluxo está pronta.

---

## Visão geral

```
Lead Studio (este repo)                      Sharkbot (seu repo)
─────────────────────────                    ────────────────────
Apify scrape → score                                  │
       → leads.csv                                    │
       → POST /lead-studio/leads ───────────────────► │
                                                      │ bot conversa WA
                                                      │
       ◄── POST /webhooks/wa-status ─────────────────│ (sent/read/replied)
                                                      │
       ◄── POST /webhooks/interest ──────────────────│ (interesse detectado)
       → gera site demo automático                    │
       → retorna siteUrl ───────────────────────────► │ envia URL pro lead
                                                      │
       ◄── POST /webhooks/sale ──────────────────────│ (lead aceitou)
       ◄── POST /webhooks/payment ───────────────────│ (PIX confirmado)
       → owner aprova no painel
       → POST /lead-studio/site-deliver ────────────► │ envia site ao cliente
                                                      ▼
                                                  Cliente recebe WA com link
```

Resumo: tudo automático **exceto** a aprovação humana do site antes da entrega final.

---

## Stack

- Node 20+ (sem framework, apenas `http` nativo + `fetch`)
- HTML/CSS/JS vanilla no dashboard (sem build)
- Persistência em CSV/JSON files (escala até ~10k leads)
- LLM via Anthropic API (ou proxy compatível como AIBee) — opcional

---

## Setup rápido

```bash
git clone https://github.com/<seu-user>/projetositeslucrativos
cd projetositeslucrativos
cp .env.example .env
# edita .env (ver seção Variáveis abaixo)
npm test         # 25/25 verde
npm run dashboard  # http://localhost:8787
```

---

## Variáveis (.env)

```bash
# Scraping
APIFY_TOKEN=apify_xxx
APIFY_ACTOR_ID=compass~google-maps-scraper
APIFY_INPUT={"searchStringsArray":["padarias em Maringa"],"maxCrawledPlacesPerSearch":50}

# Webhooks bidirecionais com o bot WA
OUTREACH_WEBHOOK_URL=https://seu-bot/lead-studio/leads
CLIENT_DELIVERY_WEBHOOK_URL=https://seu-bot/lead-studio/site-deliver
WEBHOOK_SECRET=segredo_compartilhado_32_chars

# Site builder
AUTO_BUILD_SITE=true
PUBLIC_BASE_URL=https://seu-dominio
AUTO_DELIVER_SITE=true

# IA copy + site (opcional; sem ela usa template determinístico)
ANTHROPIC_API_KEY=sk-ant-api03-xxx
ANTHROPIC_BASE_URL=https://api.anthropic.com   # ou proxy AIBee: https://api.aibee.cloud
ANTHROPIC_MODEL=claude-haiku-4-5

# Dashboard
PORT=8787
DASHBOARD_TOKEN=             # vazio = público (dev); set em prod
DEFAULT_SALES_STRATEGY=adaptive
MIN_OPPORTUNITY_SCORE=60
```

---

## Integração Bot

**Especificação completa:** [`docs/BOT-INTEGRATION-V2.md`](./docs/BOT-INTEGRATION-V2.md)

### Auth em todos os endpoints

```
header: x-webhook-secret: ${WEBHOOK_SECRET}
header: x-automation-signature: sha256=<hmac body>   (opcional validar)
```

Lead Studio valida `x-webhook-secret` via `===`. Falha = 401.

### Endpoints que SEU bot precisa CHAMAR no Lead Studio

| Endpoint | Quando disparar | Resposta |
|---|---|---|
| `POST /webhooks/interest` | lead pediu exemplo/preço/quer ver | `{ briefId, siteUrl, status: "interested" }` |
| `POST /webhooks/sale` | lead aceitou comprar | `{ briefId, status: "awaiting_payment" \| "paid" }` |
| `POST /webhooks/payment` | pagamento confirmou | `{ briefId, status: "paid" }` |
| `POST /webhooks/wa-status` | a cada mudança de estado WA | `{ ok: true }` |

### Endpoint que SEU bot precisa IMPLEMENTAR

| Endpoint | Quando Lead Studio chama | Comportamento |
|---|---|---|
| `POST /lead-studio/leads` | lead aprovado para outreach | Mandar opener WA usando `payload.copy.whatsappOpener` |
| `POST /lead-studio/site-deliver` | owner aprovou site após pagamento | Mandar link `payload.siteUrl` ao cliente no WhatsApp |

### Exemplo: fluxo completo de 1 lead

```bash
# 1. Lead Studio manda lead pro bot
curl -X POST https://seu-bot/lead-studio/leads \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d '{
    "event":"lead.approved",
    "lead":{"id":"lead_abc","businessName":"Padaria do João","phone":"+5544997591286","city":"Maringá","category":"padaria","websiteStatus":"missing","reputationTier":"fair","opportunityScore":87,"salesStrategy":"adaptive"},
    "strategy":{"mode":"adaptive","escalateToCallOn":["hesitation","distrust","price_objection","requests_human"]},
    "copy":{"whatsappOpener":"Oi, vi a Padaria do João em Maringá no Google e percebi que vocês ainda não têm site..."}
  }'
# → 200 { "ok": true, "leadId": "lead_abc" }
# Bot dispara opener via Evolution/Twilio/etc

# 2. Bot dispara status sent
curl -X POST $LEAD_STUDIO_BASE_URL/webhooks/wa-status \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d '{"leadId":"lead_abc","status":"sent"}'

# 3. Lead responde, bot detecta INTERESSE
curl -X POST $LEAD_STUDIO_BASE_URL/webhooks/interest \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d '{
    "leadId":"lead_abc",
    "signals":["asked_for_example","asked_price"],
    "lead":{"businessName":"Padaria do João","category":"padaria","city":"Maringá","phone":"+5544997591286","websiteStatus":"missing"}
  }'
# → 201 { "briefId": "brief_xxx", "siteUrl": "https://lead-studio/sites/brief_xxx/index.html" }
# Bot pega siteUrl e manda no WA do lead

# 4. Lead aceita comprar
curl -X POST $LEAD_STUDIO_BASE_URL/webhooks/sale \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d '{"leadId":"lead_abc","package":"BASIC","soldPrice":497,"paymentConfirmed":false}'
# → 201 { "status": "awaiting_payment" }

# 5. PIX confirma
curl -X POST $LEAD_STUDIO_BASE_URL/webhooks/payment \
  -H "x-webhook-secret: $WEBHOOK_SECRET" \
  -d '{"briefId":"brief_xxx","paymentMethod":"pix","paymentReference":"E1234"}'
# → 200 { "status": "paid" }

# 6. Owner aprova no painel → Lead Studio chama bot pra entregar
# Bot recebe POST em /lead-studio/site-deliver, manda link ao cliente.
```

### Detectores de interesse no bot (sugestão)

```python
import re
INTEREST_PATTERNS = [
    r"\bquanto custa\b", r"\bqual.{0,5}pre[çc]o\b", r"\bvalor\b",
    r"\bmanda.{0,8}exemplo\b", r"\bquero ver\b", r"\bmostr[ae]\b",
    r"\btopo\b", r"\bbeleza\b", r"\bvamos\b", r"\binteressad",
    r"\bcomo funciona\b", r"\bqual.{0,5}plano\b", r"\btem demo\b"
]
def detect_interest(msg):
    return any(re.search(p, msg.lower()) for p in INTEREST_PATTERNS)
```

### Status WhatsApp válidos (`/webhooks/wa-status`)

`sent` · `delivered` · `read` · `replied` · `interest` · `call_scheduled` · `sold` · `lost` · `opted_out` · `failed`

### Idempotência

Lead Studio dedupe:
- `/webhooks/interest`: mesmo `leadId` retorna `duplicate: true` sem criar 2º brief
- `/webhooks/sale`: atualiza brief existente do mesmo lead
- `/webhooks/payment`: mesmo `paymentReference` não re-processa

Bot SHOULD reciprocar com `idempotencyKey` no body.

### Retry policy

Outbound webhooks (Lead Studio → seu bot) tentam 3x: 1s, 3s, 9s com jitter. Falha final → evento `webhook_dead_letter` no log. Bot recomendado fazer mesmo.

### Estados do brief

```
interested → demo_built → demo_sent → sold → awaiting_payment → paid → approved → delivered
                                                                                   └→ lost
```

---

## Componentes do Lead Studio

### Endpoints públicos

```
GET  /health
GET  /                     dashboard
GET  /sites/<briefId>/...  preview do site gerado
```

### Endpoints webhook (HMAC secret)

```
POST /webhooks/interest      bot dispara interesse → gera site demo
POST /webhooks/sale          venda fechada
POST /webhooks/payment       pagamento confirmado
POST /webhooks/wa-status     engagement
POST /webhooks/site-built    builder externo notifica (opcional, se SITE_BUILDER_WEBHOOK_URL set)
```

### API dashboard (DASHBOARD_TOKEN opcional)

```
GET  /api/leads
POST /api/collect
POST /api/dispatch/dry-run
POST /api/leads/:id/approve|reject
GET  /api/site-briefs
GET  /api/stats
GET  /api/events?limit=N
GET  /api/campaign
POST /api/campaign
POST /api/campaign/preview
POST /api/site-briefs/:id/build
POST /api/site-briefs/:id/send-demo
POST /api/site-briefs/:id/approve
```

---

## CLI

```bash
node src/cli.js collect --provider apify --apifyActorId compass~google-maps-scraper \
  --apifyInput '{"searchStringsArray":["padarias em Maringa"]}'

node src/cli.js approve --leads data/output/leads.csv --ids lead_abc --consent true

node src/cli.js dispatch --leads data/output/leads.csv --webhook https://seu-bot/lead-studio/leads

node src/cli.js build --brief brief_xxx
```

---

## Arquitetura modular

```
src/
├── server.js                slim router
├── server/helpers.js        sendJson, readJson, assertAuthorized
├── webhooks/
│   ├── postWebhook.js
│   ├── postWebhookWithRetry.js   3 tries exponential backoff
│   ├── signPayload.js            HMAC sha256
│   ├── dispatchLeads.js
│   ├── applyWaStatus.js
│   └── outreachDecision.js
├── interest/handleInterest.js
├── sale/{createSiteBrief,handleSale}.js
├── payment/applyPayment.js
├── delivery/{maybeDeliver,sendDemo}.js
├── builder/
│   ├── siteBuilder.js
│   ├── autoBuild.js
│   └── templates/
│       ├── themes.js              6 categorias (padaria, dentista, oficina, salão, restaurante, genérico)
│       └── renderThemed.js        HTML responsivo com Google Fonts + Unsplash
├── copy/outreachCopy.js     IA copy WhatsApp personalizada
├── campaign/campaign.js     editor de pitch no dashboard
├── observability/{computeStats,readRecentEvents}.js
├── providers/{apify,googlePlaces,seedCsv}Provider.js
└── ...
```

Regra: **1 função pública = 1 arquivo**. Helpers privados prefix `_`.

---

## Testes

```bash
npm test     # 25/25 passing
```

Cobertura: copy generator, campaign, csv parsing, scoring, site builder, server endpoints, WA status, payment gate, stats aggregation, sales strategy.

---

## Tabs do dashboard

- **Painel** — KPIs (leads, score, vendas, receita), funil 5 etapas, distribuição fontes+estratégias, timeline live
- **Leads** — tabela com filtros, status WA, aprovar/rejeitar inline
- **Briefs** — kanban 5 colunas (aguardando pgto / revisão / pronto / aprovado / entregue)
- **Pitch** — editor de oferta+preço+tom+CTA, preview com IA mostra mensagem real
- **Eventos** — log JSON completo, copiar clipboard
- **Config** — referência endpoints

---

## Roadmap

Backlog priorizado:

1. Idempotência interna (saleId hash) — feito ✓
2. Retry exponencial outbound — feito ✓
3. Auth dashboard — feito ✓ (DASHBOARD_TOKEN)
4. Templates por categoria — feito ✓ (6 temas)
5. Cron coleta Apify diária
6. Cost tracker IA (tokens + R$/mês)
7. LGPD opt-out público
8. DB SQLite migration (substitui CSV/JSON)
9. Deploy fixo (Railway/Render/VPS) — substitui tunnel Cloudflared
10. CRM sync (HubSpot/Airtable/Sheets)

---

## Licença

Privado. Pertence ao autor.

---

**Dúvidas integração? Veja [docs/BOT-INTEGRATION-V2.md](./docs/BOT-INTEGRATION-V2.md) — spec completa com payloads, state machine e exemplos curl.**
