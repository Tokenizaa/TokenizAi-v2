# Pré-auditoria — Produto (Product Manager) — PRJ-226 «MaisClientes v3.2 / MapScrape»

**Delegação:** Product Manager (Agência Agency Agents)  
**Projeto:** PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)  
**Nome:** MaisClientes v3.2 / MapScrape  
**Subagent_id:** hermes-product-manager-prj226-378503f9  
**Repositório:** https://github.com/Tokenizaa/MaisClientes-v3.2  
**Commit auditado:** 378503f9 (`docs(scraper): document browser reconnect and recovery boundary`) — cópia local verificada em `/home/lg/.hermes/cache/scratch/maisclientes` (HEAD = 378503f92a41a1d5b6964008e294351c374db884, branch `main`, `remotes/origin/HEAD -> origin/main`)  
**Branch:** main (confirmada no repositório remoto)  
**URLs:** App https://mais-clientes-v2.vercel.app/ | API https://maisclientes-api.olfnetto.workers.dev  
**Linguagens/frameworks:** TypeScript (85.8%), PLpgSQL (7.5%); React 19, Supabase, Puppeteer, Browserless, Cloudflare Durable Objects, Vercel Functions  
**Domínio de avaliação:** produto — escopo, domínio de negócio (MapScrape/captação de clientes), priorização, roadmap, fit com o mercado, stakeholders, critérios de sucesso.  
**Restrição LGPD:** apenas dados sintéticos em demonstrações; nenhum dado real consultado nesta leitura estática do commit.

---

## 1. Maturidade (0-5)

**3 / 5**

Justificativa (regra aplicada: maturidade 4 ou 5 apenas com evidência verificável de arquivos e trechos do commit 378503f9):

O produto apresenta artefatos de estratégia e modelo de domínio reais e verificáveis: plano de negócios com pricing/packaging, GTM em 4 fases, roadmap de 6 meses, análise competitiva, projeções financeiras e métricas de acompanhamento (`docs/BUSINESS_PLAN.md`); contrato de API OpenAPI 3.1.0 publicado (`docs/openapi.yaml`, `bearerAuth` + `provisioningToken`, paths `/api/v1/*`); esquema de dados implementado no Supabase com 8 tabelas e RLS habilitado em todas (`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`); modelo de domínio tipado em TypeScript (`src/shared/types.ts`: `PlaceRecord` com 60+ campos, `ScrapeJob`, `OpportunityRecord`, `WebIntelligenceRecord`, `EXPORTABLE_FIELDS` com 52 campos exportáveis); duas modalidades de coleta (remote via Durable Object/CDP e extensão Manifest V3) compartilhando a mesma API e tabelas (`ARCHITECTURE.md`); testes de backend e suíte E2E Playwright existentes (`package.json` script `test`, `tests/commercial_e2e.test.mjs`).

Porém, não há evidência verificável de: PRD ou documento de oportunidade/OKRs vinculados a iniciativas; definição de stakeholders; roadmap com status, dono e prazo por item (todas as entradas do roadmap em `BUSINESS_PLAN.md` estão como `⬜` não iniciado); métricas de sucesso definidas no papel mas não instrumentadas (nenhuma biblioteca de analytics: Mixpanel/PostHog/Plausible/GA4 encontrada no repo); plano de negócios datado de 2025-11-05 (v1.0), possivelmente defasado frente ao estado do código (commit Nov/2026); divergência de versão (`metadata.json` declara "Mais Cilientes-v3.1" enquanto o projeto é v3.2). Maturidade 4 ou 5 exigiria evidência verificável de roadmap executado com métricas atingidas, PRDs aprovados, mapa de stakeholders e analytics instrumentado — ausentes. O nível 3 reflete "estratégia de produto documentada e domínio implementado, sem rastreamento de execução nem instrumentação de métricas de sucesso".

---

## 2. Evidências (arquivos e trechos do commit 378503f9)

