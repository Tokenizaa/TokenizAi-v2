# Pré-Auditoria — Test Automation Engineer — PRJ-226 «MaisClientes v3.2 / MapScrape»

**Projeto**: PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Nome**: MaisClientes v3.2 / MapScrape
**Repositório**: https://github.com/Tokenizaa/MaisClientes-v3.2
**Branch auditado**: `main` (confirmado: `remotes/origin/HEAD -> origin/main`; clone local em `/home/lg/.hermes/cache/scratch/maisclientes`)
**Commit auditado**: `378503f92a41a1d5b6964008e294351c374db884` — `docs(scraper): document browser reconnect and recovery boundary`
**App URL**: https://mais-clientes-v2.vercel.app/ | **API URL**: https://maisclientes-api.olfnetto.workers.dev
**Especialista**: Test Automation Engineer (Agência Agency Agents — divisão testing)
**Domínio da delegação**: testes — unitários, integração, E2E (Playwright/Puppeteer), pasta `tests/`, cobertura, CI de testes, flakiness.
**Restrição LGPD**: apenas dados sintéticos em quaisquer demonstrações; nenhum dado real de usuário acessado nesta avaliação (revisão estática do commit).
**Subagent_id**: hermes-test-automation-engineer-prj226-378503f9

---

## 1. Maturidade (0-5)

**Maturidade: 2 / 5**

Regra aplicada: maturidade 4 ou 5 apenas com evidência verificável de arquivos e trechos de código do commit 378503f9. Nenhum critério de nível 4 ou 5 é atendido por evidência verificável no commit.

| Nível | Critério | Status em 378503f9 |
|-------|----------|--------------------|
| 0 | Sem testes automatizados | Não — existem testes unitários e SQL |
| 1 | Testes ad-hoc, execução manual ocasional | Não — suíte `npm test` e `npm run test:e2e` existem |
| 2 | Testes unitários/integração automatizados rodando localmente; sem CI; E2E frágil ou ausente | **Sim — nível atual** |
| 3 | Testes em CI; E2E determinista (sem sleeps, dados isolados); cobertura reportada | Não — não há `.github/workflows`; E2E é script monolítico com `waitForTimeout` e estado compartilhado; sem cobertura |
| 4 | Pirâmide completa: fixtures via API, seletores de role/data-testid, sem sleeps, artifacts de falha (trace/screenshot/vídeo), retries como medição de flake, sharding paralelo | Não — ausência total de `playwright.config.ts`, `vitest.config.ts`, CI, artifacts |
| 5 | Nível 4 + métricas de suíte (pass rate, flake rate, duração p95), quarentena de flakes, execução seletiva por impacto | Não — sem base de nível 4 |

Justificativa: o repositório tem 3 arquivos de teste unitário (Node `node:test`) e 2 testes de integração SQL transacionais — prática de teste real, determinística e rápida. Porém, a suíte E2E (`tests/commercial_e2e.test.mjs`) é um script único e monolítico com 12 "testes" que compartilham estado, cheios de `waitForTimeout` (hard sleeps), sem runner `@playwright/test`, sem fixtures de API, sem artifacts de falha, e não é executado por qualquer pipeline (zero CI/CD, comprovado pela ausência de `.github/workflows` no commit). Sem CI, não há execução automática, nem cobertura, nem gate de qualidade. Portanto o nível é 2: testes existem, mas a automação de testes não é um sistema confiável.

---

## 2. Evidências (arquivos e trechos do commit 378503f9)

