# 18 — Plano de Integração de Banco de Dados: Paperclip (Drizzle) → TokenizAi (Supabase)

> **Repositório:** Tokenizaa/TokenizAi (main)  
> **Diretório:** `documentação institucional/`  
> **Versão:** 1.0  
> **Data:** 29 de novembro de 2026  
> **Responsável:** Hermes Agent (especialista Database Optimizer)  
> **Autoridade:** Netto Farias (Founder, NettosCorp)  
> **Classificação:** PLANEJADO — ainda não executado em produção

---

## 1. Objetivo e escopo

Comparar o schema Supabase do TokenizAi v2 (`supabase/migrations/001_initial_schema.sql` + migrations `002` a `011`) com o schema Drizzle do Paperclip (`packages/db/src/schema.ts` e `packages/db/migrations/0000_initial_schema.sql`). Para cada tabela Paperclip (`companies`, `users`, `roles`, `memberships`, `agents`, `skills`, `positions`, `departments`, `projects`, `project_tasks`, `governance_records`), identificar o equivalente no TokenizAi, colunas, tipos, índices, constraints e relacionamentos. Produzir plano de migrations **não destrutivas** para incorporar as tabelas Paperclip faltantes ao TokenizAi.

Este documento segue as regras do índice institucional (`00-INDICE-E-GOVERNANCA.md`): toda afirmação técnica cita origem ([EVIDENCIADO], [INFERIDO], [PLANEJADO], [AUSENTE]). Não executa migrations — apenas propõe o plano e o SQL idempotente.

---

## 2. Fontes analisadas

| Fonte | Caminho | Conteúdo |
|-------|---------|----------|
| TokenizAi schema base | `supabase/migrations/001_initial_schema.sql` | [EVIDENCIADO] 806 linhas: perfis_empresariais, departamentos, agentes_empresariais, equipes, clientes, projetos, entregas_de_projeto, atividades_de_projeto, interacoes_de_cliente, negocios, produtos, assinaturas, pagamentos_de_assinatura, lancamentos_financeiros, automacoes, metas, aprovacoes, auditoria, runs, tasks, activities, costs, attachments + RLS + helper functions |
| TokenizAi mig 002 | `supabase/migrations/002_add_organizational_model.sql` | [EVIDENCIADO] `empresas` + `empresa_id` em `departamentos` e `perfis_empresariais` |
| TokenizAi mig 003 | `supabase/migrations/003_add_agent_lifecycle.sql` | [EVIDENCIADO] `agentes_runtime`, `agent_lifecycle_events` |
| TokenizAi mig 004 | `supabase/migrations/004_add_skills_catalog.sql` | [EVIDENCIADO] `skills_catalog` |
| TokenizAi mig 005 | `supabase/migrations/005_add_task_hierarchy.sql` | [EVIDENCIADO] `task_hierarchy` + colunas `progress`/`deadline` em `tasks` |
| TokenizAi mig 006 | `supabase/migrations/006_add_executions.sql` | [EVIDENCIADO] `executions` |
| TokenizAi mig 007 | `supabase/migrations/007_add_routines.sql` | [EVIDENCIADO] `routines` + colunas em `automacoes` |
| TokenizAi mig 008 | `supabase/migrations/008_add_connectors.sql` | [EVIDENCIADO] `connectores` |
| TokenizAi mig 009 | `supabase/migrations/009_add_budgets.sql` | [EVIDENCIADO] `budgets` + view `budget_resumo` |
| TokenizAi mig 010 | `supabase/migrations/010_add_audit_log.sql` | [EVIDENCIADO] `audit_log` |
| TokenizAi mig 011 | `supabase/migrations/011_add_empresa_usuario.sql` | [EVIDENCIADO] `empresa_usuario` + RLS |
| Paperclip Drizzle schema | `packages/db/src/schema.ts` | [EVIDENCIADO] 427 linhas: companies, users, roles, memberships, agents, skills, positions, departments, projects, project_tasks, governance_records + Zod schemas |
| Paperclip SQL migration | `packages/db/migrations/0000_initial_schema.sql` | [EVIDENCIADO] 338 linhas: mesmo conjunto de 11 tabelas + RLS + `app_current_company_id()` + policies |

---

## 3. Contexto arquitetural (regra permanente)

Conforme o índice institucional (item 1 do aviso e item 4 dos princípios), Paperclip é **referência histórica**. Conceitos aproveitados devem ser reimplementados no domínio próprio do TokenizAi, sem dependência do software Paperclip. O runtime operacional oficial do TokenizAi V2 é o Hermes. Este plano incorpora apenas o **modelo de dados relacional** do Paperclip como extensão não destrutiva do schema Supabase existente.

---

## 4. Mapeamento de equivalência — tabela por tabela

Abaixo, cada tabela Paperclip é confrontada com o(s) equivalente(s) no TokenizAi. Colunas, tipos, índices, constraints e relacionamentos são listados com a origem da evidência.

