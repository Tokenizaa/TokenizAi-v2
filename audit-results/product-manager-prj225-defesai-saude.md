# Pré-Auditoria — Product Manager
## Projeto PRJ-225 «DefesaI Saúde» — Repo Tokenizaa/DefesaAi_new

**Subagent**: Hermes Agent (product-manager delegation)  
**Projeto**: PRJ-225 «DefesaI Saúde» (id interno: proj-1796009907055; auditoria vinculada: aud-1796009907603)  
**Repo**: https://github.com/Tokenizaa/DefesaAi_new  
**Branch**: main (confirmado no GitHub — 3 branches, commit mais recente d1bfd7e1 em 18/08/2026)  
**Commit de referência**: d1bfd7e1 `feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters...`  
**Linguagem**: TypeScript | **Framework**: Cloudflare Workers / Vite + Express (tsx)  
**URL do app informada**: https://saude.defesai.com.br/  
**Domínio real no repo**: https://multa.emprestamais.shop (worker `tokenizaa-defesa-f-cil`)  
**Restrição LGPD**: apenas dados sintéticos; nenhum dado real de saúde ou de pagamento.

---

## 1. Maturidade (0-5)

**Maturidade: 2**

Justificativa: do ponto de vista de produto (escopo, domínio de negócio, priorização, roadmap, fit de mercado, stakeholders, critérios de sucesso), o repositório **não possui evidência verificável** que justifique maturidade 4 ou 5. Não há PRD, oportunidade avaliada (RICE), roadmap, mapa de stakeholders, métricas de sucesso ou baseline de ativação/retenção no commit d1bfd7e1. Existe apenas scaffolding técnico (abstração de gateway de pagamento, TypeScript, testes de serviço e auditoria de prontidão operacional), o que é necessário mas insuficiente para maturidade de produto.

Critério da regra aplicado: maturidade 4 ou 5 seria reivindicada apenas com arquivos e trechos de código do repo/commit d1bfd7e1 como evidência. Como esses artefatos de produto não existem no commit, não se pode alegar 4 ou 5.

---

## 2. Evidências

### 2.1 Desalinhamento de domínio e nome (prova central)

**metadata.json** (linhas 1-6):
```json
{
  "name": "Adeus Multa",
  "description": "Plataforma inteligente de geração e gestão de defesas administrativas de trânsito e recursos de infrações.",
  "majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]
}
```

**index.html** (linhas 6-7):
```html
<title>Adeus Multa — Plataforma Pericial de Recursos de Trânsito</title>
<meta name="description" content="Plataforma de triagem pericial, geração de defesas técnicas e gestão de recursos de multas de trânsito." />
```

**wrangler.json** (linhas 12-33) — rotas do domínio real, nenhuma menção a `saude.defesai.com.br`:
```json
"routes": [
  { "pattern": "multa.emprestamais.shop/*", "zone_name": "emprestamais.shop" },
  { "pattern": "multa.emprestamais.shop/api/webhooks/pagbank", "zone_name": "emprestamais.shop" },
  { "pattern": "multa.emprestamais.shop/api/webhooks/ggpix", "zone_name": "emprestamais.shop" }
]
```
URL do app informada (`https://saude.defesai.com.br/`) **não corresponde** a nenhum domínio/rota do repositório.

### 2.2 Domínio real do produto (gateway de pagamento + defesa de trânsito)

**src/server/integrations/gateway/gateway-manager.ts** (linhas 42-48, 70-75):
```ts
function resolveActiveGatewayId(): GatewayId {
  const envValue = (process.env.PAYMENT_ACTIVE_GATEWAY || '').toLowerCase().trim();
  if (envValue === 'ggpixapi' || envValue === 'ggpix') return 'ggpixapi';
  if (envValue === 'pagbank') return 'pagbank';
  return 'pagbank'; // Fallback: PagBank para manter compatibilidade com deploy atual
}
// ...
this.gateways.set('pagbank', pagbankAdapter);
this.gateways.set('ggpixapi', ggpixAdapter);
```

