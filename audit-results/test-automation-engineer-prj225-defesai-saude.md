# Pré-Auditoria de Testes — Test Automation Engineer

**Projeto:** PRJ-225 «DefesaI Saúde» (id interno: proj-1796009907055; auditoria vinculada: aud-1796009907603)  
**Repositório auditado:** https://github.com/Tokenizaa/DefesaAi_new  
**Branch:** `main` (confirmado via `git ls-remote`)  
**Commit:** `d1bfd7e1f35141a200f44495e8ec89e5e9526d72` — `feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters...`  
**Clonado em:** `/home/lg/.hermes/cache/scratch/defesai-prj225-audit` (checkout de `FETCH_HEAD`, commit `d1bfd7e1`)  
**Subagent:** test-automation-engineer (domínio: testes — automação unitária, integração, E2E, cobertura, CI, flakiness)  
**Resultado salvo em:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/test-automation-engineer-prj225-defesai-saude.md`  

---

## 1. Maturidade (0-5)

**Maturidade: 1**

Justificativa: não há evidência verificável de prática de automação de testes consolidada. Não existem 4 nem 5 porque não há runner de testes configurado, não há script de teste, não há CI de testes, não há E2E, e os poucos arquivos de teste existentes não são executáveis no estado atual (vitest não é dependência declarada). Os únicos artefatos de teste são 2 arquivos de unidade que importam `vitest` (não declarado) e 3 suítes autônomas não integradas a nenhum runner/CI.

---

## 2. Evidências

### 2.1 Ausência de runner de testes e de script de teste
`package.json` (raiz do commit `d1bfd7e1`):

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "build": "vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs",
    "start": "node dist/server.cjs",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit"
  },
  "dependencies": { ... },
  "devDependencies": {
    "@types/node": "^22.14.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.1.14",
    "tsx": "^4.21.0",
    "typescript": "~5.8.2",
    "vite": "^6.2.3",
    "@types/express": "^4.17.21"
  }
}
```

- Não há script `"test"`.
- `vitest`, `playwright`, `jest`, `puppeteer` NÃO estão declarados (nem em `dependencies` nem em `devDependencies`).
- Os testes de unidade importam `vitest`, que portanto não resolve no estado atual do repo.

### 2.2 Testes de unidade existentes (não executáveis / não integrados)
- `src/lib/api/tests/client.test.ts` — `import { vi } from 'vitest';` (suite `ApiClient`: auth, métodos HTTP, retry, timeout, abort).
- `src/server/services/tests/settings-service.test.ts` — `import { vi } from 'vitest';` (suite `SettingsService`: máscara de segredos, validação, reset, auditoria).

### 2.3 tsconfig exclui arquivos de teste da tipagem/build
`tsconfig.json`:

```json
"exclude": [
  "node_modules",
  "dist",
  "**/*.test.ts",
  "**/tests/**"
]
```

Consequência: `tsc --noEmit` (o script `lint`) não valida os arquivos de teste; eles ficam fora do gate de build.

### 2.4 "Suítes de teste" autônomas (não rodam em runner, não estão em CI)
- `src/server/commercial/commercial-test-suite.ts` — `runCommercialTestSuite()` com 15 casos (COMMERCIAL-001..005, REFERRAL-001..010), retorna um resumo em memória; não é invocado por nenhum teste nem por CI.
- `src/server/knowledge/rag-test-suite.ts` — `runRagTestSuite()` com 13 casos (RAG-001..RAG-013), usa serviços reais (embedding, busca, ingestion); não é invocado por CI.
- `src/server/workers/tests/marketing-cycle.smoke.ts` — smoke assert-based (`node:assert`), cabeçalho diz `Executar: npx tsx src/server/workers/tests/marketing-cycle.smoke.ts`; não está em CI.

### 2.5 Ausência de E2E e de CI
- Não existe `playwright.config.ts`, `vitest.config.ts`, pasta `e2e/`, nem arquivos `*.spec.*` / `*.test.*` adicionais além dos 2 citados.
- Não existe diretório `.github` → sem GitHub Actions → sem CI de testes.
- Nenhuma configuração de cobertura (nyc/istanbul/c8/vitest coverage) encontrada.

### 2.6 Credenciais de teste e chaves de pagamento no `.env.example`
`.env.example` (commit `d1bfd7e1`) contém, entre outras:

```
# E2E ADMIN TESTE
ADMIN_TEST_LOGIN="admin-test@example.com"
ADMIN_TEST_PASSWORD="admin-test-password"
# E2E USER TESTE
USER_TEST_LOGIN="user-test@example.com"
USER_TEST_PASSWORD="user-test-password"
# E2E TEST CREDENTIALS
E2E_USER="test@example.com"
E2E_PASSWORD="test-password"
E2E_ADMIN_USER="admin@example.com"
E2E_ADMIN_PASSWORD="admin-password"
# PAGBANK
PAGBANK_TOKEN="your-pagbank-token-here"
PAGBANK_ENV="sandbox"
# GGPIXAPI
GGPIX_API_KEY="your-ggpix-api-key-here"
PAYMENT_ACTIVE_GATEWAY="pagbank"
```

