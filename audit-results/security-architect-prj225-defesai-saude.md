# Relatório de Pré-Auditoria de Segurança — Security Architect

**Projeto:** PRJ-225 «DefesaI Saúde» (id interno: proj-1796009907055; auditoria vinculada: aud-1796009907603)  
**Repositório:** https://github.com/Tokenizaa/DefesaAi_new  
**Commit auditado:** d1bfd7e1 (branch: main, confirmado via `git ls-remote`)  
**URL do app:** https://saude.defesai.com.br/  
**Subagente:** security-architect (Hermes Agent)  
**Data:** 2026-11-30  
**Restrição LGPD:** apenas dados sintéticos utilizados; nenhum dado real de saúde ou pagamento acessado.

---

## 1. Maturidade (0-5)

**Maturidade: 2/5**

Justificativa: não é possível classificar como 4 ou 5, pois não há evidência verificável de controle de acesso nas rotas administrativas, não há CORS, não há headers de segurança (CSP/HSTS/X-Frame-Options/X-Content-Type-Options), o webhook GGPIXAPI não possui verificação de assinatura HMAC, o webhook PagBank aceita assinatura vazia em desenvolvimento (retorna `true` sem segredo), não há rate limiting e há vazamento de detalhes de erro em respostas HTTP. Os controles de criptografia e assinatura existentes são fortes (SecretsManager com AES-256-GCM, HMAC-SHA256 com `timingSafeEqual`, idempotência de webhook, tokenização de cartão), mas estão isolados na camada de pagamento; o restante da superfície exposta carece de controles básicos.

Para atingir maturidade 4 são necessários: autenticação/autorização em todas as rotas admin, CORS restrito, headers de segurança, HMAC obrigatório em todos os webhooks, rate limiting, tratamento genérico de erros e remoção de credenciais de teste do repositório.

---

## 2. Evidências

### 2.1 Secrets management (forte)
**Arquivo:** `src/server/shared/secrets/manager.ts`

