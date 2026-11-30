# Relatório de Pré-Auditoria de Backend — PRJ-225 «DefesaI Saúde»

**Subagente:** Backend Architect (delegação via Hermes)  
**Projeto:** PRJ-225 «DefesaI Saúde» (id interno proj-1796009907055; auditoria vinculada aud-1796009907603)  
**Repositório:** https://github.com/Tokenizaa/DefesaAi_new  
**Branch:** main (confirmada via `git ls-remote`; HEAD = d1bfd7e1)  
**Commit auditado:** d1bfd7e1 `feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters, gateway manager, webhook normalization, and config updates`  
**Linguagem:** TypeScript  
**Plataforma declarada:** Cloudflare Workers (wrangler.json)  
**URL do app (contexto):** https://saude.defesai.com.br/  
**Restrição LGPD:** apenas dados sintéticos; nenhum dado real de saúde ou de pagamento foi exposto no código.  
**Atenção de escopo:** apesar do nome, o repositório é um **payment gateway (PagBank / GGPIXAPI)**, NÃO um sistema de saúde.

Domínio da delegação: camada backend (backend-architect). Foco: APIs, serverless functions (Cloudflare Workers), integrações com gateways de pagamento e serviços externos, contratos de API, autenticação/autorização server-side, versionamento de contratos.

---

## 1. Maturidade (0-5)

**Maturidade atribuída: 3**

Justificativa: o commit d1bfd7e1 entrega uma camada de gateway de pagamento bem estruturada (abstração por interface, adaptadores PagBank e GGPIXAPI, normalização de webhooks, gerenciador de gateway, verificação HMAC-SHA256 no PagBank, idempotência de webhook em memória, gerenciador de segredos com log de acesso). Esses são indicadores de maturidade 3 (processo definido, boas práticas parciais).

Não é possível atribuir 4 ou 5 porque a evidência verificável no commit **não comprova** os requisitos superiores: não há autenticação/autorização server-side nas rotas de pagamento, não há rate limiting, o adaptador GGPIXAPI não lê `GGPIX_API_KEY` do ambiente (configuração inoperante), não há idempotência por chave de cliente nos endpoints de criação, a persistência é fire-and-forget para Supabase sem retry/DLQ (memória como única fonte de verdade), não há OpenAPI/AsyncAPI versionado, não há circuit breaker/retry em chamadas externas, e o entry do Worker (`index.mjs`) é um stub que não expõe as rotas de pagamento/webhook. Para atingir 4, esses itens críticos precisam ser implementados e evidenciados em código.

---

## 2. Evidências

### 2.1 Estrutura e entry points
- `wrangler.json` — `main: "index.mjs"`, `compatibility_flags: ["nodejs_compat"]`, rotas apontando para `multa.emprestamais.shop` (não `saude.defesai.com.br`).
- `index.mjs` — Worker entry; apenas proxy `/_9router/v1/*` + resposta `"DefesAI Worker"`. Não roteia para o servidor de pagamento Express.

### 2.2 Servidor backend (Express)
- `src/server/app.ts` — cria `express()`, `app.use(express.json())`, `startServer()` escuta `process.env.PORT || 8080`. Não registra middleware de autenticação nem rate limiting.
- `src/server/index.ts` — monta rotas sob `/api/*`; `/api/payments` montado em `paymentsRoutes`; workers de marketing iniciados após o servidor.

### 2.3 Rotas de pagamento
- `src/server/routes/payments.ts` — endpoints: `POST /pagbank/orders`, `POST /pix/create`, `POST /credit-card/create`, `GET /pagbank/orders/:id`, `POST /webhooks/pagbank`, `POST /webhooks/ggpix`, `POST /pix/simulate-confirm`, `GET /gateway/status`, `POST /gateway/switch`. **Sem middleware de auth/autorização em qualquer rota.**

