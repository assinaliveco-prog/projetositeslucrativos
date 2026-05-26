# Lead Studio ⇄ Sharkbot — Integration Spec V2

**Mudança fundamental:** site agora é **isca de conversão**, não recompensa pós-pago.

Fluxo correto:

```
Lead Studio → outreach → bot conversa → INTERESSE detectado
  → bot dispara /webhooks/interest → Lead Studio gera site demo
  → bot envia URL do site pro lead via WhatsApp
  → lead aceita comprar
  → bot dispara /webhooks/sale (sem pagamento ainda)
  → bot envia PIX/link de pagamento
  → /webhooks/payment quando pago
  → Owner aprova no painel
  → /lead-studio/site-deliver (entrega oficial ao cliente)
```

## Endpoints que o bot precisa CHAMAR

Todos exigem header `x-webhook-secret: ${WEBHOOK_SECRET}` e `Content-Type: application/json`.

### NEW — `POST {LEAD_STUDIO_BASE_URL}/webhooks/interest`

**Quando disparar:** lead respondeu de forma POSITIVA e quer ver. Detectores sugeridos:

- "manda o exemplo", "mostra", "quero ver", "quanto custa", "qual o preço"
- "tô interessado", "topo", "vamos conversar"
- "qual o link", "tem demo"
- explicit: "manda o site", "quero o site"

**Payload:**
```json
{
  "leadId": "lead_abc123",
  "signals": ["asked_price", "asked_for_example"],
  "lead": {
    "businessName": "Padaria do João",
    "category": "padaria",
    "city": "Maringá",
    "phone": "+5544997591286",
    "email": "",
    "address": "Av Brasil 1000",
    "websiteStatus": "missing",
    "reputationTier": "fair",
    "rating": 4.2,
    "reviewCount": 12
  }
}
```

**Resposta (201):**
```json
{
  "ok": true,
  "briefId": "brief_xxx",
  "status": "interested",
  "siteUrl": "https://lead-studio/sites/brief_xxx/index.html",
  "previewUrl": "https://lead-studio/sites/brief_xxx/index.html",
  "forwarded": false,
  "built": { "previewUrl": "...", "contentSource": "anthropic" },
  "duplicate": false
}
```

**Resposta (200) — duplicate:**
```json
{
  "ok": true,
  "briefId": "brief_xxx",
  "status": "interested|demo_built|demo_sent|...",
  "siteUrl": "https://lead-studio/sites/brief_xxx/index.html",
  "duplicate": true
}
```

**Comportamento esperado do BOT após receber `siteUrl`:**
1. Mandar mensagem WhatsApp pro lead com a URL e copy curto, ex:
   `"Oi {nome}, montei rapidinho um exemplo pra você: {siteUrl}. Dá uma olhada e me fala o que achou 🚀"`
2. Disparar `POST /webhooks/wa-status` com `{ "leadId": "...", "status": "interest" }` (registra evento no funil).
3. Continuar conversação. Se lead fechar, disparar `/webhooks/sale`.

### UPDATED — `POST {LEAD_STUDIO_BASE_URL}/webhooks/sale`

**Quando disparar:** lead aceitou comprar (verbalmente ou explicit). Pagamento pode estar pendente.

**Payload:**
```json
{
  "leadId": "lead_abc123",
  "package": "BASIC",
  "soldPrice": 497,
  "paymentConfirmed": false,
  "notes": "Cliente quer site simples, vai pagar via PIX em 24h"
}
```

Se já pagou no momento da conversa:
```json
{
  "leadId": "lead_abc123",
  "package": "BASIC",
  "soldPrice": 497,
  "paymentConfirmed": true,
  "paymentMethod": "pix",
  "paymentReference": "E1234..."
}
```

**Resposta (201):**
```json
{
  "ok": true,
  "briefId": "brief_xxx",
  "status": "awaiting_payment" | "paid",
  "paymentConfirmed": false,
  "forwarded": false,
  "built": null
}
```

**Idempotência:** se o lead já tem brief (criado em `/webhooks/interest`), Lead Studio atualiza esse mesmo brief com os dados de venda. Não cria duplicado.

### UPDATED — `POST {LEAD_STUDIO_BASE_URL}/webhooks/payment`

**Quando disparar:** pagamento confirmou (gateway notificou, lead enviou comprovante, etc.). Use somente se `paymentConfirmed: false` foi enviado em `/webhooks/sale`.

**Payload:**
```json
{
  "briefId": "brief_xxx",
  "paymentMethod": "pix",
  "paymentReference": "E1234..."
}
```