- Linhas 46-59: `SECRET_REGISTRY` registra metadados de segredos (categoria, rotação, obrigatoriedade) incluindo `PAGBANK_SECRET`, `PAGBANK_WEBHOOK_SECRET`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE`, `ENCRYPTION_KEY`.
- Linhas 98-114: `LocalEncryptedBackend` criptografa segredos com AES-256-GCM (`createCipheriv('aes-256-gcm', ...)`), IV aleatório de 16 bytes e auth tag.
- Linhas 228-247: `auditLog` registra todo acesso a segredo (ação, chamador, sucesso, timestamp, ipHash) e publica no `eventBus` (tópico `AUDIT_LOG_RECORDED`).
- Linhas 372-387: `healthCheck()` reporta status por backend.

### 2.2 Webhook HMAC-SHA256 — PagBank (forte)
**Arquivo:** `src/server/integrations/pagbank.ts`

- Linhas 114-141: `verifyWebhookSignature()` calcula HMAC-SHA256 sobre o corpo bruto com `PAGBANK_WEBHOOK_SECRET` e compara com `crypto.timingSafeEqual` (ataque de timing mitigado).
- Linhas 541-553: `processWebhook()` bloqueia webhook quando assinatura inválida (`signatureValid: false` → `received: false`).
- Linhas 555-564: idempotência via `processedWebhookIds` Set — eventos duplicados ignorados.

**Arquivo:** `src/server/routes/payments.ts`

- Linhas 14-22: middleware de raw body capturado em `req.rawBody` para verificação de assinatura do webhook PagBank.
- Linhas 221-297: rota `POST /webhooks/pagbank` rejeita com HTTP 401 quando `signatureValid` é falso.

**Arquivo:** `src/server/integrations/gateway/webhook-handler.ts`

- Linhas 33-38: `detectGatewayFromPath()` mapeia `/api/webhooks/pagbank` → PagBank e `/api/webhooks/ggpix` → GGPIXAPI.
- Linhas 86-139: `processGatewayWebhook()` delega para o adapter correto e retorna `signatureValid`.

### 2.3 Tokenização de cartão (forte — dados de cartão não tocam o servidor)
**Arquivo:** `src/components/checkout/CreditCardForm.tsx`

- Linha 53: `VITE_PAGBANK_PUBLIC_KEY` usada apenas para inicializar o SDK PagSeguro no cliente.
- Linhas 158-177: `window.PagSeguroDirectPayment.createCardToken()` tokeniza cartão no navegador; o token é enviado ao backend, nunca o número/CVV.
- Linhas 411-414: badge de segurança "Dados criptografados TLS 256-bit — Tokenização PagBank".

### 2.4 Mascaramento de CPF/CNPJ (LGPD — minimização)
**Arquivo:** `src/server/integrations/pagbank/orders.ts`

- Linhas 19-28: `mascararCpfCnpj()` retorna CPF no formato `***` e CNPJ parcial.
- Linha 174: `tax_id_masked` armazenado em `metadata` do `payment_orders` (não o CPF bruto).

### 2.5 Dual-engine persistência com campo gateway (rastreabilidade)
**Arquivo:** `src/server/db/payment-repository.ts`

- Linha 141: campo `gateway` registrado no payload de `payment_orders` — essencial para não migrar pagamentos ao trocar gateway.
- Linhas 158-181: `persistWebhookEvent()` com idempotência por `pagbank_event_id` (coluna UNIQUE).

### 2.6 Configuração de ambiente (sem segredos hardcoded)
**Arquivo:** `.env.example`

- Todas as credenciais usam placeholders (`your-pagbank-token-here`, `your-service-role-key-here`, etc.).
- Linha 74: `PAYMENT_ACTIVE_GATEWAY="pagbank"` com comentário de uso em produção.

### 2.7 Rotas Cloudflare (webhooks expostos)
**Arquivo:** `wrangler.json` e `deploy/wrangler.json`

- Rotas `multa.emprestamais.shop/api/webhooks/pagbank` e `/api/webhooks/ggpix` expostas na zona `emprestamais.shop`.

---

## 3. Pontos Fortes

1. **SecretsManager centralizado** com registro de metadados, rotação programada, múltiplos backends (Env / Supabase Vault / Local Encrypted) e trilha de auditoria de acesso (`src/server/shared/secrets/manager.ts`).
2. **Criptografia AES-256-GCM** para segredos locais, com IV aleatório e auth tag (`src/server/shared/secrets/manager.ts`, linhas 98-114).
3. **Verificação de assinatura HMAC-SHA256** em webhooks PagBank com comparação em tempo constante (`crypto.timingSafeEqual`) (`src/server/integrations/pagbank.ts`, linhas 114-141).
4. **Idempotência de webhook** via `processedWebhookIds` e persistência por `pagbank_event_id` UNIQUE (`src/server/integrations/pagbank.ts` linhas 555-564; `src/server/db/payment-repository.ts` linhas 158-181).
5. **Tokenização de cartão no cliente** via PagSeguro DirectPayment — número, CVV e validade nunca transitam pelo servidor da DefesAi (`src/components/checkout/CreditCardForm.tsx`).
6. **Mascaramento de CPF/CNPJ** antes de persistir metadados de pagamento (`src/server/integrations/pagbank/orders.ts`, linhas 19-28).
7. **Nenhum segredo hardcoded** no repositório — `.env.example` usa placeholders; produção usa `wrangler secret put` (CLOUDFLARE.md).
8. **Campo `gateway` nos pedidos de pagamento** permite rastrear qual provedor criou cada pagamento, suporte à regra de não-migração ao trocar gateway (`src/server/db/payment-repository.ts`, linha 141).

---

## 4. Problemas Encontrados

### 4.1 Ausência total de autenticação/autorização nas rotas administrativas (CRÍTICO)
Nenhuma das rotas montadas em `server.ts` (linhas 210-230) possui middleware de autenticação. Rotas expostas sem controle de acesso:
- `POST /api/admin/payments/simulate-webhook` (`src/server/routes/admin.ts`, linhas 105-164) — permite forçar status de pagamento de qualquer caso.
- `POST /api/gateway/switch` (`src/server/routes/payments.ts`, linhas 477-489) — permite alterar o gateway de pagamento ativo em runtime.
- `GET /api/admin/payments` e `GET /api/admin/documents` — expõem CPF, e-mail, valores de pagamento de todos os casos.
- `POST /api/governance/manual-override` (`server.ts`, linhas 417-447) — permite alterar campos de caso com justificativa livre, sem verificação de identidade do especialista.

O `AuthContext` existe apenas no frontend (`src/core/auth/AuthContext.tsx`); o backend não valida JWT, sessão ou cookie em nenhuma rota.

### 4.2 Ausência de CORS e headers de segurança
Não há correspondência para `cors`, `helmet`, `content-security-policy`, `x-frame-options`, `x-content-type-options` ou `hsts` em nenhum arquivo do repo (busca retornou 0 matches). O Express usa apenas `express.json()` e `express.urlencoded()` (`server.ts`, linhas 206-207). Qualquer origem pode consumir a API; navegadores não recebem CSP, HSTS, nem proteção contra clickjacking.

### 4.3 Webhook GGPIXAPI sem verificação de assinatura (CRÍTICO)
**Arquivo:** `src/server/integrations/gateway/ggpix-adapter.ts`, linhas 242-263

O método `processWebhook()` do GGPIXAdapter não valida nenhuma assinatura:
- `_rawBody` e `_headers` são ignorados (prefixo `_` indica parâmetros não utilizados).
- Comentário na linha 261: `// GGPIXAPI não tem HMAC, idempotência por externalId`.
- `isDuplicate` é sempre `false` — não há detecção de replay.
- Um atacante que conheça o formato do payload pode injetar webhooks falsos com `status: COMPLETE` e `externalId: defesai_case_<qualquer>`, levando à confirmação indevida de pagamento e liberação de minuta jurídica (`src/server/routes/payments.ts`, linhas 404-452).