São valores de exemplo (placeholders), mas expõem o padrão de credenciais de teste e chaves de gateway versionadas no repositório.

### 2.7 Gateway de pagamento (contexto do commit auditado)
O commit `d1bfd7e1` implementa a camada de gateway de pagamento (não um sistema de saúde):
- `src/server/integrations/gateway/pagbank-adapter.ts` — PagBank/PagSeguro (PIX + cartão de crédito).
- `src/server/integrations/gateway/ggpix-adapter.ts` — GGPIXAPI (apenas PIX In).
- `src/server/integrations/gateway/webhook-handler.ts` — normalização de webhooks.
- Comentário em `ggpix-adapter.ts`: *"Não há assinatura HMAC — identificação por externalId e idempotência"*.

### 2.8 Documentação de auditoria presente no repo (não é teste automatizado)
`PRODUCTION_READINESS_AUDIT.md`, `SECURITY_AUDIT.md`, `INTEGRATION_AUDIT.md`, `DATABASE_AUDIT.md`, `DEAD_CODE_AUDIT.md`, `ARCHITECTURE_GAPS.md`, `CLOUDFLARE.md`, `GGpixpay.md`. Nenhuma descreve estratégia, cobertura ou CI de testes automatizados.

---

## 3. Pontos fortes

- Existe pelo menos alguma cobertura de unidade escrita com `vitest` (2 arquivos: `client.test.ts` e `settings-service.test.ts`), cobrindo `ApiClient` (retry/backoff/timeout/abort) e `SettingsService` (máscara de segredos, validação de tipos, idempotência de upsert).
- `SettingsService` testa explicitamente máscara de segredos no frontend vs. acesso real no backend (`getSettingValue`) — relevante para LGPD/segredos.
- `commercial-test-suite.ts` e `rag-test-suite.ts` documentam cenários numerados (COMMERCIAL-*, REFERRAL-*, RAG-*) com expected/actual e taxas de sucesso — bom ponto de partida para suítes formais.
- `marketing-cycle.smoke.ts` usa asserts e proteção contra reentrancy (traveler guard) — boola lógica de smoke.

---

## 4. Problemas encontrados

| # | Problema | Evidência |
|---|----------|-----------|
| P4.1 | Nenhum runner de testes instalado ou declarado | `package.json` sem `vitest`/`playwright`/`jest`; `node_modules` ausente no clone; sem script `"test"` |
| P4.2 | Nenhuma CI de testes | Ausência do diretório `.github` no commit `d1bfd7e1` |
| P4.3 | Testes de unidade não executíveis | `client.test.ts` / `settings-service.test.ts` importam `vitest`, que não é dependência; sem `vitest.config.ts` |
| P4.4 | Testes excluídos do gate de build | `tsconfig.json` exclui `**/*.test.ts` e `**/tests/**`; `lint` (`tsc --noEmit`) não os valida |
| P4.5 | Suítes autônomas não integradas | `commercial-test-suite.ts`, `rag-test-suite.ts`, `marketing-cycle.smoke.ts` não são invocados por runner nem CI |
| P4.6 | Zero testes E2E | Sem Playwright/Puppeteer, sem `playwright.config.ts`, sem pasta `e2e/`; app `https://saude.defesai.com.br/` não tem cobertura de navegador |
| P4.7 | Nenhuma configuração de cobertura | Sem nyc/c8/vitest coverage; sem relatórios de cobertura |
| P4.8 | Divergência de escopo do repositório | Projeto se chama "DefesaI Saúde" (URL `https://saude.defesai.com.br/`), mas o repo `DefesaAi_new` é um gateway de pagamento/admin (PagBank/GGPIXAPI, "Adeus Multa"); repos `DefesaI-Saude-app` e `Defesai-Saude` retornam 404 |

---

## 5. Riscos (incluindo LGPD/pagamento)

**R01 — Pagamento sem validação automatizada (P0).** O commit auditado é precisamente a camada de gateway (PagBank + GGPIXAPI, PIX e cartão de crédito). Não há testes que cubram criação de cobrança PIX, cartão, webhooks, conciliação, estorno ou idempotência de pagamento. Um regressão no gateway pode atingir produção sem detecção.

**R02 — Webhook GGPIXAPI sem assinatura HMAC (P0).** `ggpix-adapter.ts` declara: *"Não há assinatura HMAC — identificação por externalId e idempotência"*. Sem HMAC e sem testes de webhook, há risco de webhooks falsificados e de duplicidade de crédito não detectada por testes.

**R03 — Credenciais de teste e chaves de gateway versionadas (P1).** `.env.example` expõe `PAGBANK_TOKEN`, `GGPIX_API_KEY`, `ADMIN_TEST_*`, `E2E_*`. Embora sejam placeholders, o padrão de versionar credenciais (mesmo de exemplo) é inadequado para um gateway de pagamento; combina com ausência de testes de segurança.