| # | Arquivo:linha | Trecho / excerto | Achado |
|---|---------------|------------------|--------|
| E1 | `package.json:6-16` | `"test": "node --import tsx --test src/server/scraper/normalizer.test.ts src/shared/scrape-progress.test.ts src/server/web-intelligence.test.ts"`; `"test:e2e": "node tests/commercial_e2e.test.mjs"` | Dois scripts de teste existem, mas não há script `ci`, `test:ci`, cobertura ou deploy; nenhum é acionado por pipeline |
| E2 | `package.json:43-44` | `"playwright": "^1.64.1"`, `"puppeteer": "^25.16.0"` (devDependencies); `"puppeteer-core": "^25.16.0"` (dependencies) | Playwright e Puppeteer estão instalados, mas Puppeteer é usado para raspagem (`src/server/scraper/`), não para testes |
| E3 | `tests/commercial_e2e.test.mjs:1-2` | `import { chromium } from 'playwright'; import assert from 'node:assert';` | E2E usa o pacote bruto `playwright`, não o runner `@playwright/test` — sem `test()`, fixtures, paralelismo, retry, traces |
| E4 | `tests/commercial_e2e.test.mjs:8-14` | `runCommercialTests()` único; exige `E2E_BASE_URL`, `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_ALLOW_DESTRUCTIVE_TESTS === 'true'` | 12 "testes" em uma única função assíncrona com estado compartilhado entre si (teste 11 exclui a oportunidade criada no teste 4; teste 10 recarrega e re-autentica via UI) |
| E5 | `tests/commercial_e2e.test.mjs:17-20,38` | `const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', ...] }); ... await page.waitForTimeout(2000);` | Login via UI em cada execução com credenciais reais (`E2E_EMAIL`/`E2E_PASSWORD`) — viola "setup via API, assert via UI" e a restrição de dados sintéticos |
| E6 | `tests/commercial_e2e.test.mjs:38,52,78,84,90,121,131,135,151,152,165,171,172,182,194,206,207,210,221,230,246,247,253,258,289,300,301,311` | `await page.waitForTimeout(2000)`; `await page.waitForTimeout(1000)`; `await page.waitForTimeout(400)`; etc. (vários) | Hard sleeps em dezenas de pontos — espera por relógio, não por condição (regra crítica: zero `waitForTimeout`) |
| E7 | `tests/commercial_e2e.test.mjs:29` | `await page.goto(BASE_URL, { waitUntil: 'networkidle' }); | `networkidle` é pouco confiável para SPAs (terceiros travam a navegação); não espera estado da aplicação |
| E8 | `tests/commercial_e2e.test.mjs:50,55,119,134,149,150,174,177,200,203,213,233,271,276` | `button:has-text("Base de Leads")`, `input[type="email"]`, `text=Informações Cadastrais`, `select`, `div:has-text(...)`, `input[placeholder="0,00"]` | Seletores CSS/fragilíssimos predominam; `data-testid` aparece só em parte (`open-lead-modal-btn`, `kanban-lead-btn`) — uso inconsistente |
| E9 | `tests/commercial_e2e.test.mjs:322-323` | `await browser.close(); console.log('🎉 TODOS OS 12 TESTES PLAYWRIGHT E2E FORAM EXECUTADOS E APROVADOS COM SUCESSO!');` | Um `assert` que falhar aborta todo o script (cascade) e não há contagem de passar/falhar, nem artifacts (trace/screenshot/vídeo) no erro |
| E10 | `src/server/scraper/normalizer.test.ts:1-2` | `import test from 'node:test'; import assert from 'node:assert/strict';` + 12 testes de parse de endereço/place ID/coordenadas | Teste unitário determinístico, sem sleeps, funções puras — bom, mas escopo restrito a utilitários de scraper |
| E11 | `src/shared/scrape-progress.test.ts:1-24,24-40` | `function job(overrides) {...}` com `id: 'job_test_12345678'`, `user_id: 'user_test'`; 10 testes de `calculateScrapeProgressPercent`/`isFeedExhaustedJob` | Dados sintéticos fixos, determinísticos; testa regra de progresso de coleta |
| E12 | `src/server/web-intelligence.test.ts:11-34,37-108` | `describe('Web Intelligence — URL Validation...')` + `describe('Web Intelligence — Analysis & Qualification Engine')` com `samplePlace` sintético | Testa validação/normalização de URL e geração de inteligência comercial com dados sintéticos (`Restaurante & Hamburgueria Brasa Nobre`) |
| E13 | `supabase/tests/atomic_scrape_candidate_persistence.sql:1-6,157-159` | `-- All fixture rows are rolled back; no production data is retained.` / `begin; ... do $test$ ... end $test$; rollback;` | Teste de integração SQL transacional, isolado (`gen_random_uuid()` para usuário/job/sessão), sem resíduo |
| E14 | `supabase/tests/scrape_job_atomic_persistence.sql:29-33,89-93` | `select * into v_lease from public.claim_scrape_job_lease(...)`; `if v_lease.acquired is distinct from false then raise exception 'a second worker unexpectedly acquired an active job lease';` | Testa exclusão de lease de job (concorrência) e persistência atômica de lugar |
| E15 | (prova negativa) `.github/` | `ls .github` → `No such file or directory` (clone do commit 378503f9); `find` por `*workflow*` retornou zero (auditoria DevOps) | Não existe CI/CD: nenhum GitHub Actions, Jenkins, GitLab CI; testes não rodam em push/PR |
| E16 | (prova negativa) `playwright.config.ts`, `vitest.config.ts` | Ausentes no listagem da raiz do commit; `search_files` por `vitest\|playwright.config\|@testing-library\|jest\|cypress` só alcançou `package.json:15` (`test:e2e`) | Nenhum runner de testes configurado; nenhuma cobertura (c8/nyc/vitest coverage) com thresholds |

---

## 3. Pontos Fortes

1. **Testes unitários determinísticos existem e rodam localmente**: `normalizer.test.ts` (12 testes de parse de endereço/place ID/coordenadas), `scrape-progress.test.ts` (10 testes de percentual de progresso e exaustão de feed) e `web-intelligence.test.ts` (8 testes em 2 `describe`) usam `node:test` + `node:assert/strict`, funções puras, sem sleeps, dados sintéticos. (E10-E12)
2. **Testes de integração SQL bem construídos**: `atomic_scrape_candidate_persistence.sql` e `scrape_job_atomic_persistence.sql` são transacionais (`begin;` ... `rollback;`), usam IDs sintéticos via `gen_random_uuid()`, testam idempotência, rejeição de duplicados e exclusão de lease de job (concorrência entre workers). Não deixam resíduo em produção. (E13-E14)
3. **Suíte E2E cobre a jornada crítica (dinheiro)**: login → Base de Leads → ficha do lead → 4 abas → inteligência comercial → Kanban (criar/mover etapa/valor/decisor) → registro de contato → persistência após reload → exclusão → responsividade mobile 375x812. (E4)
4. **Guard contra execução acidental destrutiva**: a E2E lança erro se `E2E_ALLOW_DESTRUCTIVE_TESTS !== 'true'`. (E4)
5. **Uso parcial de `data-testid`** seletores estáveis (`open-lead-modal-btn`, `kanban-lead-btn`) em elementos-chave da E2E, alinhado à convenção de escape-hatch. (E8)
6. **Testes versionados no repositório** no commit 378503f9, ramo `main`, verificáveis por caminho:linha.

---

## 4. Problemas Encontrados

### P0 — Críticos (automação de testes)

**T1. E2E é um script monolítico sem isolamento de teste.** `tests/commercial_e2e.test.mjs` é uma única função `runCommercialTests()` com 12 "testes" sequenciais que compartilham o mesmo browser/context/page. O teste 11 exclui a oportunidade criada no teste 4; o teste 10 recarrega a aplicação; se qualquer `assert` falhar cedo, os testes restantes não executam e o estado fica sujo. Não há `test()` individuais, nem `beforeEach/afterEach`. (E4, E9)

**T2. Hard sleeps em toda a E2E.** `page.waitForTimeout(2000)`, `waitForTimeout(1000)`, `waitForTimeout(400)`, `waitForTimeout(500)`, `waitForTimeout(600)`, `waitForTimeout(300)`, `waitForTimeout(1500)` — espera por relógio, não por condição (elemento, resposta de rede, mudança de URL). É a principal causa de flake: falso positivo em máquinas rápidas, falso negativo em CI mais lenta. (E6)

**T3. Sem runner de testes E2E configurado.** A E2E usa `import { chromium } from 'playwright'` (pacote bruto), não `@playwright/test`. Consequências verificáveis: sem fixtures, sem execução paralela, sem retry, sem traces/vídeo/screenshots em falha, sem `test-results`, sem `forbidOnly`. Não existe `playwright.config.ts` no commit. (E3, E9, E16)

**T4. Setup de estado pela UI com credenciais reais.** Cada execução faz login pelo formulário (`input[type="email"]`, `input[type="password"]`, `button[type="submit"]`) com `E2E_EMAIL`/`E2E_PASSWORD` reais. Viola "setup através da API, assert através da UI" e a restrição LGPD (credenciais/dados reais, não sintéticos). (E5)

**T5. Zero CI de testes.** Ausência total de `.github/workflows` (prova negativa: `ls .github` falhou; devops audit confirmou zero workflows). `npm test`, `npm run test:e2e` e `npm run lint` nunca rodam automaticamente em push/PR. Regressões só são detectadas se alguém lembrar de executar manualmente. (E15)

**T6. Sem cobertura de testes.** Nenhuma ferramenta de cobertura (c8, nyc, vitest coverage), nenhum threshold, nenhum relatório. Não se sabe quais linhas/ramos estão cobertos. (E16)

**T7. Seletores frágeis predominam na E2E.** `button:has-text("...")`, `input[type="email"]`, `text=...`, `div:has-text(...)`, `select`, `input[placeholder="..."]`. O `data-testid` é usado de forma inconsistente (só em parte dos elementos). (E8)

**T8. `waitUntil: 'networkidle'` na navegação.** SPA React 19 com scripts de terceiros pode nunca atingir `networkidle`, ou atingi-lo antes da hidratação — navegação não tem sinal de prontidão da aplicação. (E7)

**T9. E2E destrutivo contra URL real do app.** Exige `E2E_BASE_URL` (apontando ao aplicativo ao vivo) e cria/exclui oportunidades reais. Sem ambiente de teste isolado, sem dados sintéticos por teste. (E4, E5)

**T10. Puppeteer instalado mas sem suíte de teste Puppeteer.** `puppeteer`/`puppeteer-core` são dependências; `.puppeteerrc.cjs` configura apenas `cacheDirectory` — usado para raspagem (`src/server/scraper/`), não para automação de testes. (E2)

---

## 5. Riscos

| Risco | Fonte | Impacto | Probabilidade |
|-------|-------|---------|---------------|
| Flake da E2E mascarando regressão (ou bloqueando merge injustamente) | Hard sleeps + estado compartilhado + sem retry | Alto (falso positivo/negativo) | Alta |
| Regressão chega à produção sem ser detectada | Sem CI; testes não rodam em push/PR | Alto (erros 1101 já documentados em `ARCHITECTURE.md`) | Alta |
| Cascata de falha: um `assert` aborta os 11 "testes" restantes | Script monolítico, `node:assert` hard abort | Médio (cobertura incompleta por execução) | Alta |
| Credenciais reais expostas e dados reais alterados na E2E destrutiva | `E2E_EMAIL`/`E2E_PASSWORD` vs app ao vivo | Médio/Alto (LGPD + integridade de dados) | Média |
| Nenhum sinal de saúde da suíte (pass rate, flake rate, duração) | Sem CI, sem cobertura, sem artifacts | Médio (decisões às cegas) | Alta |
| Nenhum teste de API, auth, rotas, Worker ou Durable Object | Apenas 3 testes unitários de utilitários + 2 SQL | Médio (área crítica sem cobertura: autenticação quebrada no Worker, P0 nos outros laudos) | Média |

---

## 6. Pendências

1. Migrar `tests/commercial_e2e.test.mjs` para `@playwright/test` com `test()` blocos individuais, isolados, com dados próprios por teste.
2. Eliminar todos os `page.waitForTimeout`; aguardar condições (resposta de API, visibilidade de elemento, mudança de URL).
3. Substituir login via UI por setup de estado via API (usuário sintético, cookies/token via API) — dados sintéticos, conforme restrição LGPD.
4. Criar `playwright.config.ts` com `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, `outputDir: 'test-results'`.
5. Criar pipeline de CI (GitHub Actions) rodando `lint` (`tsc --noEmit`), `test` (unitários) e `test:e2e` em push e PR para `main`.
6. Adicionar cobertura de testes com thresholds (unitário + integração).
7. Criar fixtures de API para dados de teste (usuário, job, lead) e não dependir de seed compartilhado.
8. Padronizar seletores: `getByRole`/`getByLabel` primeiro, `data-testid` como escape hatch, nunca CSS frágil.
9. Definir orçamento de execução da suíte E2E (< 10 min com sharding) e métricas (pass rate, flake rate).
10. Criar processo de quarentena de flakes com root-cause em até 24h.