### 4.4 PagBank webhook aceita assinatura vazia em desenvolvimento
**Arquivo:** `src/server/integrations/pagbank.ts`, linhas 114-118

```ts
if (!this.webhookSecret) {
  logger.warn('...', 'PAGBANK_WEBHOOK_SECRET not configured, skipping signature verification');
  return true; // Permitir em desenvolvimento sem segredo
}
```

Quando `PAGBANK_WEBHOOK_SECRET` não está configurado, **todos** os webhooks são aceitos sem verificação. Em produção (conforme CLOUDFLARE.md) o segredo é configurado via wrangler, mas não há falha segura se o segredo sumir ou for resetado.

### 4.5 Detecção de gateway por path é frágil (bypass possível)
**Arquivo:** `src/server/integrations/gateway/webhook-handler.ts`, linhas 33-38

`detectGatewayFromPath()` usa `String.includes()`:
- Qualquer path contendo `pagbank` é roteado como PagBank, mesmo que não seja o path real do webhook.
- Um webhook enviado para `/api/webhooks/ggpix` com payload contendo `reference_id` seria detectado como PagBank via `detectGatewayFromPayload()` (linha 49), pois o fallback por payload ignora o path.

### 4.6 Raw body pode diferir do corpo assinado
**Arquivo:** `src/server/routes/payments.ts`, linha 223

```ts
const rawBody = (req as any).rawBody || JSON.stringify(req.body);
```

Se o middleware de raw body (linhas 14-22) não capturar o corpo (ex.: content-type não tratado), `JSON.stringify(req.body)` pode produzir serialização diferente do corpo original assinado pelo PagBank, causando falha de verificação de HMAC em requests legítimos ou aceitação de corpos adulterados.

### 4.7 Vazamento de detalhes de erro interno
Múltiplas rotas retornam `res.status(500).json({ error: error.message })`, expondo mensagens internas ao cliente. Exemplo: `src/server/routes/payments.ts` linhas 76, 121, 207, 296. Isso viola o princípio de "fail securely".

### 4.8 Estado em memória sem durabilidade
`PagBankIntegrationService` mantém `orders` (Map) e `processedWebhookIds` (Set) em memória (`src/server/integrations/pagbank.ts`, linhas 94-95). Reinício do worker perde o registro de webhooks processados (risco de reprocessamento) e ordens pendentes. A persistência em Supabase é best-effort (fire-and-forget, `payment-repository.ts`, linhas 56-67).

### 4.9 Credenciais de teste no `.env.example`
Linhas 51-52, 57-58, 94-97 contêm `ADMIN_TEST_PASSWORD`, `USER_TEST_PASSWORD`, `E2E_PASSWORD`, `E2E_ADMIN_PASSWORD`. Embora sejam placeholders no exemplo, a presença de senhas de teste versionadas é um anti-padrão.

### 4.10 IP hash estático nos logs de auditoria de pagamento
**Arquivo:** `src/server/routes/payments.ts`, linhas 285, 368

O campo `ipHash` é fixo (`'3a88c42b109e'`) em todos os registros de auditoria de pagamento, não refletindo o IP real do remetente. Isso prejudica rastreamento forense e detecção de origem de ataques.