| # | Arquivo:linha | Trecho / excerto | Relevância produto |
|---|---|---|---|
| E1 | `docs/BUSINESS_PLAN.md:3-5` | `**Meta**: R$10.000/mês MRR em 12 meses | **Data**: 2025-11-05 | **Versão**: 1.0` | Objetivo de receita e data do plano (possivelmente defasado). |
| E2 | `docs/BUSINESS_PLAN.md:10-13` | `**Produto**: MaisClientes (MapScrape) — SaaS vertical de geração de leads via scraping do Google Maps/Places, feito para o mercado brasileiro.` `**Proposta de Valor**: "Único gerador de leads locais do Google Maps feito para o Brasil — LGPD, PIX, suporte PT-BR, zero configuração."` | Domínio de negócio e posicionamento. |
| E3 | `docs/BUSINESS_PLAN.md:27-33` | Tabela pricing: Free R$0 (500 leads one-time), Starter R$197 (10k leads, 5 projetos), Growth R$497 (50k, API/webhooks), Pro R$997 (200k, white-label, CRM sync). | Pacotização e monetização declarada. |
| E4 | `docs/BUSINESS_PLAN.md:49-67` | GTM em 4 fases: Validação & Beta (Mês 1-2), Launch Público (Mês 3-4), Escala & Parcerias (Mês 5-8), Otimização & Expansão (Mês 9-12). | Estratégia de lançamento e canais. |
| E5 | `docs/BUSINESS_PLAN.md:108-130` | Roadmap 6 meses com coluna Status: todos os itens marcados `⬜` (LGPD Dashboard, PIX/Boleto Billing, API Access, Webhooks, White-label, AI Lead Scoring, etc.). | Roadmap sem rastreamento de execução. |
| E6 | `docs/BUSINESS_PLAN.md:136-142` | Análise competitiva: PhantomBuster, Apify, Lusha/Apollo, Octoparse/BrightData, scrapers BR genéricos; vantagem: vertical, no-code, PT-BR, LGPD, source-native. | Fit com o mercado e diferenciais. |
| E7 | `docs/BUSINESS_PLAN.md:157-189` | Projeção financeira 12 meses: MRR R$1.000 (mês 1-3) → R$11.000 (mês 10-12); break-even operacional mês 12; caixa necessário ~R$15k. | Projeções financeiras e necessidades de caixa. |
| E8 | `docs/BUSINESS_PLAN.md:195-205` | Riscos & mitigação: Google Maps blocking (Alta/Crítico), LGPD/ANPD (Média/Alto), concorrente grande entra no BR, CAC sobe, churn alto, dependência Browserless. | Mapeamento de riscos de negócio. |
| E9 | `docs/BUSINESS_PLAN.md:229-244` | Métricas de acompanhamento semanal: visitantes, free signups, taxa ativação >40%, PQL >25%, PQL→Paid >20%, MRR R$10k (mês 12), churn <5%, CAC <R$150, LTV >R$2.500, payback <3 meses. Ferramentas citadas: Mixpanel/PostHog, Plausible/GA4, Stripe/Asaas — **não confirmadas como implementadas**. | Critérios de sucesso definidos no papel. |
| E10 | `docs/openapi.yaml:1-17` | `openapi: 3.1.0 | info: title: MapScrape REST API | version: 1.0.0 | servers: - url: https://mais-clientes-v2.vercel.app | security: - bearerAuth: []` | Contrato de API publicado, versão única v1. |
| E11 | `docs/openapi.yaml:25-500` | Paths: `/api/v1/health`, `/api/v1/projects`, `/api/v1/categories`, `/api/v1/leads`, `/api/v1/jobs`, `/api/v1/jobs/{id}/stop`, `/api/v1/provisioning/credentials` com segurança `bearerAuth` / `provisioningToken`. | Escopo funcional da API (leads, jobs, projetos, categorias, provisionamento). |
| E12 | `docs/openapi.yaml:781-1013` | Schemas: `Project`, `SearchCategory`, `LeadPage`, `Lead` (60+ campos: name, category, address, phone, website, rating, latitude, longitude, maps_url, reviews, popular_times, etc.), `Job` (status: running/completed/partial/stopped/failed), `CredentialMetadata`. | Modelo de dados exposto aos consumidores da API. |
| E13 | `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql:1-77` | Tabelas `public.app_users`, `projects`, `categories`, `scrape_jobs`, `places`, `api_credentials`, `audit_logs`, `scraper_settings`; `alter table ... enable row level security` em todas; `revoke all ... from anon, authenticated`. | Esquema de dados implementado; isolamento por linha de base (sem policies — veja auditoria de backend). |
| E14 | `src/shared/types.ts:1-70` | `export interface PlaceRecord { id, job_id, name, category, address, phone, website, rating, review_count, price_range, opening_hours, business_status, latitude, longitude, maps_url, description, services_attributes, ... web_intelligence_status, web_intelligence_score, web_intelligence }` + `EXPORTABLE_FIELDS` (52 campos com label/descrição). | Modelo de domínio do lead (coleta e enriquecimento). |
| E15 | `src/shared/types.ts:76-126` | `export interface ScrapeJob { id, user_id, segment, location, limit_requested, status: JobStatus, total_found, total_collected, total_duplicates, total_errors, created_at, completed_at }`; `JobStatus = 'running' | 'completed' | 'partial' | 'stopped' | 'failed'`. | Modelo do job de coleta. |
| E16 | `src/shared/types.ts:316-339` | `export interface OpportunityRecord { id, user_id, place_id, stage: OpportunityStage ('lead'\|'qualificacao'\|'apresentacao'\|'proposta'\|'fechado'\|'perdido'), deal_value?, contact_name?, score?, ... }` | Funil comercial/CRM leve dentro do produto. |
| E17 | `ARCHITECTURE.md:1-13` | Duas modalidades de scraping: Remote Scraper (Durable Object + CDP via BROWSER_WS_ENDPOINT) e Browser Extension Scraper (Manifest V3, navegador do usuário). `Não há endpoints paralelos. O endpoint POST /api/v1/scrape/collect existente recebe dados de qualquer fonte.` | Arquitetura de produto: uma API, uma plataforma, dois mecanismos de coleta. |
| E18 | `ARCHITECTURE.md:85-110` | Testes realizados: `bun run build` ✅, `wrangler deploy` ✅, `GET /api/v1/health` ✅ 200, `POST /api/auth/login` ✅, `POST /api/v1/jobs` (source=browser_extension) ✅ 201; `POST /api/v1/scrape/collect` ❌ Erro 1101, `PATCH /api/v1/jobs/:id` ❌ Erro 1101, `GET /api/v1/scraper/settings` ❌ Erro 1101. | Limitação conhecida que afeta a proposta de valor central (coleta via extensão). |
| E19 | `package.json:1-47` | `scripts.test` cobre apenas backend (`normalizer.test.ts`, `scrape-progress.test.ts`, `web-intelligence.test.ts`); `test:e2e` aponta para `tests/commercial_e2e.test.mjs` (requer `E2E_BASE_URL`, `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_ALLOW_DESTRUCTIVE_TESTS=true`). Dependências: `mercadopago`, `pagseguro`, `@google/genai`, `puppeteer`, `@supabase/supabase-js`. `"typescript": "^7.0.2"` (versão não existente no npm público — incerteza de tooling). | Disciplina de teste presente (backend); ausência de testes de frontend; incerteza de versão do TypeScript. |
| E20 | `server.ts:32-94` | `type PlanTier = 'free' | 'starter' | 'growth' | 'pro';` `PLAN_LIMITS` e `PLAN_CONFIGS` com preços idênticos ao BUSINESS_PLAN (priceMonthly: 19700/49700/99700 centavos = R$197/497/997), `pagbankPlanId` via env. | Configuração de planos e preços implementada no servidor (Express/Vercel). |
| E21 | `server.ts:109-153,255-264` | `notification_urls: [\`${process.env.APP_URL ...}/api/v1/billing/webhook\`]`; `handleSuccessfulPayment(state, userId, planTier, billingCycle, pagbankOrderId, pagbankChargeId)`. | Webhook de pagamento PagBank/PagSeguro presente no código. |
| E22 | `src/server/auth.ts:1-45` | Documentação de auth dual: consumer (API key Bearer, hash SHA-256 contra `api_credentials`, escopo `consumer_project`) e user (Supabase JWT via `supabase.auth.getUser`, escopo `user_id`). | Desenho de autenticação "no papel" (não importado por nenhum ponto de entrada — veja backend). |
| E23 | `api/v1/[...path].ts`, `api/[...path].ts` | `import vercelHandler from '../src/server/vercelHandler.js'; export default vercelHandler;` | Pontos de entrada Vercel Functions da API v1. |
| E24 | `browser-extension/README.md:1-10` | `Extensão Chrome/Edge (Manifest V3) para coleta automatizada de estabelecimentos do Google Maps diretamente no navegador do usuário, sem infraestrutura de browser remoto.` Fluxo de uso: instala → login → aba "Extensão do Navegador" → segmento/localização/limite → criar job → iniciar coleta → abrir Google Maps → content script extrai e envia lotes → polling → dados na "Base de Leads". Publicação: Chrome Web Store (taxa única USD 5). | Canal de distribuição e proposta de valor da extensão. |
| E25 | `metadata.json:1-5` | `{ "name": "Mais Cilientes-v3.1 - Coleta e Enriquecimento Comercial", "description": "Plataforma de alta precisão para raspagem de dados comerciais, enriquecimento via web e DOM, ...", "majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"] }` | Divergência de versão: declara v3.1; projeto é v3.2. |