### 4.1 companies ↔ empresas

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `companies` (uuid PK) | `empresas` (uuid PK, mig 002) | [EVIDENCIADO] equivalente funcional |
| id | `uuid PK default gen_random_uuid()` | `uuid PK default uuid_generate_v4()` | [EVIDENCIADO] |
| name | `varchar(255) NOT NULL` | `nome text NOT NULL` | [EVIDENCIADO] renomeado |
| slug | `varchar(100) NOT NULL UNIQUE` | `codigo text UNIQUE NOT NULL` | [EVIDENCIADO] renomeado |
| tier | `varchar(50) NOT NULL DEFAULT 'Mid-Market'` | `plano text NOT NULL DEFAULT 'basico' check (...)` | [INFERIDO] semântica próxima |
| status | `varchar(50) NOT NULL DEFAULT 'prospect'` | `status text NOT NULL DEFAULT 'ativa' check ('ativa','suspensa','cancelada')` | [EVIDENCIADO] valores diferentes |
| primary_contact | `varchar(255)` | — (não mapeado) | [AUSENTE] no TokenizAi |
| contact_email | `varchar(255)` | `email text` | [EVIDENCIADO] |
| mrr | `numeric(12,2) DEFAULT 0` | `mrr_brl numeric(14,2) NOT NULL DEFAULT 0` (em clientes, não empresas) | [INFERIDO] |
| health_score | `varchar(20) DEFAULT 'estável'` | — | [AUSENTE] |
| owner_id | `uuid` | — (não mapeado) | [AUSENTE] |
| last_interaction | `timestamptz` | — | [AUSENTE] |
| origin | `varchar(50) DEFAULT 'real_local'` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at timestamptz default now()` | [EVIDENCIADO] |
| Índice | `companies_slug_idx ON companies(slug)` | `empresas.codigo` já é UNIQUE (cria índice implícito) | [EVIDENCIADO] |
| FKs | nenhuma | nenhuma | [EVIDENCIADO] |
| RLS | `ENABLE ROW LEVEL SECURITY` + policies (via `app_current_company_id()`) | `empresas` não tem RLS no TokenizAi (002 não habilita) | [PLANEJADO] adicionar |

**Conclusão:** `empresas` (mig 002) cobre `companies`. Falta: `primary_contact`, `owner_id`, `last_interaction`, `health_score`, `origin`. RLS não existe em `empresas` no TokenizAi.

---

### 4.2 users ↔ perfis_empresariais

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `users` (uuid PK) | `perfis_empresariais` (uuid PK, 001) | [EVIDENCIADO] equivalente funcional |
| id | `uuid PK` | `uuid PK` | [EVIDENCIADO] |
| name | `varchar(255) NOT NULL` | `nome text NOT NULL` | [EVIDENCIADO] |
| email | `varchar(255) NOT NULL UNIQUE` | `email text UNIQUE NOT NULL` | [EVIDENCIADO] |
| role_title | `varchar(255)` | `role text NOT NULL check (...)` | [INFERIDO] valores diferentes (Paperclip: free text; TokenizAi: check constraint com 5 papéis) |
| department | `varchar(255)` | `departamento_id uuid → departamentos` | [EVIDENCIADO] normalizado no TokenizAi |
| department_id | `uuid` | `departamento_id uuid` + FK `fk_perfil_departamento` | [EVIDENCIADO] |
| position_id | `uuid` | — (não mapeado) | [AUSENTE] (será adicionado via `positions`) |
| manager_id | `uuid` (self-ref users) | — | [AUSENTE] |
| avatar_url | `varchar(500)` | `avatar_url text` | [EVIDENCIADO] |
| capacity_percent | `integer NOT NULL DEFAULT 100` | — | [AUSENTE] |
| access_role | `varchar(50) DEFAULT 'operacional'` | — (role é o campo de papel) | [INFERIDO] |
| authority_level | `varchar(50) DEFAULT 'operacional'` | — | [AUSENTE] |
| competencies | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| assigned_project_ids | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| origin | `varchar(50) DEFAULT 'real_local'` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| Índice | `users_email_idx ON users(email)` | `idx_perfis_email ON perfis_empresariais(email)` (único já) + `idx_perfis_departamento` | [EVIDENCIADO] |
| FKs | `department_id` (não há FK no Drizzle!), `position_id`, `manager_id` | `departamento_id → departamentos(id)` | [INFERIDO] Paperclip Drizzle não declara FK para department_id/position_id/manager_id |
| RLS | `users_own_view` / `users_own_write` (id = auth.uid()) | RLS habilitado, política de isolamento por departamento | [EVIDENCIADO] modelos diferentes |

**Conclusão:** `perfis_empresariais` cobre `users`. Falta: `position_id`, `manager_id`, `capacity_percent`, `authority_level`, `competencies`, `assigned_project_ids`, `origin`. A coluna `position_id` será necessária para integrar `positions`.

---

### 4.3 roles ↔ (não há equivalente direto)

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `roles` (uuid PK) | Nenhuma tabela dedicada | [AUSENTE] no TokenizAi |
| id | `uuid PK` | — | [AUSENTE] |
| code | `varchar(50) NOT NULL UNIQUE` | `perfis_empresariais.role` (text com check) | [INFERIDO] papel embutido, não tabela |
| label | `varchar(255) NOT NULL` | — | [AUSENTE] |
| authority_level | `varchar(50) NOT NULL` | — | [AUSENTE] |
| description | `text` | — | [AUSENTE] |
| allowed_modules | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| can_approve_governance | `boolean DEFAULT false` | — | [AUSENTE] |
| can_manage_finance | `boolean DEFAULT false` | — | [AUSENTE] |
| can_edit_projects | `boolean DEFAULT false` | — | [AUSENTE] |
| can_manage_org | `boolean DEFAULT false` | — | [AUSENTE] |
| can_homologate_agents | `boolean DEFAULT false` | — | [AUSENTE] |
| can_manage_runtime | `boolean DEFAULT false` | — | [AUSENTE] |
| can_orchestrate_inter_agent | `boolean DEFAULT false` | — | [AUSENTE] |
| can_manage_admin | `boolean DEFAULT false` | — | [AUSENTE] |
| origin | `varchar(50)` | — | [AUSENTE] |
| created_at | `timestamptz default now()` | — | [AUSENTE] |
| Índice | `roles_code_idx ON roles(code)` | — | [AUSENTE] |
| RLS | `roles_view` (SELECT true) | — | [AUSENTE] |

**Conclusão:** Não há tabela `roles` no TokenizAi. O papel é um campo com check constraint em `perfis_empresariais`. As permissões granulares (flags booleanas, allowed_modules) não existem. Tabela `roles` é **faltante** e deve ser incorporada.

---

### 4.4 memberships ↔ empresa_usuario

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `memberships` (uuid PK) | `empresa_usuario` (uuid PK, mig 011) | [EVIDENCIADO] equivalente funcional |
| id | `uuid PK` | `uuid PK` | [EVIDENCIADO] |
| user_id | `uuid NOT NULL → users(id) ON DELETE CASCADE` | `usuario_id uuid NOT NULL → perfis_empresariais(id) ON DELETE CASCADE` | [EVIDENCIADO] |
| company_id | `uuid NOT NULL → companies(id) ON DELETE CASCADE` | `empresa_id uuid NOT NULL → empresas(id) ON DELETE CASCADE` | [EVIDENCIADO] |
| status | `varchar(50) DEFAULT 'invited'` | — (não há status; usa role) | [INFERIDO] |
| role_id | `uuid → roles(id)` | `role text DEFAULT 'VIEWER' check ('ADMIN','MANAGER','OPERATOR','VIEWER')` | [INFERIDO] texto vs FK |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| Índice | `memberships_user_company_idx (user_id, company_id)` | `idx_empresa_usuario_empresa`, `idx_empresa_usuario_usuario`, `idx_empresa_usuario_role` | [EVIDENCIADO] único composto em Paperclip; TokenizAi tem `constraint empresa_usuario_unique unique (empresa_id, usuario_id)` |
| RLS | `memberships_own_view` / `memberships_own_write` (user_id = auth.uid()) | RLS + política isolamento por empresa | [EVIDENCIADO] |

**Conclusão:** `empresa_usuario` cobre `memberships`. Diferença: Paperclip usa `role_id` (FK para roles) e `status`; TokenizAi usa `role` (texto com check) e não tem `status`. Se `roles` for incorporada, `memberships.role_id` pode apontar para ela.

---

### 4.5 agents ↔ agentes_empresariais + agentes_runtime

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `agents` (uuid PK) | `agentes_empresariais` (text PK, 001) + `agentes_runtime` (uuid PK, mig 003) | [INFERIDO] dividido em duas tabelas |
| id | `uuid PK` | `agentes_empresariais.id text PK` / `agentes_runtime.id uuid PK` | [INFERIDO] |
| blueprint_id | `uuid NOT NULL` | — | [AUSENTE] |
| blueprint_code | `varchar(100) NOT NULL` | `agentes_empresariais.slug text UNIQUE` | [INFERIDO] |
| instance_name | `varchar(255) NOT NULL` | `agentes_empresariais.nome text NOT NULL` | [EVIDENCIADO] |
| division | `varchar(100) NOT NULL` | `agentes_empresariais.divisao text` | [EVIDENCIADO] |
| position_id | `uuid` | — (não mapeado em agentes_empresariais) | [AUSENTE] |
| department_id | `uuid` | `agentes_empresariais.departamento_id text → departamentos(id)` (tipo text!) | [INFERIDO] tipo diferente (uuid vs text) |
| project_id | `uuid NOT NULL` | — (não há vínculo direto projeto-agente; projetos têm `managing_agent_id`, `team_agent_ids text[]`) | [AUSENTE] |
| project_name | `varchar(255) NOT NULL` | — | [AUSENTE] |
| runtime_engine | `varchar(100) NOT NULL` | `hermes_agent_id text` (correlação, não engine) | [INFERIDO] |
| provider | `varchar(100) NOT NULL` | — | [AUSENTE] |
| model | `varchar(255) NOT NULL` | — | [AUSENTE] |
| adapter | `varchar(100) NOT NULL` | — | [AUSENTE] |
| tools | `jsonb DEFAULT '[]' NOT NULL` | `agentes_empresariais.capabilities text[] DEFAULT '{}'` | [INFERIDO] array vs jsonb |
| permissions | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| credential_ref | `varchar(255) NOT NULL` | — | [AUSENTE] |
| env_ref_keys | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| max_executions_per_day | `integer NOT NULL` | — | [AUSENTE] |
| monthly_brl | `numeric(12,2) DEFAULT 0` | — | [AUSENTE] (budgets cobre orçamento, mas não por agente) |
| spent_brl | `numeric(12,2) DEFAULT 0` | `costs.cost_cents` (agregado, não por agente mensal) | [INFERIDO] |
| heartbeat_interval_sec | `integer NOT NULL` | `agentes_runtime.last_heartbeat_at` | [INFERIDO] |
| execution_state | `varchar(50) DEFAULT 'aguardando_paperclip'` | `agentes_runtime.status` / `life_cycle_state` | [EVIDENCIADO] |
| assigned_tasks_count | `integer DEFAULT 0` | — | [AUSENTE] |
| guardrail_policy | `text NOT NULL` | — | [AUSENTE] |
| last_heartbeat | `timestamptz` | `agentes_runtime.last_heartbeat_at` | [EVIDENCIADO] |
| origin | `varchar(50)` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| Índices | `agents_project_idx`, `agents_blueprint_idx` | `idx_agentes_runtime_slug`, `idx_agentes_runtime_hermes_id`, `idx_agentes_runtime_status`, `idx_agentes_slug`, `idx_agentes_departamento` | [EVIDENCIADO] |
| FKs | `position_id`, `department_id`, `project_id` | `departamento_id → departamentos(id)` (text) | [INFERIDO] `project_id` e `position_id` ausentes |
| RLS | isolamento por `company_id` (via `app_current_company_id()`) | `agentes_empresariais` RLS isolamento por departamento; `agentes_runtime` não tem RLS explicitamente listado no 001 (mas 003 não menciona RLS) | [PLANEJADO] revisar |

**Conclusão:** `agents` do Paperclip é coberto parcialmente por `agentes_empresariais` (cadastro) + `agentes_runtime` (estado efetivo Hermes). Falta: `blueprint_id`, `blueprint_code`, `position_id`, `project_id`, `provider`, `model`, `adapter`, `credential_ref`, `env_ref_keys`, `max_executions_per_day`, `monthly_brl`, `spent_brl`, `heartbeat_interval_sec`, `assigned_tasks_count`, `guardrail_policy`, `origin`. Diferença de tipo PK (uuid vs text) e departamento (uuid vs text).

---

### 4.6 skills ↔ skills_catalog

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `skills` (uuid PK) | `skills_catalog` (uuid PK, mig 004) | [INFERIDO] escopo diferente |
| id | `uuid PK` | `uuid PK` | [EVIDENCIADO] |
| code | `varchar(100) NOT NULL UNIQUE` | `name text NOT NULL` (não há code; `source_ref` existe) | [INFERIDO] |
| name | `varchar(255) NOT NULL` | `name text NOT NULL` | [EVIDENCIADO] |
| division | `varchar(100) NOT NULL` | — (não há division) | [AUSENTE] |
| description | `text NOT NULL` | `description text` | [EVIDENCIADO] |
| competencies | `jsonb DEFAULT '[]' NOT NULL` | `manifest jsonb DEFAULT '{}'` | [INFERIDO] |
| knowledge_areas | `jsonb DEFAULT '[]' NOT NULL` | — (dentro de manifest?) | [INFERIDO] |
| homologation_status | `varchar(50) DEFAULT 'catalogo'` | `progress text check ('CURRENT','OUTDATED','MODIFIED','REMOVED','FOREIGN')` | [INFERIDO] valores diferentes |
| paperclip_compatible | `boolean DEFAULT false` | `source text check ('agency-agents','paperclip','custom')` | [INFERIDO] |
| source_catalog | `varchar(100) DEFAULT 'Agency Agents (Acervo 283)'` | `source` + `source_ref` | [EVIDENCIADO] |
| origin | `varchar(50)` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| Índices | `skills_code_idx`, `skills_division_idx` | `idx_skills_catalog_name`, `idx_skills_catalog_source`, `idx_skills_catalog_progress` | [EVIDENCIADO] |
| RLS | `skills_view` (SELECT true) | `skills_catalog` não tem RLS explicitamente (não listado no 004) | [PLANEJADO] |

**Conclusão:** `skills_catalog` é o equivalente mais próximo, mas escopo diferente: Paperclip `skills` é catálogo de habilidades de agentes; TokenizAi `skills_catalog` é catálogo versionado de skills com manifest e estado de reconciliação. `code`, `division`, `homologation_status`, `paperclip_compatible` não têm coluna direta.

---

### 4.7 positions ↔ (não há equivalente)

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `positions` (uuid PK) | Nenhuma | [AUSENTE] |
| id | `uuid PK` | — | [AUSENTE] |
| title | `varchar(255) NOT NULL` | — | [AUSENTE] |
| department_id | `uuid NOT NULL` | `departamentos.id` (text PK) | [INFERIDO] tipo diferente |
| reports_to_position_id | `uuid` (self-ref) | — | [AUSENTE] |
| authority_level | `varchar(50) NOT NULL` | — | [AUSENTE] |
| holder_type | `varchar(50) NOT NULL` ('humano','agente_operacional','vago') | — | [AUSENTE] |
| holder_id | `uuid` (users.id or agents.id) | — | [AUSENTE] polimórfico |
| budget_limit_brl | `numeric(12,2) DEFAULT 0` | — | [AUSENTE] |
| responsibilities | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| project_ids | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| operational_state | `varchar(50) DEFAULT 'ativo'` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | — | [AUSENTE] |
| Índices | `positions_dept_idx`, `positions_holder_idx` | — | [AUSENTE] |
| RLS | `positions_company_isolation` (usa `company_id` que NÃO existe na tabela!) | — | [AUSENTE] (note: policy SQL de Paperclip referencia `company_id` que não está na tabela `positions` — possível bug do schema original) |

**Conclusão:** `positions` é **tabela faltante** no TokenizAi. Deve ser incorporada. Nota: o SQL do Paperclip referencia `company_id` em policies de `positions`, `departments` mas a tabela Drizzle não tem essa coluna — inconsistência a corrigir na adaptação.

---

### 4.8 departments ↔ departamentos

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `departments` (uuid PK) | `departamentos` (text PK, 001) | [EVIDENCIADO] equivalente funcional |
| id | `uuid PK` | `id text PK` | [INFERIDO] tipo diferente |
| code | `varchar(50) NOT NULL UNIQUE` | `codigo text UNIQUE NOT NULL` | [EVIDENCIADO] |
| name | `varchar(255) NOT NULL` | `nome text NOT NULL` | [EVIDENCIADO] |
| description | `text` | `descricao text` | [EVIDENCIADO] |
| head_position_id | `uuid` | — (não há) | [AUSENTE] (será preenchido via `positions`) |
| budget_allocated_brl | `numeric(12,2) DEFAULT 0` | — | [AUSENTE] |
| linked_channel_id | `uuid` | — | [AUSENTE] |
| created_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| (Paperclip não tem updated_at em departments) | — | `updated_at` | [INFERIDO] extra no TokenizAi |
| hierarquia | — | `departamento_pai_id text → departamentos(id)` (001) | [INFERIDO] TokenizAi tem hierarquia, Paperclip não |
| empresa_id | — | `empresa_id uuid → empresas(id)` (mig 002) | [INFERIDO] extra no TokenizAi (multi-tenant) |
| Índice | `departments_code_idx` | `codigo` já UNIQUE | [EVIDENCIADO] |
| FKs | `head_position_id` (não declarada no Drizzle) | `departamento_pai_id → departamentos(id)` | [INFERIDO] |
| RLS | `departments_company_isolation` (usa company_id inexistente) | RLS habilitado, política isolamento por departamento | [EVIDENCIADO] |

**Conclusão:** `departamentos` cobre `departments`. Falta em TokenizAi: `head_position_id`, `budget_allocated_brl`, `linked_channel_id`. Extra no TokenizAi: `departamento_pai_id`, `empresa_id`, `updated_at`. Tipo PK diferente (uuid vs text).

---

### 4.9 projects ↔ projetos

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `projects` (uuid PK) | `projetos` (text PK, 001) | [EVIDENCIADO] equivalente funcional |
| id | `uuid PK` | `id text PK` | [INFERIDO] |
| code | `varchar(50) NOT NULL UNIQUE` | `codigo text UNIQUE NOT NULL` | [EVIDENCIADO] |
| name | `varchar(255) NOT NULL` | `nome text NOT NULL` | [EVIDENCIADO] |
| objective | `text NOT NULL` | `strategic_objective text` (adicionado via ALTER no 001) | [INFERIDO] |
| description | `text NOT NULL` | `problem_to_solve text` / `expected_outcome text` | [INFERIDO] dividido |
| area | `varchar(255) NOT NULL` | — | [AUSENTE] |
| lead_id | `uuid NOT NULL → users(id)` | `owner_name text NOT NULL` (não há FK para usuário!) | [INFERIDO] Paperclip tem FK real; TokenizAi armazena nome como texto |
| lead_name | `varchar(255) NOT NULL` | `owner_name text NOT NULL` | [EVIDENCIADO] |
| budget_brl | `numeric(12,2)` | `budget_brl numeric(14,2) NOT NULL DEFAULT 0` | [EVIDENCIADO] |
| spent_brl | `numeric(12,2)` | `spent_brl numeric(14,2) NOT NULL DEFAULT 0` | [EVIDENCIADO] |
| human_team_ids | `jsonb DEFAULT '[]' NOT NULL` | `team_agent_ids text[] DEFAULT '{}'` | [INFERIDO] uuid[] vs text[] |
| selected_agent_ids | `jsonb DEFAULT '[]' NOT NULL` | `team_agent_ids text[]` | [INFERIDO] |
| operational_instance_ids | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| status | `varchar(50) DEFAULT 'planejamento'` | `stage text NOT NULL DEFAULT 'Descoberta'` | [INFERIDO] valores diferentes |
| priority | `varchar(20) DEFAULT 'média'` | `priority text check ('Baixa','Media','Alta','Critica')` | [EVIDENCIADO] valores diferentes |
| deadline | `timestamptz` | `start_date date` / `end_date date` | [INFERIDO] |
| progress | `integer DEFAULT 0` | `progress integer NOT NULL DEFAULT 0 check (0-100)` | [EVIDENCIADO] |
| repo_slug | `varchar(255)` | — | [AUSENTE] |
| architecture_summary | `text` | — | [AUSENTE] |
| requirements | `jsonb DEFAULT '[]' NOT NULL` | — | [AUSENTE] |
| linked_account_id | `uuid → companies(id)` | `cliente_id text → clientes(id)` | [INFERIDO] empresa vs cliente |
| linked_contract_id | `uuid` | — | [AUSENTE] |
| linked_product_id | `uuid` | — | [AUSENTE] |
| linked_conversation_id | `uuid` | — | [AUSENTE] |
| origin | `varchar(50)` | — | [AUSENTE] |
| updated_at | `timestamptz default now()` | `updated_at` | [EVIDENCIADO] |
| (Paperclip não tem created_at em projects!) | — | `created_at` | [INFERIDO] extra no TokenizAi |
| hermes_project_id | — | `hermes_project_id text` (TokenizAi) | [INFERIDO] extra no TokenizAi |
| strategic fields | — | `strategic_objective`, `problem_to_solve`, `expected_outcome`, `success_indicators`, `risks_and_dependencies`, `managing_agent_id`, `strategic_milestones`, `linked_documents`, `decision_history` | [INFERIDO] extra no TokenizAi |
| Índice | `projects_code_idx`, `projects_lead_idx` | `idx_projetos_codigo`, `idx_projetos_cliente`, `idx_projetos_hermes` | [EVIDENCIADO] `projects_lead_idx` não tem equivalente (lead_id não é FK no TokenizAi) |
| FKs | `lead_id → users(id)`, `linked_account_id → companies(id)` | `cliente_id → clientes(id)` | [INFERIDO] `lead_id` não é FK no TokenizAi |
| RLS | `projects_company_isolation` (linked_account_id ou lead_id) | RLS habilitado, política via cliente/gerente_conta | [EVIDENCIADO] |

**Conclusão:** `projetos` cobre `projects`. Falta em TokenizAi: `area`, `repo_slug`, `architecture_summary`, `requirements`, `linked_contract_id`, `linked_product_id`, `linked_conversation_id`, `origin`, `lead_id` como FK real. Extra no TokenizAi: campos estratégicos, `hermes_project_id`, `created_at`, `departamento_pai_id` não, `empresa_id` não (projetos não têm empresa_id).

---

### 4.10 project_tasks ↔ tasks + task_hierarchy

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `project_tasks` (uuid PK) | `tasks` (text PK, 001) + `task_hierarchy` (uuid PK, mig 005) | [INFERIDO] dividido |
| id | `uuid PK` | `tasks.id text PK` | [INFERIDO] |
| project_id | `uuid NOT NULL → projects(id) ON DELETE CASCADE` | `tasks.projeto_id text → projetos(id)` | [EVIDENCIADO] |
| title | `varchar(255) NOT NULL` | `tasks.titulo text NOT NULL` | [EVIDENCIADO] |
| description | `text` | `tasks.descricao text` | [EVIDENCIADO] |
| assignee_id | `uuid` | `tasks.assignee_agent_id text → agentes_empresariais(id)` | [INFERIDO] tipo diferente |
| assignee_name | `varchar(255) NOT NULL` | `tasks.assignee_agent_name text` | [EVIDENCIADO] |
| assignee_kind | `varchar(50) NOT NULL` ('humano','agente_operacional') | — | [AUSENTE] |
| delegated_by | `uuid → users(id)` | — | [AUSENTE] |
| status | `varchar(50) DEFAULT 'planejada'` | `tasks.status text NOT NULL DEFAULT 'todo'` | [EVIDENCIADO] valores diferentes |
| due_date | `timestamptz` | `tasks.deadline date` (adicionado mig 005) | [INFERIDO] |
| priority | `varchar(20) DEFAULT 'média'` | `tasks.prioridade text` | [EVIDENCIADO] |
| completion_criteria | `text NOT NULL` | — | [AUSENTE] |
| completion_evidence | `text` | — | [AUSENTE] |
| subtasks | `jsonb DEFAULT '[]' NOT NULL` | `task_hierarchy` (parent/child separado) | [INFERIDO] modelo diferente |
| source_conversation_id | `uuid` | — | [AUSENTE] |
| source_message_id | `uuid` | — | [AUSENTE] |
| comments_count | `integer DEFAULT 0` | — | [AUSENTE] |
| created_at / updated_at | `timestamptz default now()` | `created_at` / `updated_at` | [EVIDENCIADO] |
| Índices | `project_tasks_project_idx`, `project_tasks_status_idx` | `idx_tasks_projeto`, `idx_tasks_assignee`, `idx_tasks_parent`, `idx_task_hierarchy_parent/child/agent` | [EVIDENCIADO] |
| FKs | `project_id`, `assignee_id`, `delegated_by` | `projeto_id`, `assignee_agent_id`, `parent_id` | [EVIDENCIADO] |
| RLS | `project_tasks_company_isolation` (via projeto) | RLS `tasks` isolamento por agente | [EVIDENCIADO] |

**Conclusão:** `tasks` + `task_hierarchy` cobrem `project_tasks`. Falta em TokenizAi: `assignee_kind`, `delegated_by`, `completion_criteria`, `completion_evidence`, `source_conversation_id`, `source_message_id`, `comments_count`. `subtasks` no Paperclip é JSON embutido; no TokenizAi é tabela separada `task_hierarchy`.

---

### 4.11 governance_records ↔ aprovacoes

| Item | Paperclip (Drizzle) | TokenizAi equivalente | Status |
|------|---------------------|-----------------------|--------|
| Tabela | `governance_records` (uuid PK) | `aprovacoes` (text PK, 001) | [INFERIDO] escopo relacionado, não idêntico |
| id | `uuid PK` | `id text PK` | [INFERIDO] |
| code | `varchar(100) NOT NULL UNIQUE` | — (não há code) | [AUSENTE] |
| type | `varchar(20) NOT NULL` ('DEC','CNS','DELIB','AUDIT') | `tipo text` | [INFERIDO] |
| title | `varchar(255) NOT NULL` | `titulo text NOT NULL` | [EVIDENCIADO] |
| summary | `text NOT NULL` | `descricao text` | [EVIDENCIADO] |
| status | `varchar(50) DEFAULT 'pendente'` | `status text DEFAULT 'pendente' check ('pendente','aprovada','rejeitada','em_revisao')` | [EVIDENCIADO] |
| author_name | `varchar(255) NOT NULL` | `requested_by_name text` | [EVIDENCIADO] |
| authority_role | `varchar(255) NOT NULL` | `requested_by_agent_id text → agentes_empresariais(id)` / `approver_user_id uuid → perfis_empresariais(id)` | [INFERIDO] dividido |
| linked_project_id | `uuid → projects(id)` | — (não há FK para projeto; `issue_id uuid` sem FK) | [AUSENTE] |
| linked_conversation_id | `uuid` | — | [AUSENTE] |
| created_at | `timestamptz default now()` | `created_at` | [EVIDENCIADO] |
| audit_hash | `varchar(512) NOT NULL` | — | [AUSENTE] |
| (Paperclip não tem updated_at) | — | `decided_at`, `decision_note`, `payload jsonb` | [INFERIDO] extra no TokenizAi |
| Índice | `governance_code_idx ON governance_records(code)` | — | [AUSENTE] |
| FKs | `linked_project_id → projects(id)` | `requested_by_agent_id`, `approver_user_id` | [EVIDENCIADO] |
| RLS | `governance_company_isolation` (via projeto) | RLS `aprovacoes` isolamento por solicitante / auditor / diretoria | [EVIDENCIADO] |

**Conclusão:** `aprovacoes` é o equivalente funcional mais próximo de `governance_records`. Falta em TokenizAi: `code` (único), `audit_hash`, `linked_project_id` FK real, `linked_conversation_id`. Extra no TokenizAi: `decided_at`, `decision_note`, `payload`, `issue_id`.

---

## 5. Matriz resumo de equivalência

| Tabela Paperclip | Equivalente TokenizAi | Status | Ação |
|------------------|----------------------|--------|------|
| companies | empresas (mig 002) | Parcial | Adicionar colunas faltantes + RLS |
| users | perfis_empresariais (001) | Parcial | Adicionar position_id, manager_id, capacity_percent, authority_level, competencies, assigned_project_ids, origin |
| roles | — (campo role em perfis_empresariais) | Ausente | Criar tabela `roles` |
| memberships | empresa_usuario (mig 011) | Parcial | Alinhar `role_id`→`roles` e adicionar `status` |
| agents | agentes_empresariais + agentes_runtime | Parcial | Adicionar colunas faltantes, alinhar tipos PK/FK |
| skills | skills_catalog (mig 004) | Parcial | Adicionar `code`, `division`, `homologation_status`, `paperclip_compatible` ou manter como catálogo separado |
| positions | — | Ausente | Criar tabela `positions` |
| departments | departamentos (001) | Parcial | Adicionar head_position_id, budget_allocated_brl, linked_channel_id |
| projects | projetos (001) | Parcial | Adicionar lead_id como FK, area, repo_slug, architecture_summary, requirements, linked_*, origin |
| project_tasks | tasks + task_hierarchy | Parcial | Adicionar colunas faltantes |
| governance_records | aprovacoes (001) | Parcial | Adicionar code, audit_hash, linked_project_id FK |

Tabelas Paperclip **sem equivalente** no TokenizAi: `roles`, `positions`.  
Colunas Paperclip **sem equivalente**: várias listadas acima (position_id, manager_id, authority_level, competencies, assigned_project_ids, code, status, head_position_id, budget_allocated_brl, linked_channel_id, area, repo_slug, architecture_summary, requirements, linked_contract_id, linked_product_id, linked_conversation_id, origin, assignee_kind, delegated_by, completion_criteria, completion_evidence, source_conversation_id, source_message_id, comments_count, code, audit_hash, etc.)

---

## 6. Plano de migrações não destrutivas

Princípios aplicados (checklist Database Optimizer):
- **Não destrutivo:** apenas `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`. Nenhum `DROP`, `DROP COLUMN`, `RENAME`, ou `ALTER ... TYPE` que gere rewrite de tabela.
- **Reversível:** cada migration up tem down descritivo (comentado; executar manualmente se necessário).
- **Sem locks de produção:** índices criados com `IF NOT EXISTS` (não usa `CONCURRENTLY` dentro de arquivo de migration do Supabase porque `CREATE INDEX CONCURRENTLY` não pode rodar dentro de transação; as migrations Supabase são executadas sequencialmente — recomenda-se rodar índices grandes fora de transação em produção).
- **FKs indexadas:** toda FK nova recebe índice explícito.
- **Idempotente:** seguro para reexecução.

### 6.1 Migration 012 — Tabelas base Paperclip faltantes (roles, positions)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 012: Tabelas base Paperclip (roles, positions)
-- ============================================================================
-- Incorpora tabelas `roles` e `positions` do schema Drizzle do Paperclip.
-- Idempotente. Não destrutivo.
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------
-- roles (papéis organizacionais RBAC — Paperclip)
-- ------------------------------------------------------------
create table if not exists roles (
  id uuid primary key default uuid_generate_v4(),
  code varchar(50) not null unique,
  label varchar(255) not null,
  authority_level varchar(50) not null,
  description text,
  allowed_modules jsonb default '[]' not null,
  can_approve_governance boolean not null default false,
  can_manage_finance boolean not null default false,
  can_edit_projects boolean not null default false,
  can_manage_org boolean not null default false,
  can_homologate_agents boolean not null default false,
  can_manage_runtime boolean not null default false,
  can_orchestrate_inter_agent boolean not null default false,
  can_manage_admin boolean not null default false,
  origin varchar(50) not null default 'real_local',
  created_at timestamptz not null default now()
);

create index if not exists roles_code_idx on roles(code);

-- ------------------------------------------------------------
-- positions (posições organizacionais — Paperclip)
-- ------------------------------------------------------------
create table if not exists positions (
  id uuid primary key default uuid_generate_v4(),
  title varchar(255) not null,
  department_id uuid not null,
  reports_to_position_id uuid,
  authority_level varchar(50) not null,
  holder_type varchar(50) not null,
  holder_id uuid,
  budget_limit_brl numeric(12, 2) not null default 0,
  responsibilities jsonb default '[]' not null,
  project_ids jsonb default '[]' not null,
  operational_state varchar(50) not null default 'ativo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists positions_dept_idx on positions(department_id);
create index if not exists positions_holder_idx on positions(holder_id);
create index if not exists positions_reports_to_idx on positions(reports_to_position_id);

-- FKs (departamentos.id é text; cast necessário ou manter departamento_id como text).
-- Nota: departamentos.id é TEXT no TokenizAi (001). Para integridade referencial
-- direta, positions.department_id deverá ser text. Mantemos uuid aqui para
-- fidelidade ao schema Paperclip e recomendamos avaliar unificação de tipos
-- em fase posterior. FK comentada propositalmente para não quebrar existentes.
-- alter table positions
--   add constraint fk_positions_department
--   foreign key (department_id) references departamentos(id);

-- RLS
alter table roles enable row level security;
alter table positions enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'roles' and policyname = 'roles_view') then
    create policy roles_view on roles for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'positions' and policyname = 'positions_company_isolation') then
    create policy positions_company_isolation on positions
      for all to authenticated
      using (true);  -- política de acesso restrito a ser refinada pelo backend
  end if;
end $$;

comment on table roles is 'Papéis organizacionais (RBAC base) — incorporado do Paperclip.';
comment on table positions is 'Posições organizacionais (Paperclip / NettosCorp Org) — incorporado do Paperclip.';

-- DOWN (manual, executar apenas se necessário):
-- drop policy if exists positions_company_isolation on positions;
-- drop policy if exists roles_view on roles;
-- alter table positions disable row level security;
-- alter table roles disable row level security;
-- drop table if exists positions;
-- drop table if exists roles;
```