### 4.11 Dados sensíveis em seed/demo
**Arquivo:** `server.ts`, linhas 61-182

O caso de demonstração (`sampleCaseDomain`) contém CPF (`123.456.789-00`), CNH, placa, email pessoal e endereço com aparência de dados reais. Embora o contexto diga que apenas dados sintéticos devem ser usados, este seed se passa por dados reais de um condutor.

---

## 5. Riscos (incluindo LGPD / pagamento)

| # | Risco | Severidade | Contexto | LGPD/Pagamento |
|---|-------|-----------|----------|----------------|
| R1 | Webhook GGPIXAPI não autenticado permite confirmação falsa de pagamento | Critical | Qualquer atacante pode injetar `status: COMPLETE` e liberar minutas jurídicas sem pagamento real | Pagamento — fraude financeira |
| R2 | Rotas admin sem autenticação permitem alterar gateway, simular pagamentos e expor dados de todos os casos | Critical | `/api/gateway/switch`, `/api/admin/payments/simulate-webhook`, `/api/admin/documents` abertos | LGPD — exposição de CPF/CNH/e-mail de todos os usuários |
| R3 | PagBank webhook aceito sem assinatura quando `PAGBANK_WEBHOOK_SECRET` ausente | High | Webhooks falsos aceitos se o segredo não estiver configurado | Pagamento — fraude de webhook |
| R4 | Nenhum header de segurança (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) | Medium | Aplicação exposta a clickjacking, XSS, MIME-sniffing | LGPD — dados de usuário expostos via iframe/XSS |
| R5 | Sem CORS configurado | Medium | Qualquer origem pode chamar a API a partir do navegador | LGPD — exfiltração via site malicioso |
| R6 | Vazamento de mensagens de erro internas | Medium | Stack traces/detalhes internos retornados ao cliente | Informação — reconnaissance para ataques |
| R7 | Estado em memória perdido em reinício; idempotência de webhook não persistida | Medium | Webhooks duplicados podem ser reprocessados após restart | Pagamento — cobrança duplicada/liberação duplicada |
| R8 | IP hash estático em logs de auditoria de pagamento | Low | Rastreamento forense comprometido | LGPD — responsabilização por acessos |
| R9 | Dados de cartão tokenizados no cliente, mas `cardToken` enviado sem validação de origem | Medium | Token de cartão pode ser reutilizado se interceptado | PCI-DSS/pagamento — uso indevido de token |
| R10 | Seed com dados sensíveis (CPF, CNH, placa, email) versionados | Low | Dados pessoais em repositório de código | LGPD — dados pessoais no repositório |

---

## 6. Pendências

1. Implementar middleware de autenticação (JWT/sessão) em todas as rotas `/api/admin/*`, `/api/gateway/*` e `/api/governance/*`.
2. Adicionar CORS com restrição de origens permitidas.
3. Adicionar headers de segurança: CSP, HSTS, X-Frame-Options: DENY, X-Content-Type-Options: nosniff.
4. Implementar verificação de assinatura HMAC (ou equivalente) para webhooks GGPIXAPI, ou rejeitar webhooks GGPIXAPI sem validação de origem.
5. Tornar `PAGBANK_WEBHOOK_SECRET` obrigatório — falhar fechado quando ausente (não retornar `true`).
6. Adicionar rate limiting em endpoints de pagamento, webhook e admin.
7. Sanitizar erros HTTP 500 — mensagem genérica ao cliente, detalhes apenas nos logs internos.
8. Persistir `processedWebhookIds` e ordens em Supabase (não apenas memória) para sobreviver a reinícios.
9. Substituir `ipHash` estático por hash real do IP do remetente nos logs de auditoria de pagamento.
10. Remover credenciais de teste do `.env.example` e do repositório.
11. Substituir seed de demonstração por dados sintéticos claramente identificados como tais.
12. Implementar direito ao esquecimento / exclusão de dados pessoais (LGPD) para casos e pagamentos.
13. Política de retenção de logs de auditoria e webhooks.

---

## 7. Recomendações