---

## 7. Recomendações

### Imediatas (P0)
- **Criar CI de testes**: `.github/workflows/ci.yml` executando `npm run lint`, `npm test` e `npm run test:e2e` em todo push e PR para `main`; merge bloqueado se falhar.
- **Estabilizar a E2E**: remover todos os `waitForTimeout`; separar os 12 cenários em testes `@playwright/test` independentes; cada teste cria seus próprios dados via API (usuário sintético, job, lead) e faz limpeza própria.
- **Não rodar E2E destrutiva contra produção**: apontar para ambiente de teste isolado; usar `E2E_ALLOW_DESTRUCTIVE_TESTS` somente em staging/homologação; credenciais nunca reais — usar usuário de teste sintético provisionado via API.

### Curto prazo (P1)
- **Adotar `@playwright/test` como runner**: `playwright.config.ts` com `retries: 0` (suíte estável bloqueia o merge), `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, `outputDir: 'test-results'`; upload de artifacts em falha no CI.
- **Cobertura de testes**: integrar c8/nyc ou vitest coverage com threshold mínimo (ex.: 80% linhas/ramos nos módulos de negócio).
- **Fixtures de API**: factory para criar usuário/job/lead via `POST /api/v1/...` antes do teste; autenticação via cookie/token obtido pela API, não pelo formulário de login.

### Médio prazo (P2)
- **Testes de componentes frontend**: vitest + `@testing-library/react` para `SearchScreen`, `AuthScreen`, `ResultsScreen` (validação de formulário, `apiFetch` com mock).
- **Testes de API/rotas**: cobertura de `/api/v1/jobs`, `/api/v1/leads`, `/api/v1/auth/*` (incluindo cenários de auth/autorização, hoje sem teste — crítico dado o bypass de auth no Worker).
- **Sharding paralelo**: `--shard=1/4 .. 4/4` no CI para manter suíte < 10 min.
- **Puppeteer vs Playwright**: decidir qual framework é usado para testes (Playwright para E2E funcional) e remover/evitar duplicação de ferramentas.

### Longo prazo (P3)
- **Métricas de suíte**: pass rate ≥ 99.5%, flake rate (pass-on-retry) < 0.5%, duração p95 < 10 min; revisão semanal.
- **Quarentena de flakes**: teste com pass-on-retry sai da suíte de merge-blocking em 24h e entra em triagem com root-cause.
- **Visual regression como lane separada** (não acoplada a testes funcionais).

---

## 8. Prioridade (P0-P3)

| Item | Prioridade |
|------|------------|
| CI de testes executando unitários + E2E em push/PR | P0 |
| Eliminar hard sleeps e isolar os 12 testes E2E | P0 |
| Setup de estado via API com dados sintéticos (sem credenciais reais) | P0 |
| Runner `@playwright/test` + `playwright.config.ts` com artifacts de falha | P1 |
| Cobertura de testes com thresholds | P1 |
| Testes de componentes (vitest + testing-library) | P2 |
| Testes de API/rotas/auth (Worker e Express) | P2 |
| Sharding paralelo e orçamento < 10 min | P2 |
| Métricas de suíte + quarentena de flakes | P3 |

---

## 9. Próxima Ação

Criar a pipeline mínima de CI (`.github/workflows/ci.yml`) que rode `lint` (`tsc --noEmit`), `test` (3 testes unitários + 2 SQL) e `test:e2e` em todo push/PR para `main`, e reescrever `tests/commercial_e2e.test.mjs` sobre `@playwright/test`: 12 testes isolados, fixtures de API com dados sintéticos, zero `waitForTimeout`, seletores de role/`data-testid`, e artifacts de trace/screenshot/vídeo em falha. Em seguida, executar a suíte E2E 10 vezes consecutivas localmente como critério de estabilidade antes de qualquer merge.

---

## 10. Critério de Conclusão

A pré-auditoria de automação de testes será considerada concluída quando:

- [ ] Relatório entregue com evidências verificáveis de arquivos e trechos do commit `378503f9` (este arquivo).
- [ ] `.github/workflows/ci.yml` executando `lint`, `test` e `test:e2e` com runs verdes no GitHub Actions (push e PR para `main`).
- [ ] Suíte E2E reescrita com `@playwright/test`: `test()` individuais, dados sintéticos por teste via API, zero `waitForTimeout`, `playwright.config.ts` com `trace/screenshot/video: retain-on-failure` (ou only-on-failure).
- [ ] E2E passa 10 execuções consecutivas localmente (`--repeat-each=10` equivalente) sem falha.
- [ ] Cobertura de testes reportada com thresholds definidos.
- [ ] Plano de correção P0/P1 aceito pela equipe de engenharia e itens P0 iniciados.

---

**Arquivo de saída**: `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/test-automation-engineer-prj226-maisclientes.md`
**Especialista**: Test Automation Engineer (Agência Agency Agents — divisão testing)
**Base de evidências**: commit `378503f92a41a1d5b6964008e294351c374db884` do repositório `Tokenizaa/MaisClientes-v3.2` (clone em `/home/lg/.hermes/cache/scratch/maisclientes`); revisão estática, nenhum dado real acessado (conformidade LGPD — dados sintéticos apenas).
**Status**: pré-auditoria concluída — relatório entregue.