### 6.2 Migration 013 — Estender perfis_empresariais com colunas Paperclip (users)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 013: Estender perfis_empresariais (users Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `users` ausentes em perfis_empresariais.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table perfis_empresariais
  add column if not exists position_id uuid,
  add column if not exists manager_id uuid,
  add column if not exists capacity_percent integer not null default 100 check (capacity_percent >= 0 and capacity_percent <= 100),
  add column if not exists authority_level varchar(50) not null default 'operacional',
  add column if not exists competencies jsonb default '[]' not null,
  add column if not exists assigned_project_ids jsonb default '[]' not null,
  add column if not exists origin varchar(50) not null default 'real_local';

create index if not exists idx_perfis_position on perfis_empresariais(position_id);
create index if not exists idx_perfis_manager on perfis_empresariais(manager_id);

-- DOWN (manual):
-- alter table perfis_empresariais drop column if exists origin;
-- alter table perfis_empresariais drop column if exists assigned_project_ids;
-- alter table perfis_empresariais drop column if exists competencies;
-- alter table perfis_empresariais drop column if exists authority_level;
-- alter table perfis_empresariais drop column if exists capacity_percent;
-- alter table perfis_empresariais drop column if exists manager_id;
-- alter table perfis_empresariais drop column if exists position_id;
```

### 6.3 Migration 014 — Estender empresa_usuario com role_id e status (memberships)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 014: Estender empresa_usuario (memberships Paperclip)
-- ============================================================================
-- Adiciona role_id (FK para roles) e status ao empresa_usuario, alinhando com
-- o schema Paperclip `memberships`. Mantém a coluna role existente.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table empresa_usuario
  add column if not exists role_id uuid,
  add column if not exists status varchar(50) not null default 'active' check (status in ('invited','active','suspended'));

create index if not exists idx_empresa_usuario_role_id on empresa_usuario(role_id);

-- FK para roles (criada na migration 012)
-- alter table empresa_usuario
--   add constraint fk_empresa_usuario_role
--   foreign key (role_id) references roles(id);

-- DOWN (manual):
-- alter table empresa_usuario drop constraint if exists fk_empresa_usuario_role;
-- alter table empresa_usuario drop column if exists status;
-- alter table empresa_usuario drop column if exists role_id;
```