### 7.1 Imediatas (P0)
- **Autenticação admin:** Adicionar middleware `requireAuth` (validação de JWT ou sessão) em `src/server/routes/admin.ts` e `src/server/routes/payments.ts` (rotas `/gateway/switch`, `/payments/simulate-webhook`). O `AuthContext` do frontend deve ser espelhado no backend.
- **HMAC obrigatório GGPIXAPI:** Implementar assinatura de webhook GGPIXAPI (ex.: HMAC sobre corpo com `GGPIX_WEBHOOK_SECRET`) ou, no mínimo, validar IP de origem e exigir `externalId` conhecido antes de alterar status de pagamento.
- **Falha fechada PagBank:** Remover `return true` quando `PAGBANK_WEBHOOK_SECRET` não estiver configurado; rejeitar webhook com 401.

### 7.2 Curto prazo (P1)
- **Headers de segurança:** Adicionar `helmet`-like middleware ou headers manuais em `server.ts`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- **CORS:** Configurar `cors()` com origens whitelist (apenas `https://saude.defesai.com.br` e domínios admin autorizados).
- **Rate limiting:** `express-rate-limit` em `/api/payments/*`, `/api/webhooks/*`, `/api/admin/*`, `/api/gateway/*`.
- **Erros genéricos:** Substituir `error.message` por mensagens genéricas em respostas 500; registrar detalhes apenas em `logger.error`.

### 7.3 Médio prazo (P2)
- **Persistência de idempotência:** Migrar `processedWebhookIds` para Supabase (`payment_webhook_events` já existe) para sobreviver a reinícios.
- **IP hash real:** Extrair `req.ip` / `req.headers['x-forwarded-for']` e hashar antes de gravar em `auditLogs`.
- **LGPD:** Implementar endpoint de exclusão de dados pessoais (`DELETE /api/cases/:id` com anonimização de CPF/CNH/e-mail) e política de retenção de logs.
- **Monitoramento:** Alertas em webhooks falhados por assinatura inválida e tentativas de acesso não autenticado a rotas admin.

### 7.4 Boas práticas (P3)
- Substituir seed com dados sensíveis por sintéticos identificados (`CPF: 000.000.000-00` claramente fictício).
- Adicionar testes de segurança: webhook com assinatura inválida deve retornar 401; rota admin sem token deve retornar 401/403.
- Adicionar `PAGBANK_EMAIL` como obrigatório no registro de segredos (atualmente apenas `PAGBANK_TOKEN` é verificado em `client.server.ts` linha 29).

---

## 8. Prioridade

| Prioridade | Item | Prazo sugerido |
|------------|------|----------------|
| **P0** | Autenticação em rotas admin e gateway | Imediato |
| **P0** | HMAC obrigatório em webhooks GGPIXAPI e PagBank (falha fechada) | Imediato |
| **P1** | Headers de segurança + CORS restrito | 1 sprint |
| **P1** | Rate limiting em pagamentos/webhooks/admin | 1 sprint |
| **P1** | Erros genéricos (sem vazamento interno) | 1 sprint |
| **P2** | Persistência de idempotência em Supabase | 2 sprints |
| **P2** | IP hash real em auditoria de pagamento | 2 sprints |
| **P2** | LGPD: exclusão de dados + retenção de logs | 2 sprints |
| **P3** | Seed sintético, testes de segurança, monitoramento | Contínuo |

---

## 9. Próxima Ação

Executar correções P0: adicionar middleware de autenticação JWT/sessão nas rotas administrativas (`src/server/routes/admin.ts`, `src/server/routes/payments.ts` rotas `/gateway/switch` e `/payments/simulate-webhook`) e tornar a verificação de HMAC obrigatória em ambos os webhooks (PagBank e GGPIXAPI), rejeitando com HTTP 401 quando a assinatura estiver ausente ou inválida. Após aplicação, re-auditar o commit resultante para confirmar maturidade ≥ 3.

---

## 10. Critério de Conclusão

A pré-auditoria estará concluída quando:

1. Todas as rotas `/api/admin/*`, `/api/gateway/switch` e `/api/governance/manual-override` retornarem HTTP 401/403 sem token válido (evidência: teste de requisição sem autenticação).
2. Webhooks PagBank e GGPIXAPI rejeitarem HTTP 401 quando a assinatura estiver ausente ou inválida (evidência: requisição com assinatura incorreta).
3. Headers de segurança (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) presentes na resposta HTTP da aplicação.
4. CORS configurado com origens restritas.
5. Rate limiting ativo em endpoints de pagamento e webhook.
6. Nenhum segredo ou credencial de teste versionado no repositório.
7. Relatório atualizado com evidências de código dos itens corrigidos e maturidade reavaliada ≥ 3.

---

**Arquivo salvo:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/security-architect-prj225-defesai-saude.md`