### 2.4 Camada de abstração de gateway
- `src/server/integrations/gateway/types.ts` — `PaymentGateway` interface, `GatewayId = 'pagbank' | 'ggpixapi'`, `NormalizedWebhookEvent`, entradas/saídas normalizadas.
- `src/server/integrations/gateway/gateway-manager.ts` — `GatewayManager` singleton, `resolveActiveGatewayId()` (env `PAYMENT_ACTIVE_GATEWAY`, fallback `pagbank`), `getActiveGateway()`, `setActiveGateway()`, `getGatewayStatus()`.
- `src/server/integrations/gateway/pagbank-adapter.ts` — `PagBankAdapter` delegando a `pagBankIntegration`; `isConfigured()` lê `PAGBANK_TOKEN`/`PAGSEGURO_TOKEN`.
- `src/server/integrations/gateway/ggpix-adapter.ts` — `GGPIXAdapter`; `getConfig()` retorna `apiKey: *** || ''` (linha 43) — **não lê `GGPIX_API_KEY` do env**; `createCreditCard` lança erro; webhook sem HMAC, `isDuplicate: false` fixo.
- `src/server/integrations/gateway/webhook-handler.ts` — `detectGatewayFromPath`, `detectGatewayFromPayload`, `processGatewayWebhook`; `signatureValid: true` fixo para GGPIX.

### 2.5 Integração PagBank
- `src/server/integrations/pagbank.ts` — `PagBankIntegrationService`: `verifyWebhookSignature` HMAC-SHA256 (linhas 114-141); idempotência via `processedWebhookIds: Set<string>` (memória); `PAGBANK_ENV` default `sandbox`; credenciais hardcoded de fallback (`Condutor DefesAi`, `contato@defesai.com.br`, `12345678909`).
- `src/server/integrations/pagbank/client.server.ts` — `pagbankFetch` com header `Authorization: Bearer <token>`; URLs sandbox/produção.
- `src/server/integrations/pagbank/orders.ts` — `criarPagamentoDefesa`, `savePaymentToDatabase` (Supabase service role, não-bloqueante).

### 2.6 Persistência
- `src/server/db/payment-repository.ts` — `PaymentRepository`: write-through fire-and-forget para Supabase (`payment_orders`, `payment_webhook_events`), memoria como fonte de leitura síncrona, sem retry nem DLQ, upsert por `case_id` / `pagbank_event_id`.

### 2.7 Segredos e observabilidade
- `src/server/shared/secrets/manager.ts` — `SecretsManager` com backends env / Supabase Vault / local-encrypted (AES-256-GCM), log de acesso auditado, registro de segredos. **Nota:** `PAGBANK_TOKEN` e `GGPIX_API_KEY` não estão no `SECRET_REGISTRY`; o código lê `process.env` diretamente.
- `src/server/observability/logger.ts` — sanitização automática de chaves, bearer tokens, CPFs completos, senhas (linhas 7, 106-107).

### 2.8 Configuração e ambiente
- `.env.example` — variáveis de Supabase, Cloudflare, NVIDIA, 9Router, Evolution API, PagBank (`PAGBANK_TOKEN`, `PAGBANK_ENV`, `PAYMENT_ACTIVE_GATEWAY`), GGPIXAPI (`GGPIX_API_KEY`, `GGPIX_ENABLED`), Meta, credenciais de teste E2E.
- `src/server/config/config-service.ts` — `SettingDefinition` tipado, categoria `payments`, tipo `secret`, separação config vs segredos.

---

## 3. Pontos Fortes

