# MODELO DE CONHECIMENTO DO PROJETO — TokenizAi V2

**Objetivo:** Definir a estrutura de conhecimento que o módulo Projetos deve manter para compreender, organizar, diagnosticar e administrar projetos empresariais de diferentes naturezas.

**Base:** Extraído dos estudos de caso DefesaI Saúde (PRJ-225) e MaisClientes v3.2 (PRJ-226), sem transformar particularidades de um em regras obrigatórias para todos.

---

## 1. PRINCÍPIOS

| Princípio | Descrição |
|-----------|-----------|
| Flexibilidade por natureza | Nem todo projeto tem banco, frontend, infraestrutura própria ou múltiplos repositórios. O modelo deve aceitar campos ausentes como "não se aplica" ou "não informado". |
| Rastreabilidade de evidência | Toda informação técnica deve ter origem identificada (arquivo:linha, commit, URL, documento). Não inventar informações ausentes. |
| Separação identidade × técnica | A identidade empresarial (nome, cliente, objetivo) é distinta dos metadados técnicos (repositório, banco, infraestrutura). Um projeto pode ter vários repositórios e vários bancos. |
| Histórico preservado | Mudanças no código do projeto são registradas como snapshots vinculados a commits efetivamente analisados. |
| Dados sintéticos apenas | Nunca armazenar dados reais de saúde, pagamento ou pessoas. Apenas metadados técnicos. |

---

## 2. ENTIDADES DO MODELO

### 2.1 Projeto (já existente — `projetos`)

Identidade empresarial e estratégica.

**Campos existentes:**
- `id`, `code`, `name`, `clientId`, `clientName`, `stage`, `ownerName`, `startDate`, `endDate`, `progress`, `budgetBRL`, `spentBRL`
- `strategicObjective`, `problemToSolve`, `expectedOutcome`, `successIndicators`, `priority`, `risksAndDependencies`, `managingAgentId`, `teamAgentIds`, `strategicMilestones`, `linkedDocuments`, `decisionHistory`
- `projectType`, `auditState`, `importStatus`, `lastImportedAt`, `executiveSummary`, `maturityScore`, `detectedTechnologies`, `documentationFound`

### 2.2 Fonte de Código / Repositório (já existente — `project_sources`)

Um projeto pode ter vários repositórios. Um repositório pode ser componente de vários projetos.

**Campos existentes:**
- `projeto_id`, `provider` (github/local/manual), `source_type` (repository/directory/snapshot), `repository_url`, `owner`, `organization`, `branch`, `default_branch`, `commit_sha`, `commit_message`, `commit_authored_at`, `local_path`
- `detected_languages`, `detected_frameworks`, `detected_technologies`, `structure_summary` (jsonb), `documentation_files`
- `import_status`, `last_imported_at`

### 2.3 Importação / Snapshot (já existente — `project_imports`)

Histórico de importações e commits analisados.

**Campos existentes:**
- `projeto_id`, `project_source_id`, `import_type`, `status`, `started_at`, `finished_at`, `duration_ms`, `files_scanned`, `files_relevant`, `secrets_blocked`, `commit_sha`, `branch`, `snapshot_path`, `error_message`, `logs` (jsonb)

### 2.4 Componente de Projeto (NOVO — `project_components`)

Representa partes independentes de um projeto: frontend, backend, API, extensão de navegador, serviço de scraping, worker, etc.

**Campos:**
- `id` (uuid, PK)
- `projeto_id` (FK → projetos)
- `empresa_id` (FK → empresas)
- `nome` (text) — ex: "Frontend React", "API Vercel", "Cloudflare Browser Service", "Extensão Chrome"
- `tipo` (text) — check: ('frontend','backend','api','extension','worker','scraper','database','mobile','desktop','outro')
- `descricao` (text)
- `responsabilidade` (text) — o que este componente faz no contexto do projeto
- `tecnologias` (text[]) — ex: ['React 19', 'TypeScript', 'Tailwind CSS']
- `frameworks` (text[]) — ex: ['Vite', 'Next.js', 'Express']
- `caminho_codigo` (text) — caminho relativo no repositório, ex: 'src/', 'api/', 'browser-extension/'
- `repositorio_id` (FK → project_sources, opcional) — qual repositório contém este componente
- `endereco_publico` (text) — URL onde está acessível, ex: https://mais-clientes-v2.vercel.app/
- `estado_operacional` (text) — check: ('desconhecido','nao_verificado','implementado','testado','operacional','depreciado')
- `ultima_analise_em` (timestamptz)
- `analisado_por` (text) — qual agente/especialista analisou
- `evidencia` (text[]) — arquivos e trechos que comprovam a existência
- `created_at`, `updated_at`

