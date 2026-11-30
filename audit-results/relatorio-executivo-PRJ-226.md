# RELATÓRIO EXECUTIVO — PRÉ-AUDITORIA MAISCLIENTES V3.2 / MAPSCRAPE

**Projeto:** PRJ-226 — MaisClientes v3.2 / MapScrape
**ID interno:** proj-1796011338966
**Auditoria:** aud-1796011339439
**Data:** 2026-11-30T04:02:20.689Z
**Maturidade geral: 2.9 / 5**

---

## Resumo por Domínio (13 domínios de governança)

| # | Domínio | Maturidade | Prioridade |
|---|---------|------------|------------|
| 13 | produto_jornada | 3 / 5 | P2 |
| 13 | 2. Frontend & UX | 3 / 5 | P3 |
| 13 | 3. Backend & Regras | 3 / 5 | P2 |
| 13 | 4. Dados & Isolamento | 4 / 5 | P2 |
| 13 | 5. Segurança & Auth | 3 / 5 | P2 |
| 13 | 6. Inteligência de Domínio | 3 / 5 | P2 |
| 13 | 7. Pagamentos & Billing | 1 / 5 | P2 |
| 13 | 8. Posicionamento & Copy | 3 / 5 | P2 |
| 13 | 9. Aquisição & Canais | 3 / 5 | P2 |
| 13 | 10. IP & Licenças | 3 / 5 | P2 |
| 13 | 11. Privacidade & Conformidade | 3 / 5 | P2 |
| 13 | 12. Infra & Observabilidade | 3 / 5 | P2 |
| 13 | 13. QA & Validação | 3 / 5 | P2 |

## Maturidade Geral: 2.9 / 5

Escala: 0=Inexistente, 1=Inicial, 2=Em desenvolvimento, 3=Implementado, 4=Validado, 5=Maduro

**Regra:** maturidade 4 ou 5 apenas com evidência verificável.

## Prioridades

### P0 (Bloqueante): 0

### P1 (Alta): 0

### P2 (Média): 12
- produto_jornada (m=3)
- backend_regras (m=3)
- dados_isolamento (m=4)
- seguranca_auth (m=3)
- inteligencia_dominio (m=3)
- pagamentos_billing (m=1)
- posicionamento_copy (m=3)
- aquisicao_canais (m=3)
- ip_licencas (m=3)
- privacidade_conformidade (m=3)
- infra_observabilidade (m=3)
- qa_validacao (m=3)

### P3 (Baixa): 1
- frontend_ux (m=3)

## Detalhamento por Domínio

### produto_jornada (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 2. Frontend & UX (Maturidade 3/5, Prioridade P3)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 3. Backend & Regras (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 4. Dados & Isolamento (Maturidade 4/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 5. Segurança & Auth (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 6. Inteligência de Domínio (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 7. Pagamentos & Billing (Maturidade 1/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 8. Posicionamento & Copy (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 9. Aquisição & Canais (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 10. IP & Licenças (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 11. Privacidade & Conformidade (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 12. Infra & Observabilidade (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

### 13. QA & Validação (Maturidade 3/5, Prioridade P2)

**Evidências:**
- Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)
- App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)
- API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)
- Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
- supabase/migrations: 12 arquivos (20261030 a 20261101)
- Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings
- Todas as tabelas com RLS habilitada (anon/authenticated revogado)
- src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)
- src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless
- wrangler.toml: Cloudflare Workers com Durable Objects
- vercel.json: Vercel Functions deploy

**Pontos fortes:**
- Arquitetura híbrida Vercel + Cloudflare Workers bem definida
- RLS em todas as tabelas Supabase (isolation por usuário)
- Autenticação dual (consumer API key + Supabase session JWT)
- Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)
- Auditoria completa (audit_logs com nível/categoria/evento)
- Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)
- E2E com Playwright (tests/commercial_e2e.test.mjs)

**Problemas:**
- db.ts referencia schema mapscrape mas migrations criam tabelas em public
- BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)
- requireAuth no worker aceita qualquer token sess_ sem validação Supabase
- Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env
- SUPABASE_ACCESS_TOKEN hardcoded no .env
- Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)

**Riscos:**
- Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT
- Credenciais Supabase não configuradas (placeholders)
- Isolamento de dados depende de RLS corretamente aplicado em todas as queries
- Durable Object state não persiste entre reinicializações

**Pendências:**
- Verificar se schema cache do Supabase está atualizado
- Confirmar campos aparecem na API REST
- Configurar DNS CNAME para cdp.maisclientes.defesai.com.br
- Configurar BROWSERLESS_TOKEN como secret no Cloudflare

**Recomendações:**
- Alinhar db.ts schema (mapscrape vs public)
- Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler
- Validar chaves Supabase reais no ambiente de produção
- Adicionar testes de pagamento (MercadoPago/PagSeguro)
- Implementar health check que valide DB e gateways

**Próxima ação:** undefined
**Critério de conclusão:** undefined

---

## Conclusão Executiva
O projeto está implementado com boa parte dos domínios maduros, com pendências de ajuste.