1. **Abstração de gateway por contrato**: `PaymentGateway` interface (`types.ts`) desacopla checkout/rotas/repositório do provedor real; novos gateways podem ser registrados via `registerGateway`.
2. **Verificação HMAC-SHA256 nos webhooks PagBank**: `verifyWebhookSignature` com `crypto.timingSafeEqual` (comparação em tempo constante) em `pagbank.ts` — requisito oficial do PagBank.
3. **Idempotência de webhook PagBank**: `processedWebhookIds: Set` impede reprocessamento de eventos idênticos; `payment_webhook_events` com upsert por `pagbank_event_id` (UNIQUE).
4. **Normalização de webhooks GGPIXAPI**: `webhook-handler.ts` detecta gateway por path/payload e normaliza para `NormalizedWebhookEvent` comum.
5. **Gerenciador de segredos com auditoria**: `secrets/manager.ts` registra acessos (leitura/escrita/rotação/delete), backends múltiplos, criptografia local AES-256-GCM.
6. **Sanitização de logs**: `logger.ts` remove chaves, tokens Bearer, CPFs e senhas automaticamente.
7. **Separação sandbox/produção PagBank**: `PAGBANK_ENV` controla base URL (`api.pagseguro.com` vs `sandbox.api.pagseguro.com`).
8. **Todos os dados de exemplo são sintéticos**: CPF `12345678909`, e-mail `contato@defesai.com.br`, valores fixos — compatível com a restrição LGPD (não há dados reais de saúde nem de pagamento).

---

## 4. Problemas Encontrados

### Segurança / autenticação e autorização
1. **Ausência de authN/authZ nas rotas de pagamento**: `POST /pix/create`, `/credit-card/create`, `/pagbank/orders`, `/gateway/switch` etc. não têm middleware de autenticação nem verificação de papel (role). Qualquer requisição pode criar cobranças e alternar o gateway ativo em runtime. (arquivo: `src/server/routes/payments.ts`; nenhuma correspondência de jwt/auth middleware na busca por `src/server`).
2. **Chave API GGPIXAPI não carregada do ambiente**: `ggpix-adapter.ts` linha 43 `apiKey: *** || ''` — `getConfig()` nunca lê `process.env.GGPIX_API_KEY`; `isConfigured()` retorna sempre `false`, inviabilizando o gateway GGPIX em produção.
3. **Webhook PagBank aceita assinatura ausente**: `verifyWebhookSignature` retorna `true` quando `PAGBANK_WEBHOOK_SECRET` não está configurado (linha 117-118), permitindo webhooks falsificados em dev/homologação sem segredo.
4. **GGPIX webhook sem HMAC nem idempotência real**: `processWebhook` do GGPIX não valida assinatura e define `isDuplicate: false` fixo; sujeito a ataques de repetição (replay) se o gateway reenviar eventos.
5. **Exposição potencial de detalhes internos em erros**: rotas de pagamento retornam `res.status(500).json({ error: error.message })` com a mensagem bruta da exceção.

### Confiabilidade / resiliência
6. **Persistência apenas em memória + fire-and-forget**: `PaymentRepository` ignora erros do Supabase e não retenta; caso o processo reinicie, dados apenas em memória são perdidos. Não há dead-letter queue para webhooks falhados.
7. **Sem retry, timeout, circuit breaker nem bulkhead** nas chamadas externas (PagBank API, GGPIXAPI, Supabase).
8. **Processamento síncrono de comissões dentro do webhook**: `commercialService.processPaymentConfirmationEvent` é chamado no fluxo do webhook; falha parcial pode deixar o caso marcado como pago sem comissão lançada, sem mecanismo de compensação.
9. **Entrada do Cloudflare Worker é um stub**: `index.mjs` (o `main` do wrangler) não encaminha para o servidor Express de pagamento; os webhooks `/api/webhooks/pagbank|ggpix` declarados em `wrangler.json` não chegam ao código de pagamento no worker implantado.

### Contrato de API
10. **Não há contrato machine-readable** (OpenAPI/AsyncAPI/protobuf) para as APIs de pagamento; não há versionamento de contrato, nem padronização de erros, paginação, idempotência-chave nem correlation ID.
11. **Campos obrigatórios mascarados por defaults hardcoded**: `customerName`, `customerEmail`, `customerCpf` têm fallback fixo (`Condutor DefesAi`, `contato@defesai.com.br`, `12345678909`), ocultando campos ausentes.