**src/server/integrations/gateway/types.ts** (linhas 19, 66-73, 179-207) — contrato `PaymentGateway` (PIX, cartão, webhook normalizado, status normalizado):
```ts
export type GatewayId = 'pagbank' | 'ggpixapi';
export type GatewayPaymentStatus = 'PENDING' | 'PAID' | 'DECLINED' | 'CANCELED' | 'REFUNDED' | 'WAITING' | 'AUTHORIZED';
export interface PaymentGateway {
  readonly id: GatewayId;
  readonly displayName: string;
  isConfigured(): boolean;
  createPix(input: GatewayCreatePixInput): Promise<GatewayPixResult>;
  createCreditCard?(input: GatewayCreateCreditCardInput): Promise<GatewayCreditCardResult>;
  getPaymentStatus(gatewayTransactionId: string): Promise<GatewayPaymentStatusResult>;
  processWebhook(rawBody: string, headers: Record<string, string | undefined>, body: unknown): NormalizedWebhookEvent;
  simulateConfirmation(caseId: string, amountInCents?: number): GatewayPixResult;
}
```

**src/server/integrations/gateway/pagbank-adapter.ts** (linhas 69-72, 95-96):
```ts
isConfigured(): boolean {
  const token = process.env.PAGBANK_TOKEN || process.env.PAGSEGURO_TOKEN || '';
  return Boolean(token && !token.startsWith('mock_'));
}
// ...
async createCreditCard(input: GatewayCreateCreditCardInput): Promise<GatewayCreditCardResult> {
```

**src/server/integrations/gateway/ggpix-adapter.ts** (linhas 9-11, 41-46, 202-207) — GGPIXAPI apenas PIX, sem HMAC:
```ts
// O GGPIXAPI suporta apenas PIX In (não tem cartão de crédito).
// createCreditCard lança Error — o Checkout deve desabilitar a aba Cartão
// quando o gateway ativo for GGPIXAPI.
// Webhooks do GGPIXAPI: ... Não há assinatura HMAC — identificação por externalId e idempotência
isConfigured(): boolean {
  const config = getConfig();
  return config.enabled && Boolean(config.apiKey);
}
async createCreditCard(_input: GatewayCreateCreditCardInput): Promise<GatewayCreditCardResult> {
  throw new Error('GGPIXAPI não suporta pagamento com cartão de crédito. ...');
}
```

**src/server/integrations/gateway/webhook-handler.ts** (linhas 33-38, 44-58) — detecção de gateway por path/payload:
```ts
export function detectGatewayFromPath(path: string): GatewayId | null {
  if (normalized.includes('pagbank')) return 'pagbank';
  if (normalized.includes('ggpix')) return 'ggpixapi';
  return null;
}
export function detectGatewayFromPayload(body: unknown): GatewayId | null {
  if (Array.isArray(obj.charges) || ('reference_id' in obj && 'created_at' in obj)) return 'pagbank';
  if ('transactionId' in obj && 'type' in obj && 'status' in obj) return 'ggpixapi';
  return null;
}
```

**src/server/routes/payments.ts** (linhas 81-100, 126-154, 221-297, 385-460) — endpoints `/api/payments/pix/create`, `/api/payments/credit-card/create`, webhooks `/webhooks/pagbank` e `/webhooks/ggpix`, rota de switch `/gateway/switch`:
```ts
router.post('/pix/create', async (req, res) => {
  const gateway = gatewayManager.getActiveGateway();
  const pixResult = await gateway.createPix({ ... amountInCents: Math.round(Number(amount) * 100), ... });
  // amount default hardcoded: amount = 89.90
});
router.post('/credit-card/create', async (req, res) => {
  if (gateway.id !== 'pagbank') {
    return res.status(400).json({ error: 'Gateway ativo não suporta pagamento com cartão de crédito.', ... });
  }
  // ...
});
router.post('/gateway/switch', (req, res) => {
  const result = gatewayManager.setActiveGateway(gatewayId);
  // altera gateway ativo em runtime; NÃO migra pagamentos existentes
});
```