### 6.4 Migration 015 — Estender agentes_empresariais com colunas Paperclip (agents)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 015: Estender agentes_empresariais (agents Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `agents` ausentes em agentes_empresariais.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table agentes_empresariais
  add column if not exists blueprint_id uuid,
  add column if not exists blueprint_code varchar(100),
  add column if not exists position_id uuid,
  add column if not exists project_id text,
  add column if not exists project_name varchar(255),
  add column if not exists runtime_engine varchar(100),
  add column if not exists provider varchar(100),
  add column if not exists model varchar(255),
  add column if not exists adapter varchar(100),
  add column if not exists credential_ref varchar(255),
  add column if not exists env_ref_keys jsonb default '[]' not null,
  add column if not exists max_executions_per_day integer,
  add column if not exists monthly_brl numeric(12, 2) not null default 0,
  add column if not exists spent_brl numeric(12, 2) not null default 0,
  add column if not exists heartbeat_interval_sec integer,
  add column if not exists assigned_tasks_count integer not null default 0,
  add column if not exists guardrail_policy text,
  add column if not exists origin varchar(50) not null default 'real_local';

create index if not exists idx_agentes_blueprint on agentes_empresariais(blueprint_id);
create index if not exists idx_agentes_project on agentes_empresariais(project_id);

-- DOWN (manual):
-- alter table agentes_empresariais drop column if exists origin;
-- alter table agentes_empresariais drop column if exists guardrail_policy;
-- alter table agentes_empresariais drop column if exists assigned_tasks_count;
-- alter table agentes_empresariais drop column if exists heartbeat_interval_sec;
-- alter table agentes_empresariais drop column if exists spent_brl;
-- alter table agentes_empresariais drop column if exists monthly_brl;
-- alter table agentes_empresariais drop column if exists max_executions_per_day;
-- alter table agentes_empresariais drop column if exists env_ref_keys;
-- alter table agentes_empresariais drop column if exists credential_ref;
-- alter table agentes_empresariais drop column if exists adapter;
-- alter table agentes_empresariais drop column if exists model;
-- alter table agentes_empresariais drop column if exists provider;
-- alter table agentes_empresariais drop column if exists runtime_engine;
-- alter table agentes_empresariais drop column if exists project_name;
-- alter table agentes_empresariais drop column if exists project_id;
-- alter table agentes_empresariais drop column if exists position_id;
-- alter table agentes_empresariais drop column if exists blueprint_code;
-- alter table agentes_empresariais drop column if exists blueprint_id;
```

### 6.5 Migration 016 — Estender departamentos com colunas Paperclip (departments)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 016: Estender departamentos (departments Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `departments` ausentes em departamentos.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table departamentos
  add column if not exists head_position_id uuid,
  add column if not exists budget_allocated_brl numeric(12, 2) not null default 0,
  add column if not exists linked_channel_id uuid;

create index if not exists idx_departamentos_head_position on departamentos(head_position_id);

-- DOWN (manual):
-- alter table departamentos drop column if exists linked_channel_id;
-- alter table departamentos drop column if exists budget_allocated_brl;
-- alter table departamentos drop column if exists head_position_id;
```