### Operacional / dados
12. **`ipHash` hardcoded** `3a88c42b109e` nos registros de auditoria de pagamento — não captura o IP real do cliente.
13. **Valor default fixo** `amount = 89.90` sem validação de faixa ou de campos obrigatórios.
14. **`PAYMENT_ACTIVE_GATEWAY` default `pagbank`** e `PAGBANK_ENV` default `sandbox`: não há guarda que impeça uso de token sandbox em produção.

---

## 5. Riscos

| Risco | Impacto | Probabilidade | Contexto |
|---|---|---|---|
| Criação de cobranças sem autenticação | Alto (pagamento não autorizado) | Alta | `payments.ts` sem middleware de auth |
| Alternância de gateway em runtime sem auth | Médio (desvio de transações) | Alta | `POST /gateway/switch` sem auth |
| Webhook PagBank falsificado (sem segredo) | Alto (pagamento falso como pago) | Média | `verifyWebhookSignature` retorna true sem `PAGBANK_WEBHOOK_SECRET` |
| Replay de webhook GGPIX | Médio (duplo crédito) | Média | `isDuplicate: false`, sem HMAC |
| Perda de pagamentos em reinício | Médio | Média | Memória como fonte de verdade; Supabase fire-and-forget |
| GGPIXAPI inoperante em produção | Alto (não gera PIX) | Alta (se ativado) | `apiKey` não lida do env |
| Dados reais de pagamento/CPF vazando | Alto (LGPD) | Baixa | Dados são sintéticos; mas rotas recebem `customerCpf` do cliente — possível envio de CPF real pelo frontend sem máscara server-side |
| Desconexão wrangler/Express (webhooks não entregues) | Alto (pagamentos não compensam) | Alta | `index.mjs` stub não roteia pagamentos |

Risco LGPD/pagamento: o repositório trata CPF/CNPJ (`taxId`, `document`) e dados de cartão (`cardToken`). Embora os defaults sejam sintéticos, os endpoints aceitam esses dados do cliente. Não há evidência de criptografia de campos sensíveis em repouso nem de máscara obrigatória server-side (salvo `mascararCpfCnpj` em `orders.ts`, usado apenas no caminho alternativo de Supabase). Nenhum dado real de saúde está presente (o app não é sistema de saúde).

---

## 6. Pendências