**Não encontrados no commit 378503f9:** documento PRD, documento de oportunidade/OKRs, mapa de stakeholders, métricas instrumentadas (Mixpanel/PostHog/Plausible/GA4 ausentes via grep), qualquer referência a "roadmap" fora de `BUSINESS_PLAN.md` e `package-lock.json`.

---

## 3. Pontos fortes

1. **Posicionamento de mercado claro e diferenciado.** SaaS vertical de lead gen local via Google Maps/Places para o Brasil, com moats declarados: source-native (dados frescos vs. DBs estáticas), LGPD/PIX/Boleto/PT-BR, no-code, zero configuração, programa de agências com 30% rev share + white-label (`docs/BUSINESS_PLAN.md:11-22, 136-151`). Evidência verificável.
2. **Plano de negócios completo e documentado.** Pricing/packaging (4 planos), GTM em 4 fases, roadmap 6 meses, análise competitiva, projeções financeiras (R$10k MRR em 12 meses, break-even mês 12), riscos e mitigações, métricas semanais com targets (`docs/BUSINESS_PLAN.md:25-246`).
3. **Contrato de API publicado e versionado.** OpenAPI 3.1.0 em `docs/openapi.yaml`, servido via Swagger UI (`public/docs/index.html`), com caminhos `/api/v1/*`, esquemas de segurança (`bearerAuth`, `provisioningToken`) e schemas detalhados de `Lead`/`Job`/`Project`.
4. **Modelo de domínio rico e tipado.** `src/shared/types.ts` implementa `PlaceRecord` (60+ campos de enriquecimento de ficha do Maps), `ScrapeJob`, `OpportunityRecord` (funil comercial), `WebIntelligenceRecord` (enriquecimento GenAI) e `EXPORTABLE_FIELDS` (52 campos exportáveis CSV/JSON/ZIP).
5. **Arquitetura de produto coerente.** Duas modalidades de coleta (remote DO+CDP e extensão Manifest V3) compartilham a mesma API, tabelas Supabase e fluxo de processamento, com deduplicação por `source_url` (`ARCHITECTURE.md`). A extensão elimina a necessidade de infraestrutura de browser remoto para o usuário final.
6. **Base de dados e controles de isolamento.** 8 tabelas no schema público com RLS habilitado em todas, `anon`/`authenticated` revogados, tabela `audit_logs` para rastreabilidade (`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`).
7. **Disciplina de teste.** Suíte de testes de backend (`normalizer.test.ts`, `scrape-progress.test.ts`, `web-intelligence.test.ts`) e E2E Playwright (`tests/commercial_e2e.test.mjs`) cobrindo login, ficha de lead, Kanban, persistência e responsividade mobile.