**src/server/integrations/pagbank/orders.ts** (linhas 19-28, 205-249, 266-269) — `criarPagamentoDefesa`, mascaramento de CPF parcial, extração de caseId:
```ts
function mascararCpfCnpj(value: string): string { // CPF/CNPJ mascarado apenas para log/metadata
  const nums = value.replace(/\D/g, '');
  if (nums.length === 11) return `${nums.slice(0,3)}.***.***-${nums.slice(9)}`;
  // ...
}
export async function criarPagamentoDefesa(data: DefesaPagamentoData): Promise<CriarPagamentoResult> {
  const notificationUrls = [`${process.env.APP_URL || ... 'https://defesai.com.br'}/api/webhooks/pagbank`];
  const order = await pagbankServer.createOrder(orderRequest);
  savePaymentToDatabase(data, order, charge).catch(console.error); // não-bloqueante
  return { order, qrCode, pixCode, paymentUrl };
}
export function extrairCaseIdDoReference(referenceId: string): string | null {
  const match = referenceId.match(/^defesa-(.+)$/); return match ? match[1] : null;
}
```

**src/components/checkout/CheckoutView.tsx** (linhas 59, 85, 177-186) — checkout com valor hardcoded R$ 97,00 e botão de simulação:
```tsx
body: JSON.stringify({ caseId: currentCase.id, amount: 97.0, customerCpf: currentCase.clientCpf }),
// ...
onClick={handleSimulatePayment}  // "Simular Pagamento PIX Aprovado" — fluxo de teste/simulação
// ...
<span className="text-2xl font-extrabold text-slate-900 font-mono">R$ 97,00</span>
```

### 2.3 Configuração, ambiente e auditorias existentes

**.env.example** (linhas 63-84):
```
PAGBANK_TOKEN="your-pagbank-token-here"
PAGBANK_ENV="sandbox"
PAYMENT_ACTIVE_GATEWAY="pagbank"   // 'ggpixapi' — RECOMMENDED FOR PRODUCTION
GGPIX_API_KEY="your-ggpix-api-key-here"
GGPIX_ENABLED="false"
```

**PRODUCTION_READINESS_AUDIT.md** (linhas 36-51) — veredito técnico/operacional READY, 0 P0/P1, mas sob ótica de infra, não de produto:
```
| PagBank & Cobrança | 🟢 READY | 0 | 0 | 0 | 0 | PIX dinâmico com Webhook HMAC |
| Segurança & LGPD | 🟢 READY | 0 | 0 | 0 | 0 | Segredos mascarados e sanitização |
Veredito Final: 🟢 READY (Pronto para Produção)
```

**SECURITY_AUDIT.md** (linhas 9-12) — LGPD declarativo, sem evidência de controle efetivo no código:
```
### 2. Conformidade LGPD
- Minimização de Dados: Coleta restrita a dados indispensáveis (CPF, CNH, Placa e Renavam).
- Consentimento: Banner de cookies e política de privacidade ativos na interface.
- Trilha de Auditoria: Registro de logs ... no `audit_service`.
```

**CLOUDFLARE.md** (linhas 6-30) — worker de produção `tokenizaa-defesa-f-cil` em `multa.emprestamais.shop`; secrets configurados via `wrangler secret put`.

### 2.4 Ausências verificadas (arquivos que NÃO existem no commit d1bfd7e1)
- Nenhum `PRD.md`, `OPPORTUNITY_ASSESSMENT.md`, `ROADMAP.md`, `RICE.md`, `STAKEHOLDERS.md`, `GO_TO_MARKET.md`.
- Nenhum documento de OKR, métricas de sucesso, baseline de ativação/retenção ou precisão de previsão de receita.
- Nenhuma menção a "saúde", "DefesaI Saúde" ou "PRJ-225" no repositório.

---

## 3. Pontos fortes