**Raciocínio:** No MaisClientes, existem componentes claramente separados: frontend (React), API (Vercel Functions), browser-extension (Chrome), cloudflare-browser-service (Durable Objects + CDP), worker.ts. No DefesaI Saúde, o componente é um só (payment gateway). O modelo permite 1..N componentes por projeto.

### 2.5 Banco de Dados / Fonte de Persistência (NOVO — `project_databases`)

Representa bancos de dados próprios do projeto, separados do banco da TokenizAi.

**Campos:**
- `id` (uuid, PK)
- `projeto_id` (FK → projetos)
- `empresa_id` (FK → empresas)
- `nome` (text) — ex: "Supabase MaisClientes", "Postgres Produção"
- `tipo` (text) — check: ('supabase','postgresql','mysql','mongodb','d1','kv','durable_objects','outro','nao_informado')
- `provedor` (text) — ex: 'Supabase', 'AWS RDS', 'Cloudflare D1', 'Local'
- `url` (text) — connection URL (sem credenciais)
- `ambiente` (text) — check: ('desenvolvimento','homologacao','producao','nao_informado')
- `schema_nome` (text) — ex: 'public', 'mapscrape'
- `tabelas` (jsonb) — lista de tabelas conhecidas: [{nome, tipo, descricao, rls_habilitada}]
- `migrations` (jsonb) — lista de migrations conhecidas: [{arquivo, descricao, data_aplicacao}]
- `rls_habilitada` (boolean) — se Row Level Security está ativa
- `acesso_restrito` (boolean) — se o acesso é restrito ao servidor (não exposto ao cliente)
- `contem_dados_sensiveis` (boolean) — se há dados que exigem LGPD/privacidade
- `dados_sinteticos_apenas` (boolean) — se usa apenas dados sintéticos
- `ultima_analise_em` (timestamptz)
- `analisado_por` (text)
- `evidencia` (text[])
- `created_at`, `updated_at`

**Raciocínio:** MaisClientes tem Supabase com schema público, 12 migrations, RLS em todas as tabelas. DefesaI Saúde (DefesaAi_new) tem Supabase com 32 tabelas tipadas mas sem migrations versionadas. O modelo captura essa diferença.

### 2.6 Infraestrutura e Deploy (NOVO — `project_infrastructure`)

Representa onde e como o projeto está hospedado e implantado.

**Campos:**
- `id` (uuid, PK)
- `projeto_id` (FK → projetos)
- `empresa_id` (FK → empresas)
- `nome` (text) — ex: "Vercel Produção", "Cloudflare Workers Produção"
- `tipo` (text) — check: ('vercel','cloudflare_workers','aws','azure','gcp','docker','kubernetes','local','outro','nao_informado')
- `provedor` (text) — ex: 'Vercel', 'Cloudflare', 'AWS', 'Netlify'
- `ambiente` (text) — check: ('desenvolvimento','homologacao','producao','nao_informado')
- `url_publica` (text) — ex: https://mais-clientes-v2.vercel.app/
- `configuracao_arquivo` (text) — ex: 'vercel.json', 'wrangler.toml', 'docker-compose.yml'
- `variaveis_ambiente` (jsonb) — nomes de variáveis (sem valores), ex: ['SUPABASE_URL', 'BROWSERLESS_TOKEN']
- `secrets_configurados` (jsonb) — nomes de secrets (sem valores), ex: ['BROWSERLESS_TOKEN', 'PAGBANK_WEBHOOK_SECRET']
- `ci_cd` (text[]) — ex: ['GitHub Actions', 'Vercel Git Integration']
- `ultimo_deploy` (timestamptz)
- `versao_atual` (text) — ex: '18672b8a'
- `estado_operacional` (text) — check: ('desconhecido','nao_verificado','implementado','testado','operacional','indisponível')
- `analisado_por` (text)
- `evidencia` (text[])
- `created_at`, `updated_at`

**Raciocínio:** MaisClientes tem Vercel (frontend) + Cloudflare Workers (API) + Durable Objects. DefesaI Saúde tem Cloudflare Workers (wrangler.json). O modelo captura múltiplas infraestruturas por projeto.

### 2.7 Integração e Serviço Externo (NOVO — `project_integrations`)

Representa APIs, provedores e serviços externos usados pelo projeto.