- Confirmar branch e commit do repositório remoto (feito: main, d1bfd7e1).
- Recuperar documentação do repositório: `ARCHITECTURE_GAPS.md`, `CLOUDFLARE.md`, `DATABASE_AUDIT.md`, `INTEGRATION_AUDIT.md`, `PRODUCTION_READINESS_AUDIT.md`, `SECURITY_AUDIT.md`, `GGpixpay.md` estão presentes no commit.
- Validar se o worker implantado realmente serve `index.mjs` ou se há um build separado que expõe o Express (o `package.json` build gera `dist/server.cjs` para Node, não para Cloudflare Workers).
- Verificar variáveis de ambiente reais (não no repositório): `PAGBANK_TOKEN`, `PAGBANK_WEBHOOK_SECRET`, `GGPIX_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

---

## 7. Recomendações

1. **Adicionar autenticação e autorização server-side** em todas as rotas de pagamento e em `/gateway/switch` (JWT/sessão, verificação de papel admin/cidadao), antes de qualquer criação de cobrança.
2. **Corrigir carregamento da chave GGPIXAPI**: `ggpix-adapter.ts` deve ler `process.env.GGPIX_API_KEY` (ou via `SecretsManager`) e falhar fechado quando ausente.
3. **Exigir `PAGBANK_WEBHOOK_SECRET`**: `verifyWebhookSignature` deve rejeitar webhooks quando o segredo não estiver configurado (não permitir por padrão).
4. **Adicionar HMAC e idempotência para GGPIX webhooks**, ou ao menos rejeitar eventos duplicados por `externalId` com persistência.
5. **Implementar rate limiting** nos endpoints de pagamento (ex.: por IP/identidade) e limitar tentativas de criação de cobrança.
6. **Persistência confiável**: escrever pedidos e eventos de webhook no Supabase de forma síncrona ou com retry + dead-letter queue; não confiar apenas na memória.
7. **Adicionar idempotência-chave (Idempotency-Key)** nos endpoints `POST /pix/create` e `/credit-card/create` para evitar cobranças duplicadas por retry do cliente.
8. **Desacoplar processamento de comissões do webhook** (fila/background job) para evitar falhas em cascata e pagamento parcial.
9. **Alinhar o Worker Cloudflare**: o `main` do wrangler (`index.mjs`) deve encaminhar rotas de pagamento/webhook para o servidor, ou o build deve empacotar o Express para o worker; atualizar rotas para o domínio real `saude.defesai.com.br`.
10. **Definir contrato OpenAPI** para as APIs de pagamento com versionamento, padronização de erros, pagination e correlation ID.
11. **Adicionar retry/timeout e circuit breaker** em chamadas a PagBank/GGPIXAPI/Supabase.
12. **Incluir `PAGBANK_TOKEN`, `PAGBANK_WEBHOOK_SECRET`, `GGPIX_API_KEY` no `SECRET_REGISTRY`** e ler via `SecretsManager`, não diretamente de `process.env`.
13. **Remover defaults hardcoded de cliente** (nome/e-mail/CPF) e exigir validação dos campos obrigatórios.
14. **Guarda sandbox/produção**: impedir uso de `PAGBANK_ENV=sandbox` quando o ambiente for identificado como produção.

---

## 8. Prioridade

- **P0**: ausência de authN/authZ nas rotas de pagamento; chave GGPIX não carregada (gateway inoperante); webhook PagBank sem segredo aceito; replay de webhook GGPIX; desconexão wrangler/Express (webhooks não entregues).
- **P1**: rate limiting; persistência sem retry/DLQ; idempotência-chave na criação de cobrança; comissões síncronas no webhook; defaults hardcoded de cliente; `ipHash` hardcoded.
- **P2**: contrato OpenAPI versionado; retry/timeout/circuit breaker; segredos no `SECRET_REGISTRY`; guarda sandbox/produção; exposição de mensagens de erro internas.
- **P3**: documentação de arquitetura atualizada; monitoramento/alertas específicos de pagamento; máscara server-side obrigatória de CPF em gravações.

---

## 9. Próxima Ação

Abrir item de correção P0 para implementar middleware de autenticação/autorização nas rotas de pagamento (`/api/payments/*` e `/gateway/switch`) e corrigir o carregamento de `GGPIX_API_KEY` no `ggpix-adapter.ts`, com validação de que webhooks PagBank são rejeitados quando `PAGBANK_WEBHOOK_SECRET` não estiver configurado. Re-testar no commit d1bfd7e1 após a correção.

---

## 10. Critério de Conclusão

A pré-auditoria de backend estará concluída quando:
- Todas as rotas de pagamento e de alternância de gateway exigirem autenticação server-side válida (evidência em código + teste de rota sem token retorna 401/403).
- O adaptador GGPIXAPI ler `GGPIX_API_KEY` do ambiente/secrets e `isConfigured()` reflita isso (evidência em `ggpix-adapter.ts`).
- Webhooks PagBank sejam rejeitados sem `PAGBANK_WEBHOOK_SECRET` válido (evidência em `pagbank.ts`).
- Os webhooks `/api/webhooks/pagbank` e `/api/webhooks/ggpix` sejam efetivamente roteados no worker implantado (wrangler `main` alinhado ao servidor de pagamento).
- Nenhum dado real de saúde ou pagamento esteja presente no repositório (restrição LGPD mantida — dados sintéticos apenas).
- O relatório deste arquivo estiver salvo em `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/backend-architect-prj225-defesai-saude.md`.

---
*Relatório produzido pelo subagente Backend Architect (Hermes) com base exclusivamente no commit d1bfd7e1 do repositório Tokenizaa/DefesaAi_new e em arquivos locais do workspace.*
