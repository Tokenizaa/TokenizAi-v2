# Pré-Auditoria de Banco de Dados — PRJ-226 MaisClientes v3.2 / MapScrape

**Projeto:** PRJ-226 «MaisClientes v3.2 / MapScrape» (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Commit auditado:** 378503f9 (branch: main, não confirmado localmente; commit existe no remoto)
**Repositório:** https://github.com/Tokenizaa/MaisClientes-v3.2
**Domínio delegado:** database-optimizer (Schema Supabase/PostgreSQL, queries, índices, migrações, PL/pgSQL, conexões e pool)
**Avaliado em:** commit `378503f92a41a1d5b6964008e294351c374db884` (docs(scraper): document browser reconnect and recovery boundary)
**Restrição LGPD:** apenas dados sintéticos para demonstrações; nenhum dado real coletado nesta avaliação

---

## 1. Maturidade (0-5)

**Maturidade: 3**

Justificativa: o schema base está bem modelado (tipos, constraints, chaves estrangeiras, RLS habilitado em todas as tabelas, índices adequados em FKs e padrões de consulta comuns) e as migrações são idempotentes (`IF NOT EXISTS`). No entanto, não atinge maturidade 4 por faltar: pool de conexões (PgBouncer/transaction pooler), uso de transações, rotinas PL/pgSQL, queries otimizadas com EXPLAIN ANALYZE, eliminação de padrões N+1, e migrações reversíveis (DOWN). Há também um desligamento crítico entre o camada `db.ts` (schema `mapscrape`, tabelas `users`/`searches`) e as migrações reais (schema `public`, tabelas `app_users`/`scrape_jobs`) — veja Problemas encontrados.

Maturidade 4 ou 5 exigiria evidência verificável de pooling configurado, transações explícitas, routines PL/pgSQL, planos de consulta verificados e ausência de N+1 — nenhum desses itens está presente no commit auditado.

---

## 2. Evidências

### 2.1 Migrações (pasta `supabase/migrations/`, commit 378503f9)

| Arquivo | Descrição |
|---|---|
| `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql` | Schema core: `app_users`, `projects`, `categories`, `scrape_jobs`, `places`, `api_credentials`, `audit_logs`, `scraper_settings` — RLS habilitado, todos os acessos revogados de `anon`/`authenticated` |
| `supabase/migrations/20261030072101_add_server_state_persistence.sql` | Tabela `app_state` (jsonb) |
| `supabase/migrations/20261030072220_index_job_relations_and_restrict_rls_helper.sql` | Índices FK `scrape_jobs(project_id)`, `scrape_jobs(category_id)`; restringe `rls_auto_enable()` |
| `supabase/migrations/20261030072356_grant_server_role_access_to_application_tables.sql` | Grants to `service_role` |
| `supabase/migrations/20261030082632_scope_categories_to_projects.sql` | `categories.project_id` FK + índices únicos `(project_id, lower(name))` e `(project_id, id)`; `scrape_jobs(project_id, category_id)` composto + índice |
| `supabase/migrations/20261030082638_require_project_for_search_categories.sql` | `categories.project_id` NOT NULL |
| `supabase/migrations/20261030083020_preserve_jobs_when_project_removed.sql` | Recria FK `scrape_jobs.project_id` ON DELETE SET NULL |
| `supabase/migrations/20261030184927_add_neighborhood_to_places.sql` | Coluna `places.neighborhood` |
| `supabase/migrations/20261031000337_mapscrape_runtime_state_and_cancel.sql` | `app_state` + `scrape_jobs.cancel_requested` |
| `supabase/migrations/20261031045726_durable_scrape_discovery_queue.sql` | `scrape_jobs` (phase, discovery_checkpoint, candidate_cursor, retry_count, heartbeat_at) + tabela `scrape_candidates` com 2 índices |
| `supabase/migrations/20261031052000_durable_scrape_search_sessions.sql` | Tabela `scrape_search_sessions` + colunas `search_session_id` em jobs/candidates + 4 índices parciais |
| `supabase/migrations/20261031192622_shared_scrape_session_lease_and_queue_lifecycle.sql` | `scrape_search_sessions.worker_locked_until` + índice parcial; `scrape_candidates.job_id` ON DELETE SET NULL |
| `supabase/migrations/20261031194000_allow_independent_scrape_sessions.sql` | Remove unique constraint `(user_id, scope_key)`; cria índice `(user_id, scope_key, created_at desc)` |

**Trecho representativo — schema core (índices, RLS, constraints):**
```sql
-- 20261030072036_create_maisclientes_core_schema.sql (linhas 1-77)
create table if not exists public.app_users (
  id text primary key,
  email text not null unique,
  name text not null default '',
  password_hash text not null,
  role text not null default 'user' check (role in ('admin','user')),
  created_at timestamptz not null default now()
);
create table if not exists public.projects (
  id text primary key, name text not null, user_id text not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz
);
create index if not exists projects_user_created_idx on public.projects(user_id, created_at desc);
create table if not exists public.scrape_jobs (
  id text primary key, user_id text not null references public.app_users(id) on delete cascade,
  segment text not null, project_name text, project_id text references public.projects(id) on delete set null,
  category_id text references public.categories(id) on delete set null, location text not null,
  limit_requested integer not null default 20 check (limit_requested between 1 and 200),
  status text not null default 'running' check (status in ('running','completed','partial','stopped','failed')),
  ...
  created_at timestamptz not null default now(), completed_at timestamptz
);
create index if not exists scrape_jobs_user_created_idx on public.scrape_jobs(user_id, created_at desc);
create index if not exists scrape_jobs_status_created_idx on public.scrape_jobs(status, created_at desc);
create table if not exists public.places (
  id text primary key, job_id text not null references public.scrape_jobs(id) on delete cascade,
  ...
  collected_at timestamptz not null default now()
);
create index if not exists places_job_collected_idx on public.places(job_id, collected_at desc);
create index if not exists places_source_place_id_idx on public.places(source_place_id) where source_place_id is not null;
create unique index if not exists places_source_url_unique_idx on public.places(source_url) where source_url is not null and source_url <> '';
-- ... (idempotente para api_credentials, audit_logs, scraper_settings)
alter table public.app_users enable row level security;
-- ... (todas as 9 tabelas habilitam RLS)
revoke all on public.app_users, public.projects, public.categories, public.scrape_jobs,
  public.places, public.api_credentials, public.audit_logs, public.scraper_settings from anon, authenticated;
```

**Trecho — índice parcial para deduplicação de candidatos (durable queue):**
```sql
-- 20261031045726_durable_scrape_discovery_queue.sql
create table if not exists public.scrape_candidates (
  id text primary key,
  job_id text not null references public.scrape_jobs(id) on delete cascade,
  user_id text not null references public.app_users(id) on delete cascade,
  source_key text not null,
  source_url text not null,
  ordinal integer not null check (ordinal >= 0),
  status text not null default 'discovered'
    check (status in ('discovered', 'processing', 'processed', 'duplicate', 'failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  ...
  constraint scrape_candidates_job_source_unique unique (job_id, source_key),
  constraint scrape_candidates_job_ordinal_unique unique (job_id, ordinal)
);
create index if not exists scrape_candidates_job_status_ordinal_idx
  on public.scrape_candidates (job_id, status, ordinal);
```

### 2.2 Camada de dados — `src/worker.ts` (uso ativo, schema `public`)

Todas as chamadas usam `from('tabela')` sem prefixo de schema → schema `public`, coerente com as migrações. Não há `schema('mapscrape')`.

- **Health check:** `db.from('app_state').select('id').eq('id', 'main').maybeSingle()` (linha 501)
- **Login:** `db.from('app_users').select('*').eq('email', ...).single()` (linha 517)
- **Jobs:** `db.from('scrape_jobs').insert(...)` / `.update(...).eq('id', ...)` / `.select('*').eq('user_id', ...)` (linhas 621, 761, 792)
- **Places:** `db.from('places').insert(...)` dentro de loop (linha 903), `db.from('places').select('*').eq('job_id', ...)` (linha 714)
- **Categorias/Projetos:** `db.from('categories')`, `db.from('projects')` (linhas 828, 845)
- **Cliente Supabase:** singleton por módulo (`let supabase: SupabaseClient | null = null`, linha 68), Service Role Key, sem pooling configurado.

### 2.3 Camada de dados — `src/server/db.ts` (código legado / não utilizado nos caminhos ativos)

Usa `schema('mapscrape')` — schema que **não existe** nas migrações — com tabelas `users`, `searches`, `places`, `projects`, `search_categories`, `run_reports`, `api_credentials`. Exemplo:

```ts
// db.ts linha 84-87
const { data, error } = await db
  .schema('mapscrape').from('users')
  .select('*')
  .eq('id', id)
  .single();
// db.ts linha 276: insere em schema('mapscrape').from('searches')  -- tabela não existe nas migrações
// db.ts linha 156: insere em schema('mapscrape').from('users')    -- tabela não existe nas migrações
```

Nenhum arquivo de rota ou worker importa `db.ts`; o `worker.ts` é o único caminho de persistência ativo.

### 2.4 Variáveis de ambiente e runtime

- `.env.example`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — nenhuma referência a pooler / porta 6543 / PgBouncer.
- `wrangler.toml`: Cloudflare Worker (`src/worker.ts`), Durable Object `ScraperSession`, variáveis `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (via `.env`). Sem configuração de pool de conexões.

---

## 3. Pontos Fortes

1. **Schema normalizado e bem tipado:** chaves primárias `text` (IDs gerados pela aplicação), `timestamptz` para timestamps, `CHECK` constraints em `status`, `role`, `limit_requested`, `attempt_count`, `ordinal`.
2. **Índices adequados em chaves estrangeiras:** `projects(user_id)`, `scrape_jobs(user_id)`, `scrape_jobs(project_id)`, `scrape_jobs(category_id)`, `places(job_id)`, `scrape_candidates(job_id)`, `scrape_candidates(user_id)` — evitam seq scans em joins.
3. **Índices compostos para filtros + ordenação:** `projects(user_id, created_at desc)`, `scrape_jobs(user_id, created_at desc)`, `scrape_jobs(status, created_at desc)`, `places(job_id, collected_at desc)` — atendem diretamente aos padrões de listagem do dashboard/histórico.
4. **Índices parciais bem aplicados:** `places(source_place_id) WHERE source_place_id IS NOT NULL`, `places(source_url) WHERE source_url IS NOT NULL AND source_url <> ''`, `scrape_candidates(session_id, source_key) WHERE session_id IS NOT NULL`, `scrape_search_sessions(worker_locked_until) WHERE worker_locked_until IS NOT NULL` — dedup transacional e lease de sessão.
5. **RLS habilitado em todas as 11 tabelas:** nenhum acesso direto de `anon`/`authenticated`; privilégios concedidos apenas a `service_role` — o aplicativo opera server-side com service role, isolando o cliente público.
6. **Migrações idempotentes:** todas usam `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ALTER ... ADD COLUMN IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS` — seguras para reaplicação.
7. **API credentials com hash:** `api_key_hash` único, armazenado como SHA-256 (middleware `src/server/auth.ts`), verificação ativa via `status = 'active'`.
8. **Auditoria sensível a LGPD:** `src/server/audit-log.ts` redige campos sensíveis (`phone`, `email`, `cpf`, `cnpj`, `password`, `token`, `authorization`, `secret`, `apikey`, `service.?role`, `credential`) antes de gravar em `audit_logs`.
9. **Supabase client singleton com sessão desativada:** `autoRefreshToken: false`, `persistSession: false`, `detectSessionInUrl: false` — adequado a serverless.

---

## 4. Problemas Encontrados

### P1 — Desligamento de schema entre `db.ts` e migrações (crítico)
`src/server/db.ts` consulta `schema('mapscrape')` com tabelas `users`, `searches`, `search_categories`, `run_reports`, `api_credentials`. As migrações criam essas tabelas em `public` com nomes `app_users`, `scrape_jobs`, `categories`, `projects` — e não existem tabelas `users`, `searches`, `search_categories`, `run_reports` nem o schema `mapscrape`. Este módulo estaria quebrado se usado. Felizmente, não é importado pelos caminhos ativos (`worker.ts` usa `from()` sem schema, em `public`), mas é código morto que gera risco de regressão se alguém o reativar.

**Arquivo:** `src/server/db.ts` (linhas 84, 96, 156, 198, 215, 276, 301, 308, 322, 407, 514, 554, 564, 597, 601, 609, 629, 638, 658, 691, 712, 725, 739, 756, 761, 766, 779, 805, 818, 831, 848, 853, 858, 871)

### P2 — Ausência de pool de conexões
Não há configuração de PgBouncer / transaction pooler, nem referência à porta 6543, nem `pool` no cliente Supabase. Cada invocação serverless (Vercel Function / Cloudflare Worker) abre sua própria conexão direta ao Postgres. Sob carga, isso pode esgotar `max_connections` e causar `connection refused`.

**Arquivos:** `src/worker.ts` (linhas 68-77), `src/server/db.ts` (linhas 14-38), `.env.example` (sem variável de pooler)

### P3 — Nenhuma transação explícita
Não há `BEGIN`/`COMMIT`/`ROLLBACK` nem uso de `supabase.rpc` para transações. Operações de múltiplas gravações (ex. inserir place + atualizar job) não são atômicas. Em `worker.ts`, `savePlace` é chamado dentro de loop sem transação nem batch insert.

**Arquivos:** `src/worker.ts` (linhas 376-396, 465-484), `src/server/db.ts` (todas as funções de escrita)

### P4 — Padrões de consulta N+1 / múltiplas viagens
`listPlaceCategories`, `getPlacesByIds`, `getAllPlaces`, `listAuditLogs` executam duas ou mais consultas sequenciais (buscar IDs de jobs primeiro, depois filtrar lugares/logs) em vez de um único JOIN ou subconsulta.

**Arquivos:** `src/server/db.ts` (linhas 550-570, 600-618, 638-646, 662-677); `src/server/audit-log.ts` (linhas 112-125)

### P5 — `SELECT *` generalizado
Todas as consultas usam `.select('*')`, incluindo `audit_logs` (coluna `metadata` grande) e `places` (muitas colunas de texto longo). Aumenta tráfego rede/memória sem necessidade.

**Arquivos:** `src/worker.ts` (múltiplas linhas), `src/server/db.ts` (múltiplas linhas), `src/server/audit-log.ts` (linha 95)

### P6 — Sem rotinas PL/pgSQL, triggers ou funções
Zero funções armazenadas, triggers ou procedimentos nas migrações. Lógica de negócio (dedup, lease, contagem) fica toda na aplicação, expondo condições de corrida em operações como `increment attempt_count` ou `update heartbeat_at`.

**Arquivos:** Todas as 13 migrações em `supabase/migrations/` — nenhuma contém `CREATE FUNCTION`, `CREATE TRIGGER`, `LANGUAGE plpgsql`.

### P7 — Sem migrações reversíveis (DOWN)
Não há scripts de rollback. Alterações destrutivas (ex. `20261030083020_preserve_jobs_when_project_removed.sql` drop+recria FK; `20261031194000_allow_independent_scrape_sessions.sql` drop constraint) não têm inversa documentada.

**Arquivos:** `supabase/migrations/` (todos os 13 arquivos)

### P8 — `db.ts` referencia colunas que não existem nas migrações
Ex.: `db.ts` `updateProject` filtra por `consumer_project` e `normalized_name`, mas a migration `20261030072036` cria `projects` sem essas colunas (`id`, `name`, `user_id`, `created_at`, `updated_at` apenas). Isso reforça que `db.ts` é legado e inconsistente com o schema atual.

**Arquivos:** `src/server/db.ts` (linhas 712-775) vs `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql` (linhas 11-14)

---

## 5. Riscos

| Risco | Impacto | Probabilidade | Mitigação sugerida |
|---|---|---|---|
| Conexões esgotadas sob carga (sem pooler) | Indisponibilidade da API | Alta (produção) | Configurar PgBouncer / transaction pooler na URL do Supabase (porta 6543) |
| `db.ts` reativado acidentalmente → queries em schema/tabela inexistente | Erros 500 em cadastro/login/jobs | Média | Remover `db.ts` ou apontá-lo para `public` com nomes corretos |
| Gravações não atômicas (place + job) | Dados órfãos / inconsistência | Média | Usar transações ou `supabase.rpc` com PL/pgSQL |
| N+1 em `listPlaces` / `listAuditLogs` | Lentidão linear com volume | Média | Substituir por JOIN único ou subconsulta |
| `SELECT *` em tabelas largas (`audit_logs.metadata`, `places`) | Alto uso de memória/rede | Baixa/Média | Projetar apenas colunas necessárias |
| Sem rollback de migrações | Dificuldade de recuperação em falha de deploy | Baixa | Adicionar DOWN migrations ou testar reversão em staging |
| Condição corrida em `attempt_count` / `heartbeat_at` (sem PL/pgSQL atomic) | Duplicação de candidatos / leases perdidos | Baixa | Mover lógica crítica para função PL/pgSQL com `FOR UPDATE` |

---

## 6. Pendências

1. Confirmar branch `main` no GitHub e que o commit 378503f9 é o ponto de referência da pré-auditoria.
2. Verificar se `db.ts` é importado em algum ponto não mapeado (busca completa por `from './db'` / `from '../db'`).
3. Validar que o Supabase de produção tem exatamente as 11 tabelas e índices listados nas 13 migrações.
4. Verificar se `SUPABASE_SERVICE_ROLE_KEY` está configurada no ambiente de produção (Vercel / Cloudflare).
5. Revisar se o Durable Object `ScraperSession` (Cloudflare) compartilha conexão Supabase com o worker principal (ambos criam cliente próprio).

---

## 7. Recomendações

1. **Remover ou corrigir `src/server/db.ts`:** apontar para schema `public` e nomes de tabela reais (`app_users`, `scrape_jobs`, `categories`, `projects`, `api_credentials`) ou excluir o arquivo para evitar regressão.
2. **Configurar pool de conexões:** usar transaction pooler do Supabase (porta 6543) na `DATABASE_URL`/`SUPABASE_URL` do worker, apenas quando host/credenciais/porta baterem com o pooler direto (não substituir substring em credenciais/nomes de banco).
3. **Adicionar transações:** agrupar operações multi-gravação (job + places) em transação explícita via `supabase.rpc` com PL/pgSQL ou cliente com suporte a transações.
4. **Eliminar N+1:** substituir consultas encadeadas em `listPlaceCategories`, `getPlacesByIds`, `getAllPlaces`, `listAuditLogs` por um único JOIN ou subconsulta correlata.
5. **Projetar colunas:** trocar `.select('*')` por lista de colunas necessárias, especialmente em `audit_logs` e `places`.
6. **Adicionar rotinas PL/pgSQL:** mover dedup de candidatos, lease de sessão e incremento atômico de `attempt_count`/`heartbeat_at` para funções server-side.
7. **Criar migrações DOWN reversíveis:** documentar rollback para cada migration, especialmente as que alteram constraints.
8. **Adicionar índices ausentes:** `audit_logs(level)`, `audit_logs(category)`, `places(category)`, `scrape_jobs(segment)`, `scrape_jobs(location)`.
9. **Executar EXPLAIN ANALYZE** nas queries críticas (listagem de jobs, lugares, audit log) e verificar planos (Index Scan vs Seq Scan).
10. **Monitorar queries lentas:** ativar `pg_stat_statements` ou logs do Supabase para detecção de regressões.

---

## 8. Prioridade (P0-P3)

- **P0:** Corrigir/remover `db.ts` (desligamento de schema) — risco de erro 500 se reativado.
- **P0:** Configurar pool de conexões (PgBouncer/transaction pooler) — risco de esgotamento de conexões em produção.
- **P1:** Adicionar transações para gravações multi-tabela (job + places).
- **P1:** Eliminar padrões N+1 nas funções de listagem.
- **P2:** Substituir `SELECT *` por projeção de colunas.
- **P2:** Adicionar índices ausentes (`audit_logs(level/category)`, `places(category)`, `scrape_jobs(segment/location)`).
- **P3:** Adicionar rotinas PL/pgSQL para atomicidade de dedup/lease.
- **P3:** Criar migrações DOWN / rollback.
- **P3:** Executar EXPLAIN ANALYZE e configurar `pg_stat_statements`.

---

## 9. Próxima Ação

Corrigir ou remover `src/server/db.ts` para eliminar o desligamento de schema com as migrações (`mapscrape` vs `public`, `users`/`searches` vs `app_users`/`scrape_jobs`), e configurar o transaction pooler do Supabase (porta 6543) nas variáveis de ambiente de produção antes de qualquer release.

---

## 10. Critério de Conclusão

A pré-auditoria de banco de dados estará concluída quando:

- [ ] `db.ts` removido ou corrigido para schema `public` com nomes de tabela coerentes com as migrações.
- [ ] Pool de conexões configurado e validado (sem erros de `max_connections` em teste de carga simulado).
- [ ] Pelo menos uma operação multi-gravação coberta por transação explícita.
- [ ] Queries de listagem revisadas para eliminar N+1 (evidência: uma única consulta SQL por listagem).
- [ ] Índices ausentes criados e EXPLAIN ANALYZE executado nas queries críticas com plano Index Scan confirmado.
- [ ] Relatório assinado pelo revisor de banco de dados.

---

**Subagent:** Hermes Agent (database-optimizer delegation)
**Arquivo do relatório:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/database-optimizer-prj226-maisclientes.md`
**Base de evidências:** commit `378503f92a41a1d5b6964008e294351c374db884` do repositório https://github.com/Tokenizaa/MaisClientes-v3.2 (arquivos: 13 migrações em `supabase/migrations/`, `src/worker.ts`, `src/server/db.ts`, `src/server/audit-log.ts`, `src/server/auth.ts`, `src/server/middleware/auth.ts`, `src/shared/types.ts`, `wrangler.toml`, `.env.example`)