**Campos:**
- `id` (uuid, PK)
- `projeto_id` (FK → projetos)
- `empresa_id` (FK → empresas)
- `nome` (text) — ex: 'PagBank', 'GGPIXAPI', 'Browserless', 'MercadoPago', 'Supabase Auth'
- `tipo` (text) — check: ('pagamento','autenticacao','scraping','armazenamento','notificacao','analise','outro','nao_informado')
- `provedor` (text) — ex: 'PagBank', 'GGPIXAPI', 'Browserless', 'MercadoPago', 'Supabase'
- `descricao` (text) — qual serviço presta
- `endpoint_url` (text) — URL da API (sem credenciais)
- `autenticacao` (text) — check: ('chave_api','jwt','oauth','nenhuma','nao_informado')
- `credencial_exposta_cliente` (boolean) — se a credencial vai para o navegador (risco)
- `dados_sensiveis` (boolean) — se lida com dados que exigem proteção
- `webhook_configurado` (boolean) — se recebe webhooks
- `webhook_assinado` (boolean) — se webhooks validam assinatura
- `estado_operacional` (text) — check: ('desconhecido','nao_verificado','implementado','testado','operacional','falha')
- `ultima_analise_em` (timestamptz)
- `analisado_por` (text)
- `evidencia` (text[])
- `created_at`, `updated_at`

**Raciocínio:** MaisClientes integra PagBank, GGPIXAPI, MercadoPago, PagSeguro, Browserless, Supabase Auth. DefesaI Saúde (DefesaAi_new) integra PagBank, GGPIXAPI. O modelo captura integrações por projeto.

### 2.8 Descoberta / Finding de Auditoria (já existente — `project_audit_findings`)

Já existe com 13 domínios, maturidade 0-5, evidências, problemas, riscos, recomendações.

**Adição necessária:** Campo `verificado_operacionalmente` (boolean) — se a funcionalidade foi comprovada como funcionando, não apenas documentada.

### 2.9 Equipe e Agentes (já existente — `project_team_assignments`)

Já existe. Vincula agentes e equipes a projetos.

### 2.10 Plano de Execução (já existente — `project_execution_plans` + steps)

Já existe. Vincula planos a projetos e auditorias.

---

## 3. RELACIONAMENTOS

```
projetos 1──N project_sources (múltiplos repositórios)
projetos 1──N project_components (múltiplos componentes)
projetos 1──N project_databases (múltiplos bancos)
projetos 1──N project_infrastructure (múltiplas infraestruturas)
projetos 1──N project_integrations (múltiplas integrações)
projetos 1──N project_imports (histórico de importações)
projetos 1──N project_audits (auditorias)
project_audits 1──N project_audit_findings (descobertas por domínio)
projetos 1──N project_team_assignments (equipes/agentes)
projetos 1──N project_execution_plans (planos de execução)
project_execution_plans 1──N project_execution_plan_steps (etapas)
project_sources 1──N project_components (componente vinculado a repositório)
```

---

## 4. FLUXO DE CONHECIMENTO (como o módulo usa o modelo)

```
1. Receber projeto (identidade empresarial) ──────────────┐
2. Vincular repositórios (fontes) ───────────────────────┤
3. Importar e analisar estrutura (commit, linguagens) ───┤
4. Identificar componentes (frontend, backend, worker) ─┤
5. Identificar bancos, schemas, migrations ─────────────┤
6. Identificar infraestrutura e deploy ─────────────────┤
7. Identificar integrações e serviços externos ─────────┤
8. Identificar auth e segurança ───────────────────────┤
9. Executar pré-auditoria (13 domínios, maturidade 0-5)─┤
10. Consolidar diagnóstico e relatório executivo ───────┤
11. Formar equipe e plano de execução ──────────────────┤
12. Preservar conhecimento (decision_history) ───────────┘
```

---

## 5. REGRAS DE MODELAGEM

| Regra | Descrição |
|-------|-----------|
| R1 | Campos ausentes são registrados como "não informado" ou "não se aplica", nunca inventados. |
| R2 | Toda informação técnica deve ter pelo menos uma evidência (arquivo, trecho, commit, URL). |
| R3 | Maturidade 4 ou 5 apenas com evidência verificável de funcionamento operacional. |
| R4 | Dados sensíveis (CPF, pagamento, saúde) nunca são armazenados. Apenas metadados técnicos. |
| R5 | Um projeto pode ter 0..N repositórios, componentes, bancos, infraestruturas e integrações. |
| R6 | O banco da TokenizAi é a fonte de verdade operacional da plataforma. Bancos de projetos são fontes independentes, documentadas. |
| R7 | Mudanças no código do projeto geram novo snapshot vinculado a commit. Histórico preservado. |