- **Arquitetura de pagamento bem estruturada**: camada de abstração com adapter pattern (`PaymentGateway`), `GatewayManager` com fallback PagBank, resolução ativa por env (`PAYMENT_ACTIVE_GATEWAY`), webhook unificado e normalizado (`NormalizedWebhookEvent`), e rota de switch de gateway em runtime (`/gateway/switch`).
- **TypeScript em toda a base**, com interfaces explícitas de entrada/saída de pagamento (`GatewayCreatePixInput`, `GatewayPixResult`, `GatewayPaymentStatus`).
- **Idempotência e assinatura**: webhook PagBank com verificação HMAC-SHA256 (`x-hub-signature-256` / `x-pagbank-signature`) e detecção de duplicidade (`isDuplicate`).
- **Persistência resiliente**: dual-engine (Supabase Postgres + fallback in-memory transparente).
- **Auditoria de prontidão operacional já realizada**: 0 P0/P1 abertos (`PRODUCTION_BLOCKERS.md`), rotas sanitizadas, workers de marketing observáveis.
- **Checkout funcional** com PIX (QR Code + copia-e-cola) e cartão de crédito (3DS) via PagBank.

---

## 4. Problemas encontrados (lente de produto)

| # | Problema | Evidência |
|---|----------|-----------|
| P1 | **Desalinhamento crítico de domínio/nome** | Projeto chamado «DefesaI Saúde»; repositório é «Adeus Multa» — plataforma de recursos de multas de trânsito + gateway de pagamento (PagBank/GGPIXAPI). Não há nada de saúde no repo. |
| P2 | **URL do app não bate com o repo** | Informada `https://saude.defesai.com.br/`; repo opera em `multa.emprestamais.shop` (wrangler.json, CLOUDFLARE.md). Webhooks e callbacks apontarão para domínio errado em produção. |
| P3 | **Ausência total de artefatos de produto** | Sem PRD, oportunidade/RICE, roadmap, mapa de stakeholders, métricas de sucesso, OKR ou baseline de ativação/retenção no commit d1bfd7e1. |
| P4 | **Preço e oferta hardcoded** | Checkout fixa R$ 97,00 e "DefesaAi - Minuta Jurídica"; sem precificação por segmento, planos ou variações de caso. |
| P5 | **Fluxo de simulação exposto como ação primária** | Checkout exibe botão "Simular Pagamento PIX Aprovado" (`/api/payments/pix/simulate-confirm`) que marca paga imediatamente — risco de confusão entre sandbox e produção. |
| P6 | **Sem definição de público-alvo/personas** | Nenhuma evidência de quem é o comprador (condutor autuado, despachante, frotista) nem de canais de aquisição. |

---

## 5. Riscos (incluindo LGPD e pagamento)

| Risco | Probabilidade | Impacto | Mitigação / Evidência |
|-------|-------------|---------|----------------------|
| **LGPD — CPF/CNH trafegando sem mascaramento consistente** | Média | Alto | `mascararCpfCnpj` existe em `orders.ts` mas é usado só para metadata de log; `CheckoutView` envia `customerCpf` cru para `/api/payments/pix/create`. |
| **LGPD — `auditLogs` com `ipHash` hardcoded** | Alta | Alto | `payments.ts` linha 285/449: `ipHash: '3a88c42b109e'` (valor fixo, não hash real) e `gdprCompliant: true` auto-declarado sem validação. |
| **Pagamento — GGPIXAPI sem HMAC** | Média | Alto | `ggpix-adapter.ts`: "Não há assinatura HMAC — identificação por externalId e idempotência". Webhook GGPIXAPI vulnerável a replay/falsificação se não houver controle adicional. |
| **Pagamento — fallback silencioso PagBank** | Média | Médio | `gateway-manager.ts` linha 90-108: se gateway configurado não estiver disponível, faz fallback silencioso para PagBank, mascarando configuração incorreta. |
| **Pagamento — defaults hardcoded** | Alta | Médio | CPF `12345678909`, email `contato@defesai.com.br`, amount `89.90`/`97.0` como fallback quando dados do cliente faltam. |
| **Domínio/webhook incorreto em produção** | Alta | Alto | Webhooks configurados para `defesai.com.br` (orders.ts linha 208) enquanto o domínio deployado é `emprestamais.shop`. |
| **Sem fluxo de reembolso exposto** | Baixa | Médio | `reembolsarPagamento` existe em `orders.ts` mas não há rota HTTP exposta em `payments.ts`. |
| **Mismatch saúde vs. pagamento (regulatório)** | Alta | Alto | Se o projeto realmente pretende atuar em saúde, o repo não dá suporte a dados de saúde; usar este código para saúde violaria LGPD/regulamento de dados de saúde sem adaptação. |