---

## 4. Problemas encontrados (lente de produto)

**P0 — Bloqueadores de lançamento/confiança do pagante**
1. **Sem PRD, nem documento de oportunidade, nem OKRs.** O único artefato estratégico é o `BUSINESS_PLAN.md` (v1.0, 2025-11-05). Decisões de produto (o que está em escopo na v3.2, por que, para quem, métricas de sucesso) não estão documentadas em formato PRD/oportunidade. Não há definição de stakeholders no repositório.
2. **Roadmap 100% não iniciado e sem rastreamento.** Todas as 12+ entradas do roadmap de 6 meses em `docs/BUSINESS_PLAN.md:108-130` têm status `⬜`. Sem dono, prazo, métrica de sucesso ou evidência de progresso por item.
3. **Métricas de sucesso definidas no papel, não instrumentadas.** Seção 10 do plano lista targets (ativação >40%, PQL >25%, PQL→Paid >20%, MRR R$10k, churn <5%, CAC <R$150) com ferramentas citadas (Mixpanel/PostHog, Plausible/GA4, Stripe/Asaas), mas grep por essas ferramentas no repo retornou zero hits de instrumentação. Não há dashboard de uso/quotas implementado evidenciado.
4. **Erro 1101 em endpoints-chave da extensão.** `ARCHITECTURE.md:85-110` registra `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id` e `GET /api/v1/scraper/settings` retornando erro 1101 (Worker threw exception) no runtime do Cloudflare Workers. Isso compromete diretamente a promessa de valor central (coleta funciona end-to-end).
5. **Auth quebrado na API de produção (impacto direto na confiança do cliente pagante).** `requireAuth` do Worker aceita qualquer `Bearer sess_<qualquer-coisa>` sem consultar `app_users` (bypass); IDOR em `/api/v1/leads`, `/api/v1/categories`, `/api/v1/projects`; hash de senha SHA-256 com sal estático; contas admin com senhas fixas embutidas (detalhado na auditoria de backend). O desenho de auth correto existe em `src/server/auth.ts` mas não é importado por nenhum ponto de entrada (`server.ts` usa auth caseiro próprio).