---

## 6. EXEMPLO: APLICAÇÃO NO MAISCLIENTES V3.2

| Entidade | Instância | Campos principais |
|----------|-----------|-------------------|
| Projeto | MaisClientes v3.2 / MapScrape | software, auditState=aguardando_avaliação_executiva, maturityScore=2.92 |
| Fonte | github.com/Tokenizaa/MaisClientes-v3.2 | commit 378503f9, branch main, TypeScript 85.8% |
| Componente | Frontend React | tipo=frontend, tecnologias=[React 19, TypeScript, Tailwind], caminho='src/', endereco=https://mais-clientes-v2.vercel.app/ |
| Componente | API Vercel | tipo=api, tecnologias=[Node.js, Vercel Functions], caminho='api/', endereco=https://maisclientes-api.olfnetto.workers.dev |
| Componente | Browser Extension | tipo=extension, caminho='browser-extension/' |
| Componente | Cloudflare Browser Service | tipo=worker, tecnologias=[Cloudflare Durable Objects, Puppeteer], caminho='cloudflare-browser-service/' |
| Banco | Supabase MaisClientes | tipo=supabase, provedor=Supabase, schema='public', rls_habilitada=true, tabelas=[app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings] |
| Infraestrutura | Vercel Produção | tipo=vercel, provedor=Vercel, ambiente=producao, url=https://mais-clientes-v2.vercel.app/, versao_atual=desconhecida |
| Infraestrutura | Cloudflare Workers Produção | tipo=cloudflare_workers, provedor=Cloudflare, ambiente=producao, url=https://maisclientes-api.olfnetto.workers.dev/, versao_atual=18672b8a |
| Integração | PagBank | tipo=pagamento, autenticacao=chave_api, credencial_exposta_cliente=false |
| Integração | MercadoPago | tipo=pagamento, autenticacao=chave_api, credencial_exposta_cliente=false |
| Integração | Browserless | tipo=scraping, autenticacao=chave_api, credencial_exposta_cliente=false |

---

## 7. EXEMPLO: APLICAÇÃO NO DEFESAI SAÚDE (PRJ-225)

| Entidade | Instância | Campos principais | Observação |
|----------|-----------|-------------------|------------|
| Projeto | DefesaI Saúde | software, auditState=aguardando_avaliação_executiva, maturityScore=0.92 | |
| Fonte | github.com/Tokenizaa/DefesaAi_new | commit d1bfd7e1, TypeScript | Repositório é payment gateway, NÃO saúde. Identidade divergente. |
| Fonte | (não encontrado) | DefesaI-Saude-app e Defesai-Saude = 404 | Repositórios do app de saúde não acessíveis publicamente |
| Componente | Payment Gateway | tipo=backend, tecnologias=[TypeScript, Cloudflare Workers], caminho='src/' | Código é Adeus Multa (trânsito), não DefesaI Saúde |
| Banco | Supabase (tipado) | tipo=supabase, 32 tabelas tipadas, sem migrations versionadas | Schema em types/supabase.ts, sem DDL no repo |
| Infraestrutura | Cloudflare Workers | tipo=cloudflare_workers, wrangler.json | Rotas apontam para multa.emprestamais.shop, não saude.defesai.com.br |
| Integração | PagBank | tipo=pagamento | Webhook sem assinatura HMAC (P0) |
| Integração | GGPIXAPI | tipo=pagamento | Webhook sem idempotência (P0) |

**Limitação identificada:** Não foi possível associar o app saude.defesai.com.br a um repositório público. A representação técnica do PRJ-225 está baseada no repositório DefesaAi_new (payment gateway), com divergência de identidade documentada.

---

## 8. PRÓXIMOS PASSOS DE IMPLEMENTAÇÃO

1. Criar migration para as 4 novas tabelas (project_components, project_databases, project_infrastructure, project_integrations)
2. Adicionar tipos TypeScript em platform.ts
3. Adicionar métodos CRUD em repository.ts
4. Adicionar métodos de domínio em project-domain.ts
5. Adicionar rotas API em server.ts
6. Adicionar campo `verificado_operacionalmente` em project_audit_findings
7. Criar script de popular o modelo com dados dos dois pilotos
8. Validar persistência (quando Supabase estiver configurado)