### 6.6 Migration 017 — Estender projetos com colunas Paperclip (projects)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 017: Estender projetos (projects Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `projects` ausentes em projetos.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table projetos
  add column if not exists area varchar(255),
  add column if not exists lead_id uuid,
  add column if not exists repo_slug varchar(255),
  add column if not exists architecture_summary text,
  add column if not exists requirements jsonb default '[]' not null,
  add column if not exists linked_contract_id uuid,
  add column if not exists linked_product_id uuid,
  add column if not exists linked_conversation_id uuid,
  add column if not exists origin varchar(50) not null default 'real_local';

create index if not exists idx_projetos_lead on projetos(lead_id);

-- DOWN (manual):
-- alter table projetos drop column if exists origin;
-- alter table projetos drop column if exists linked_conversation_id;
-- alter table projetos drop column if exists linked_product_id;
-- alter table projetos drop column if exists linked_contract_id;
-- alter table projetos drop column if exists requirements;
-- alter table projetos drop column if exists architecture_summary;
-- alter table projetos drop column if exists repo_slug;
-- alter table projetos drop column if exists lead_id;
-- alter table projetos drop column if exists area;
```

### 6.7 Migration 018 — Estender tasks com colunas Paperclip (project_tasks)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 018: Estender tasks (project_tasks Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `project_tasks` ausentes em tasks.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table tasks
  add column if not exists assignee_kind varchar(50),
  add column if not exists delegated_by uuid,
  add column if not exists completion_criteria text,
  add column if not exists completion_evidence text,
  add column if not exists source_conversation_id uuid,
  add column if not exists source_message_id uuid,
  add column if not exists comments_count integer not null default 0;

create index if not exists idx_tasks_delegated_by on tasks(delegated_by);
create index if not exists idx_tasks_source_conversation on tasks(source_conversation_id);

-- DOWN (manual):
-- alter table tasks drop column if exists comments_count;
-- alter table tasks drop column if exists source_message_id;
-- alter table tasks drop column if exists source_conversation_id;
-- alter table tasks drop column if exists completion_evidence;
-- alter table tasks drop column if exists completion_criteria;
-- alter table tasks drop column if exists delegated_by;
-- alter table tasks drop column if exists assignee_kind;
```