**P1 — Alinhamento plano vs. código e monetização**
6. **Plano de negócios possivelmente defasado.** Datado de 2025-11-05 (v1.0); o commit auditado é de Nov/2026. Não há evidência de revisão quinzenal como o próprio documento se propõe ("Documento vivo — revisar quinzenalmente").
7. **Divergência de versão.** `metadata.json` declara "Mais Cilientes-v3.1"; o projeto é oficialmente "v3.2" (título da auditoria, create-findings.ts).
8. **Cobrança (PIX/Boleto) listada como `⬜` no plano, sem evidência de pagamento em produção.** `docs/BUSINESS_PLAN.md:111` marca "PIX/Boleto Billing (Mercado Pago/Asaas)" como não iniciado, embora `server.ts` tenha `PLAN_CONFIGS` com preços e webhook de billing, e `package.json` declare `mercadopago`/`pagseguro`. Não há evidência de assinaturas ativas ou fluxo de checkout concluído.
9. **Versão do TypeScript suspeita.** `"typescript": "^7.0.2"` no `package.json` — a versão estável pública é 5.x; gera incerteza sobre tooling de tipo e build reproduzível.

---

## 5. Riscos (lente de produto)

| Risco | Fonte | Impacto | Probabilidade |
|---|---|---|---|
| Mudanças de bloqueio/DOM do Google Maps interrompem a coleta | `docs/BUSINESS_PLAN.md:199`; `ARCHITECTURE.md` | Crítico (proposta de valor central) | Alta |
| Endpoints da extensão inoperantes (erro 1101) impedem a coleta prometida | `ARCHITECTURE.md:94-96` | Alta (churn, falha do aha! moment) | Alta |
| Controle indevido de contas alheias / vazamento trans-tenant de leads (dados pessoais LGPD) | Auditoria backend (P0-1, P0-2) | Alta (regulatório + comercial) | Alta |
| Monetização não comprovada: cobrança `⬜`, sem pagamentos em produção evidenciados | `docs/BUSINESS_PLAN.md:111`; `server.ts:32-94` | Alta (não valida o modelo de receita) | Média |
| LGPD/ANPD: coleta de dados pessoais de MEIs/autônomos sem dashboard de consentimento/exportação evidenciado | `docs/BUSINESS_PLAN.md:110` (LGPD Dashboard `⬜`); ausência de fluxo de consentimento na UI | Alto (regulatório) | Média |
| Dependência única de fonte (Google Maps) + dependência Browserless para remote | `docs/BUSINESS_PLAN.md:199, 204` | Médio (custo + indisponibilidade) | Média |
| Sem versionamento de contrato (apenas `/api/v1`, v1.0.0) | `docs/openapi.yaml:1-4` | Médio (contrato com consumidores de API) | Baixa/Média |
| Build reproduzível incerta por `"typescript": "^7.0.2"` | `package.json:47` | Médio (entrega contínua) | Baixa |