**Resposta (200):**
```json
{ "ok": true, "briefId": "brief_xxx", "status": "paid", "paid": true }
```

Idempotente — mesmo `paymentReference` em retry não duplica.

### UPDATED — `POST {LEAD_STUDIO_BASE_URL}/webhooks/wa-status`

**Status válidos (NEW: `interest` adicionado):**

| Status | Quando |
|---|---|
| `sent` | mensagem enviada |
| `delivered` | WhatsApp marcou entregue |
| `read` | WhatsApp marcou lido |
| `replied` | lead respondeu |
| `interest` | **NEW** — lead demonstrou interesse, ANTES de /webhooks/interest |
| `call_scheduled` | call agendada |
| `sold` | venda fechada |
| `lost` | desistiu |
| `opted_out` | pediu pra parar |
| `failed` | erro técnico |

## Endpoint que o bot precisa IMPLEMENTAR

### `POST /lead-studio/site-deliver`

**Quando dispara:** owner aprovou o brief no painel + pagamento confirmado + site existe. Lead Studio chama esse endpoint pra entregar oficialmente o site ao cliente.

**Headers recebidos:**
- `x-webhook-secret: ${WEBHOOK_SECRET}`
- `x-automation-signature: sha256=<hmac body>` (defense in depth — valida só se quiser)

**Payload:**
```json
{
  "event": "site.deliver",
  "briefId": "brief_xxx",
  "leadId": "lead_xxx",
  "business": {
    "name": "Padaria do João",
    "category": "padaria",
    "city": "Maringá",
    "phone": "+5544997591286",
    "email": "",
    "address": "Av Brasil 1000",
    "currentWebsite": ""
  },
  "siteUrl": "https://lead-studio/sites/brief_xxx/index.html",
  "previewUrl": "https://...",
  "sale": {
    "package": "BASIC",
    "soldPrice": 497,
    "paymentConfirmed": true,
    "paymentMethod": "pix",
    "paymentReference": "E1234...",
    "paidAt": "2026-05-26T..."
  },
  "idempotencyKey": "site.deliver:brief_xxx"
}
```

**Comportamento esperado:**
1. Valida `x-webhook-secret` → 401 se inválido
2. Resgata `lead.phone` via `leadId`
3. Envia mensagem WhatsApp pro cliente, ex:
   `"Seu site tá pronto, {nome}! 🎉 Acessa aqui: {siteUrl}. Qualquer ajuste me avisa 🚀"`
4. Dispara `POST /webhooks/wa-status` com `status: "sold"` (se ainda não)
5. Retorna `200 { "ok": true }`

## Retry policy

Lead Studio agora envia outbound webhooks com:
- 3 tentativas: 1s, 3s, 9s (com jitter 0.85-1.15×)
- Header `idempotencyKey` no payload pra dedup do lado do bot
- Em falha final, evento `webhook_dead_letter` no log

Bot SHOULD reciprocar — retry policy similar quando chamar Lead Studio.

## State machine completo

```
Lead:
  candidate → outreach_sent → outreach_delivered → outreach_read
            → in_conversation → interested
            → call_scheduled → sold → (paid) → delivered
            → lost | opted_out | outreach_failed

Brief:
  interested → demo_built → demo_sent → sold → awaiting_payment
            → paid → approved → delivered
            → lost
```

## Detectores de interesse (sugestão para o bot)

Regex word-boundary case-insensitive, normalizado PT-BR:

```python
INTEREST_PATTERNS = [
    r"\bquanto custa\b", r"\bqual.{0,5}pre[çc]o\b", r"\bvalor\b",
    r"\bmanda.{0,8}exemplo\b", r"\bquero ver\b", r"\bmostr[ae]\b",
    r"\btopo\b", r"\bbeleza\b", r"\bvamos\b", r"\binteressad",
    r"\bcomo funciona\b", r"\bqual.{0,5}plano\b", r"\btem demo\b"
]
```

Dispare `/webhooks/interest` na primeira ocorrência. Não dispare 2x pro mesmo lead (idempotência já garante mas evita ruído).

---

**Resumo das mudanças vs V1:**

1. Site gerado ANTES da venda (no interesse, não no pagamento)
2. NEW endpoint `/webhooks/interest`
3. WA status `interest` adicionado
4. `/webhooks/sale` agora aceita `paymentConfirmed: false` como padrão
5. `/webhooks/payment` ativa status `paid` (não `pending_review`)
6. Owner aprovação no painel é o gate final para `/lead-studio/site-deliver`
7. Todos outbound webhooks têm retry 3x + idempotencyKey