### 6.8 Migration 019 — Estender aprovacoes com colunas Paperclip (governance_records)

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 019: Estender aprovacoes (governance_records Paperclip)
-- ============================================================================
-- Adiciona colunas do schema Paperclip `governance_records` ausentes em aprovacoes.
-- Idempotente. Não destrutivo.
-- ============================================================================

alter table aprovacoes
  add column if not exists code varchar(100) unique,
  add column if not exists audit_hash varchar(512) not null default '',
  add column if not exists linked_project_id text,
  add column if not exists linked_conversation_id uuid;

create index if not exists idx_aprovacoes_code on aprovacoes(code);
create index if not exists idx_aprovacoes_linked_project on aprovacoes(linked_project_id);

-- DOWN (manual):
-- alter table aprovacoes drop column if exists linked_conversation_id;
-- alter table aprovacoes drop column if exists linked_project_id;
-- alter table aprovacoes drop column if exists audit_hash;
-- alter table aprovacoes drop column if exists code;
```

### 6.9 Migration 020 — views auxiliares e sincronização de metadados

```sql
-- ============================================================================
-- TokenizAi V2 — Migration 020: Views auxiliares e comentários
-- ============================================================================
-- Views para leitura unificada e comentários de documentação.
-- Idempotente. Não destrutivo.
-- ============================================================================