**R04 — Dados de saúde/pagamento sem isolamento de teste (P1).** Restrição LGPD: usar apenas dados sintéticos. Como não há fábricas de dados de teste isoladas nem seed controlado, qualquer teste futuro que toque pagamentos ou cadastros risco usar/vazar dados reais ou acoplar testes a dados compartilhados (flakiness + vazamento LGPD).

**R05 — Nenhum teste E2E para o fluxo de checkout/pagamento (P1).** O fluxo de pagamento (money path) é exatamente o que mais precisa de E2E (pirâmide: o risco está na integração). Não existe.

**R06 — Sem CI, sem detecção precoce de regressão (P2).** Sem `.github`, merges não são bloqueados por testes; regressões só são descobertas manualmente ou em produção.

**R07 — Contexto de projeto inconsistente (P2).** O repositório auditado não é um sistema de saúde; a URL do app e o nome do projeto não batem com o conteúdo do repo. Risco de auditar o repositório errado ou de cobrir testes de um domínio que não existe neste commit.

---

## 6. Pendências

- Adicionar runner de testes (`vitest` para unidade/integração; `playwright` para E2E) a `package.json` e criar script `"test"`.
- Criar `vitest.config.ts` e remover a exclusão de `**/*.test.ts` / `**/tests/**` do `tsconfig.json` (ou manter exclusão do build mas incluir nos testes).
- Criar `.github/workflows/test.yml` com CI de testes (unit + integração + E2E), sharding para E2E, retenção de artefatos (trace/screenshot/vídeo) em falha.
- Migrar as 3 suítes autônomas (`commercial-test-suite.ts`, `rag-test-suite.ts`, `marketing-cycle.smoke.ts`) para o runner escolhido e integrá-las à CI.
- Implementar testes E2E de Playwright para o fluxo de pagamento/checkout (PIX e cartão) com fixtures de autenticação via API e dados sintéticos.
- Adicionar testes de webhook de pagamento, incluindo validação de assinatura HMAC (PagBank) e idempotência (GGPIXAPI).
- Remover/ocultar credenciais de teste e chaves de gateway de `.env.example` (ou movê-las para segredos de CI, nunca versionar valores reais).
- Definir política de dados sintéticos para cumprir a restrição LGPD (nenhum dado real de saúde/pagamento em testes).

---

## 7. Recomendações

1. **(P0)** Instalar e configurar `vitest` + `playwright`; criar `vitest.config.ts` e `playwright.config.ts` com `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`; `retries: 0` em CI (merge-blocking).
2. **(P0)** Cobrir o gateway de pagamento com testes de unidade/integração (criação PIX, cartão, webhooks, estorno, idempotência) e E2E de checkout (sem dados reais — dados sintéticos apenas).
3. **(P0)** Implementar CI em `.github` com falha-bloqueante (`fail-fast: false`, shards E2E, upload de artefatos de falha).
4. **(P1)** Migrar as suítes autônomas existentes para o runner e torná-las parte da CI.
5. **(P1)** Adicionar fábricas de dados via API (setup através da API, asserção pela UI) e worker-scoped auth, evitando dados compartilhados entre testes (isolação e LGPD).
6. **(P2)** Adicionar medição de cobertura e métricas de saúde da suíte (pass rate, duração, flake rate).
7. **(P3)** Padronizar seletores por role/label e `data-testid`; proibir `waitForTimeout`/sleeps.

---

## 8. Prioridade

- **P0:** Nenhum runner/CI de testes; pagamento sem testes automatizados; webhook GGPIXAPI sem HMAC e sem testes.
- **P1:** Credenciais/chaves versionadas; dados de teste não isolados (LGPD); ausência de E2E do money path.
- **P2:** Ausência de cobertura e métricas; suítes autônomas não integradas; divergência de escopo do repositório.
- **P3:** Padronização de seletores e proibição de sleeps.

---

## 9. Próxima ação

Clonar/checkout do commit `d1bfd7e1`, rodar `npm install` e tentar executar os testes existentes para confirmar que falham por falta de `vitest` (evidência de execução), então abrir um issue/plano de trabalho para implementar runner de testes, CI de testes e cobertura do gateway de pagamento com dados sintéticos, priorizando P0.

---

## 10. Critério de conclusão

A pré-auditoria está concluída quando:
- O relatório estiver salvo em `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/test-automation-engineer-prj225-defesai-saude.md` com todos os 10 campos obrigatórios preenchidos.
- Todos os caminhos e trechos de código citados terem sido verificados contra o commit `d1bfd7e1` (feito via `git clone` do commit, leitura de arquivos e `grep`).
- As recomendações e prioridades estiverem alinhadas aos padrões do Test Automation Engineer (sem sleeps, testes próprios de dados, seletores de papel/label, CI como ponto de bloqueio, artefatos de falha, dados sintéticos por LGPD).

**Nota de execução:** não foi possível executar os testes de unidade porque `vitest` não é dependência declarada e `node_modules` não está presente no clone raso; a não-executabilidade dos testes foi confirmada por inspeção estática de `package.json`, `tsconfig.json` e ausência de `.github`/runner.