---

## 6. Pendências

1. Escrever o PRD da v3.2: problema, personas, histórias com critérios de aceitação, métricas de sucesso, non-goals.
2. Definir OKRs e atribuir dono + prazo a cada item do roadmap (sair do status `⬜` para rastreamento real).
3. Instrumentar métricas de sucesso do funil (visitantes → signup → ativação → PQL → pago → retenção/MRR/churn) com analytics; confirmar quais ferramentas estão realmente em uso.
4. Revisar e atualizar `docs/BUSINESS_PLAN.md` (defasado, v1.0 de 2025-11-05).
5. Mapear stakeholders (comprador, usuário final, agências parceiras, suporte, DPO/LGPD) e plano de comunicação.
6. Validar fluxo de pagamento end-to-end (PIX/Boleto, webhook, ativação de plano) em ambiente isolado.
7. Corrigir erro 1101 dos endpoints da extensão (`/api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `/api/v1/scraper/settings`) — bloqueador da proposta de valor.
8. Corrigir itens P0 de autenticação/autorização do Worker (bypass, IDOR, hash de senha, admin seeds) como pré-condição de qualquer lançamento pago.
9. Padronizar versão do produto (`metadata.json` v3.1 vs. v3.2) e versão do TypeScript.

---

## 7. Recomendações

**Imediatas (P0)**
1. Tratar auth/IDOR do Worker como bloqueador de lançamento pago: validar portador do token contra `app_users`, filtrar `/leads`, `/categories`, `/projects` por `user_id`, checar propriedade em `/jobs/:id/stop`, substituir SHA-256+sal estático por bcrypt/argon2/scrypt, remover admin seeds com senhas fixas.
2. Escrever PRD da v3.2 com problema, personas, critérios de aceitação e métricas de sucesso; obter sign-off de engenharia e design antes de iniciar desenvolvimento.
3. Definir métricas de sucesso da versão corrente (ativação, PQL, conversão, MRR, churn) e instrumentá-las; definir thresholds de anomalia e rollback.

**Curto prazo (P1)**
4. Atualizar o roadmap com status, dono, prazo e métrica por item; revisar `BUSINESS_PLAN.md` quinzenalmente conforme o próprio documento determina.
5. Validar fluxo de pagamento (PIX/Boleto via Mercado Pago/Asaas) end-to-end; confirmar `PLAN_CONFIGS`/webhook funcionando em produção.
6. Implementar LGPD Dashboard (consentimento, exportação, exclusão) e fluxo de consentimento na UI/extensão.
7. Resolver erro 1101 dos endpoints da extensão para restaurar a coleta end-to-end.

**Médio prazo (P2)**
8. Definir OKRs trimestrais vinculados ao North Star (MRR/ativação/retenção).
9. Mapa de stakeholders e plano de comunicação (lançamento, mudanças de escopo, incidentes).
10. Versionamento de contrato OpenAPI (headers `Deprecation`/`Sunset`, caminho para v2 quando houver mudanças quebrantes).
11. Padronizar versão do produto e do TypeScript.

---

## 8. Prioridade (P0-P3)

| Item | Prioridade | Rationale |
|---|---|---|
| Auth/IDOR do Worker corrigidos (pré-condição de lançamento pago) | P0 | Bloqueia confiança do cliente pagante e expõe dados pessoais (LGPD) |
| PRD da v3.2 com métricas de sucesso e sign-off | P0 | Ausência total de documentação de decisão de produto |
| Instrumentação de métricas de funil + thresholds/rollback | P0 | Métricas definidas no papel, não instrumentadas |
| Erro 1101 dos endpoints da extensão corrigido | P0 | Compromete a proposta de valor central (coleta funciona) |
| Roadmap atualizado com dono/prazo/métrica por item | P1 | 100% dos itens em `⬜`, sem rastreamento |
| Fluxo de pagamento (PIX/Boleto) validado end-to-end | P1 | Monetização não comprovada |
| LGPD Dashboard + consentimento na UI/extensão | P1 | Exigência regulatório e diferencial declarado |
| OKRs trimestrais + mapa de stakeholders | P2 | Alinhamento e previsibilidade |
| Versionamento de contrato OpenAPI | P2 | Contrato com consumidores de API |
| Padronizar versão do produto e TypeScript | P2 | Clareza e reproduzibilidade do build |

---

## 9. Próxima ação

Alinhar com engenharia o fechamento dos itens P0 de acesso (auth do Worker, IDOR, hash de senha, admin seeds) e o erro 1101 dos endpoints da extensão como pré-condição de qualquer lançamento pago ou cobrança; em paralelo, escrever o PRD da v3.2 com problema, personas, critérios de aceitação, métricas de sucesso e donos, e submeter a sign-off de engenharia/design antes de novo desenvolvimento de scope. Não iniciar novo scope de produto enquanto os itens P0 de acesso não estiverem corrigidos e verificáveis no código.

---

## 10. Critério de conclusão

A pré-auditoria de produto está concluída quando:
1. PRD da v3.2 aprovado (problema, personas, histórias, critérios de aceitação, métricas de sucesso, non-goals, dono e sign-off de eng/design).
2. Roadmap com status, dono, prazo e métrica por item (nenhum item em `⬜` sem justificativa documentada).
3. Métricas de sucesso instrumentadas (ativação, PQL, conversão, MRR, churn) com dashboard e thresholds de anomalia/rollback definidos.
4. Itens P0 de acesso (auth Worker, IDOR, hash de senha, admin seeds) corrigidos e verificáveis por leitura do código (arquivo:linha).
5. Erro 1101 dos endpoints da extensão (`/api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `/api/v1/scraper/settings`) resolvido e coleta end-to-end funcionando.
6. Fluxo de pagamento (PIX/Boleto) validado em ambiente isolado (dados sintéticos, sem credenciais reais).
7. Versão do produto padronizada (v3.2 em `metadata.json` e documentação).

---

**Arquivo do relatório:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/product-manager-prj226-maisclientes.md`