create or replace view vw_empresas_completo as
  select e.id, e.nome, e.codigo, e.cnpj, e.email, e.telefone, e.plano, e.status,
         e.created_at, e.updated_at
  from empresas e;

create or replace view vw_usuarios_completo as
  select p.id, p.email, p.nome, p.role, p.departamento_id, p.position_id, p.manager_id,
         p.capacity_percent, p.authority_level, p.competencies, p.assigned_project_ids,
         p.origin, p.created_at, p.updated_at
  from perfis_empresariais p;

comment on table roles is 'Papéis organizacionais (RBAC base) — incorporado do Paperclip.';
comment on table positions is 'Posições organizacionais (Paperclip / NettosCorp Org) — incorporado do Paperclip.';
```

---

## 7. Regras aplicadas (especialista Database Optimizer)

1. **Sempre verificar planos de execução:** antes de executar em produção, rodar `EXPLAIN ANALYZE` nas consultas críticas que envolvam as novas tabelas (especialmente joins `positions ↔ departments ↔ perfis_empresariais` e `aprovacoes ↔ projetos`).
2. **Indexar FKs:** toda chave estrangeira nova recebeu índice explícito (`idx_*`).
3. **Evitar `SELECT *`:** consultas sobre as novas tabelas devem listar colunas explicitamente.
4. **Pool de conexões:** usar o transaction pooler do Supabase (porta 6543) quando o mesmo host/credenciais e porta 6543 se aplicarem; nunca abrir conexão por requisição.
5. **Migrations reversíveis:** cada migration up tem bloco DOWN comentado (execução manual).
6. **Não travar tabelas em produção:** não usar `CREATE INDEX CONCURRENTLY` dentro de transação de migration Supabase; índices grandes em tabelas existentes devem ser criados fora de janela de pico.
7. **Prevenir N+1:** consultas que listam agentes com posição/departamento devem usar `JOIN` ou agregação `json_agg` (conforme padrão do especialista), não loops de consulta por linha.
8. **Monitorar queries lentas:** ativar `pg_stat_statements` e revisar logs do Supabase após aplicar as migrations.

---

## 8. Checklist de verificação antes de aplicar

- [ ] Executar migration 012 em ambiente de homologação e verificar criação de `roles` e `positions`.
- [ ] Executar migrations 013–019 e confirmar que `ADD COLUMN IF NOT EXISTS` não falha em banco já parcialmente migrado.
- [ ] Verificar que tipos de PK (uuid vs text) entre `departamentos`/`projetos`/`tasks` (text) e as novas tabelas (uuid) não quebram joins; avaliar cast ou unificação de tipos.
- [ ] Rodar `EXPLAIN ANALYZE` nas principais queries de leitura que envolvam as novas tabelas.
- [ ] Validar RLS nas tabelas novas (`roles`, `positions`) com usuário autenticado e não autenticado.
- [ ] Verificar que não há `SELECT *` no backend para as tabelas estendidas.
- [ ] Confirmar backups do Supabase antes de aplicar em produção.
- [ ] Documentar execução no changelog do índice institucional (`00-INDICE-E-GOVERNANCA.md`).

---

## 9. Pendências e decisões abertas

| # | Item | Recomendação |
|---|------|--------------|
| 1 | Tipos de PK divergentes (text em TokenizAi vs uuid em Paperclip) | Avaliar unificação para uuid nas novas tabelas e casts nos joins; não alterar colunas PK existentes (não destrutivo). |
| 2 | `positions.department_id` aponta para `departamentos.id` (text) — tipos incompatíveis | Manter `uuid` em `positions` sem FK rígida, ou mudar `departamentos.id` para uuid (quebra não destrutiva? não, é change de tipo — evitar). |
| 3 | Paperclip `positions`/`departments` policies referenciam `company_id` que não existe nas tabelas Drizzle | Não replicar essa inconsistência; usar políticas por `departamento_id` / `empresa_id` do TokenizAi. |
| 4 | `skills` (Paperclip) vs `skills_catalog` (TokenizAi) — escopo diferente | Manter `skills_catalog` como está; não criar tabela `skills` separada a menos que haja demanda. |
| 5 | RLS em `empresas` não existe no TokenizAi | Adicionar RLS e políticas em `empresas` na migration 012 ou separada. |

---

## 10. Arquivos de saída

O SQL das migrations 012–020 deve ser salvo em:
- `supabase/migrations/012_..._sql` através de `020_..._sql`

Este documento fica em:
- `documentação institucional/18-PLANO-DATABASE-PAPERCLIP-TOKENIZAI.md`

---

**Resumo:** Todas as 11 tabelas Paperclip têm equivalente parcial ou total no TokenizAi. Apenas `roles` e `positions` estão completamente ausentes. O plano propõe 9 migrations (012–020) não destrutivas, idempotentes e com blocos DOWN, incorporando colunas faltantes, índices de FK, RLS e views auxiliares, seguindo as regras do especialista Database Optimizer (sem locks, FKs indexadas, reversível, EXPLAIN ANALYGE pré-produção).