---

## 6. Pendências

- [ ] Confirmar e documentar o domínio real do produto (saúde vs. trânsito vs. gateway de pagamento) com os stakeholders de PRJ-225.
- [ ] Alinhar URL do app e rotas de webhook (`saude.defesai.com.br` vs `multa.emprestamais.shop`).
- [ ] Criar Opportunity Assessment e PRD (escopo, personas, métricas de sucesso).
- [ ] Definir roadmap e priorização (RICE) do backlog do gateway.
- [ ] Mapear stakeholders e donos de decisão (Eng, Legal/LGPD, Financeiro/pagamento, Comercial).
- [ ] Revisar controles LGPD de pagamento antes de qualquer GA.

---

## 7. Recomendações

1. **Reescrever o escopo do projeto**: o entregável é um gateway de pagamento (PagBank + GGPIXAPI) acoplado a uma plataforma de defesa de trânsito («Adeus Multa»), não um sistema de saúde. Corrigir a identificação do projeto PRJ-225.
2. **Produzir Opportunity Assessment + PRD** (fase de definição de produto): problema, personas, métricas de sucesso, non-goals, decisões de design e dependências.
3. **Definir North Star e métricas**: ativação (cadastro concluído), conversão do checkout, taxa de aprovação de pagamento, chargeback, tempo médio de liberação da minuta.
4. **Aplicar RICE** para priorizar itens do backlog do gateway (ex: suporte a boleto, multigateway, reembolso, conciliação).
5. **Corrigir controles LGPD**: mascaramento de CPF end-to-end, `ipHash` real, não armazenar dados sensíveis em `rawPayload` sem avaliação, consentimento explícito para dados de pagamento.
6. **Segurança GGPIXAPI**: adicionar validação de assinatura ou rejeitar webhooks GGPIXAPI não autenticados; manter idempotência por `externalId` como camada adicional, não única.
7. **Remover/isoliras simulações de pagamento** do checkout de produção (flag de ambiente).
8. **Expor endpoint de reembolso/cancelamento** (`/api/payments/refund`) se for requisito de negócio.

---

## 8. Prioridade

**P0** — desalinhamento de domínio e URL do app, riscos LGPD de pagamento (CPF, ipHash, HMAC ausente no GGPIXAPI), e ausência de artefatos de produto bloqueiam qualquer decisão de roadmap ou lançamento.

---

## 9. Próxima ação

Produzir um **Opportunity Assessment + PRD de alinhamento de domínio** com os stakeholders de PRJ-225, validando: (a) se o produto é saúde, trânsito ou gateway de pagamento; (b) o domínio e URLs corretos; (c) métricas de sucesso e dono de cada iniciativa. Somente após esse alinhamento o repositório pode avançar para planejamento de roadmap e GA.

---

## 10. Critério de conclusão

- PRD aprovado por stakeholders com escopo, personas e métricas de sucesso definidas (assinatura/documentação de alinhamento).
- Domínio do projeto e URLs de webhook alinhados entre o projeto PRJ-225 e o repositório (commit de referência).
- Controles LGPD de pagamento verificados em código (mascaramento de CPF, `ipHash` real, assinatura/HMAC ou rejeição de webhooks GGPIXAPI não autenticados).
- Roadmap com pelo menos uma iniciativa priorizada via RICE e dono definido.

---

**Arquivo de saída**: `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/product-manager-prj225-defesai-saude.md`
