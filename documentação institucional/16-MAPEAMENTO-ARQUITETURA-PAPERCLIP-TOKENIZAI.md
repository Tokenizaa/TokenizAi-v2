# MAPEAMENTO DE ARQUITETURA E ROTEABILIDADE — Paperclip vs TokenizAi V2

**Repositório:** TokenizAi-v2  
**Caminho do documento:** documentação institucional/16-MAPEAMENTO-ARQUITETURA-PAPERCLIP-TOKENIZAI.md  
**Objetivo:** Mapear cada mecanismo do modelo de domínio Paperclip (packages/db/src/schema.ts, backend/src/) para o código correspondente do TokenizAi V2 (server.ts, src/, supabase/migrations), identificando gap e adaptação necessária.  
**Fonte de verdade:** inspeção estática direta de código. Nenhuma hipótese sobre runtime sem evidência.

---

## 1. Contexto e escopo

| Item | Paperclip (referência) | TokenizAi V2 (corrente) |
|------|------------------------|-------------------------|
| Repositório | /home/lg/workspace/NettosCorp/TokenizAi (packages/db/src/schema.ts, backend/src/) | /home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2 |
| Schema domínio | packages/db/src/schema.ts (Drizzle/Postgres; empresas, users, roles, memberships, agents, skills, positions, departments, projects, project_tasks, governance_records) | supabase/migrations/001_initial_schema.sql + MIGRACOES_002_011_CONSOLIDADO.sql (21 tabelas + 10 migrações organizacionais) |
| Backend | backend/src/{agents,auth,index,supabase}.ts (Express + Supabase HTTP) | server.ts (Express monolitico) + server/integrations/hermes/router.ts + server/supabase/{repository,ts}.ts |
| Persistência | Embedded/externo Postgres via Drizzle; company_id em todas tabelas (multi-tenant) | Supabase (fonte de verdade durável) + enterpriseState em memória + data/enterprise-state.json (fallback) |
| Runtime agentes | ACP 1.9.0 + 12 adapters + Paperclip Runtime (porta 3100) | Hermes CLI (porta 3000 via Express); execução CLI via exec() |
| Auth | Better Auth (org, admin, api-key) + RBAC | Supabase JWT + HMAC workspace tokens + founder e-mail fixo |
| RLS | Policies definidas, ativáveis via ENABLE_RLS_ENFORCEMENT | 21 políticas `to authenticated using (true)` — sem isolamento por tenant real |

Convenção de status usada neste documento:
- **MAPEADO** — mecanismo Paperclip tem correspondente direto no TokenizAi V2 com código evidenciado.
- **PARCIAL** — correspondente existe, mas incompleto (campos achatados, estado só em memória, parser stub, frontend sem backend, etc.).
- **AUSENTE** — não existe implementação no TokenizAi V2; apenas referência em documentação.
- **BLOQUEADO POR HERMES** — depende de capacidade que o runtime Hermes (CLI) não expõe via HTTP.

---

## 2. Mapeamento funcional com rastreabilidade

### 2.1 Empresas (organizações / tenants)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `companies` (id uuid PK, name, slug, tier, status, primaryContact, contactEmail, mrr, healthScore, ownerId, origin, createdAt/updatedAt) | `empresas` (migração 002: id uuid PK, nome, codigo, cnpj, email, telefone, plano, status, created_at/updated_at) | Sem `tier`, `healthScore`, `primaryContact`, `contactEmail`, `ownerId`, `origin`. Sem vínculo empresa ↔ usuário real (apenas `empresa_usuario` na 011). | Enriquecer `empresas` com campos faltantes; popular `empresa_usuario` e vincular `perfis_empresariais.empresa_id` e `departamentos.empresa_id` já criados na 002. |
| `memberships` (userId, companyId, roleId, status) | `empresa_usuario` (migração 011: empresa_id, usuario_id, role, permissions) | Só existe na migração 011 (não usada pelo app `server.ts` — `supabaseRepo` não tem métodos para empresa/usuário). | Implementar métodos `SupabaseRepository` para `empresas` e `empresa_usuario`; expor rotas `/api/empresas/*`; popular seed. |
| Multi-tenant por `company_id` em todas tabelas | Nenhum isolamento por tenant nas 21 tabelas; RLS `using (true)`; `enterpriseState` global sem `org_id`/`tenant_id` | Qualquer authenticated lê todas as rows; sem filtro organização. | Adicionar `empresa_id` (ou `tenant_id`) às tabelas de domínio; reescrever políticas RLS com isolamento; filtrar `enterpriseState` por empresa do actor. |
| `roles` (code, label, authorityLevel, allowedModules, canApprove*, canManage*) | `perfis_empresariais.role` CHECK com 5 valores fixos (`Diretoria Executiva`, `Gestor Operacional`, `Comercial & CRM`, `Financeiro`, `Auditor`) | Sem hierarquia de cargos, sem `allowedModules`, sem permissões granulares por recurso. | Criar entidade `roles` própria ou reutilizar `empresa_usuario.role` + matriz de permissões; migrar `VALID_ROLES` de server.ts para tabela. |

**Status: PARCIAL** — `empresas` e `empresa_usuario` existem nas migrações 002/011 mas não são consumidos pelo backend (`server.ts` não chama `supabaseRepo` para empresas; não há rotas `/api/empresas`).

---

### 2.2 Usuários / perfis empresariais

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `users` (id, name, email, roleTitle, department, departmentId, positionId, managerId, capacityPercent, accessRole, authorityLevel, competencies, assignedProjectIds, origin) | `perfis_empresariais` (id, email, nome, role CHECK 5 valores, departamento_id, status, avatar_url, ultimo_acesso) | Sem `roleTitle`, `positionId`, `managerId`, `capacityPercent`, `accessRole`, `authorityLevel`, `competencies`, `assignedProjectIds`. `department_id` existe na 001 mas o `departamento_id` foi adicionado depois; vínculo usuário↔empresa só via `empresa_usuario` (011). | Mapear campos faltantes para `perfis_empresariais` ou nova tabela `usuarios_detalhe`; garantir população de `empresa_id` via `empresa_usuario`. |
| Auth via Better Auth + JWT | Supabase Auth (signup/login) + JWT interno; `authenticate` middleware em server.ts; `requirePermission` | `server.ts:288` founder e-mail fixo `nettoscorp@gmail.com`; `TOKENIZAI_SESSION_SECRET` pode crashar init; admin tokens nunca enviados (corrigido parcialmente na ETAPA 8). | Manter Supabase JWT; remover founder hardcode; garantir envio de admin bearer token nas requisições Hermes. |

**Status: PARCIAL** — `perfis_empresariais` mapeia `users` parcialmente; auth funcional mas com gaps de segurança (RLS, founder fixo, ausência de CORS/helmet/rate-limit).

---

### 2.3 Departamentos (estrutura organizacional)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `departments` (id, code, name, description, headPositionId, budgetAllocatedBRL, linkedChannelId) | `departamentos` (id text PK, nome, codigo, descricao, departamento_pai_id self-FK) + `empresa_id` (migração 002) | Sem `budgetAllocatedBRL`, `linkedChannelId`, `headPositionId` (não há tabela `positions`); self-FK existe mas sem líder formal vinculado a agente/perfil. | Adicionar `budget_allocated_brl`, `linked_channel_id`; criar tabela `positions` (cargos) ou vincular `head_position_id` a `agentes_empresariais`/`perfis_empresariais`. |
| Hierarquia de reporte (posições reports_to_position_id) | `departamento_pai_id` self-FK apenas | Sem cadeia de reporte líder→subordinado; sem `positions` table. | Criar `positions` com `reports_to_position_id` e `holder_id` (users.id ou agentes.id). |

**Status: PARCIAL** — `departamentos` existe com self-FK e `empresa_id` (002), mas modelo organizacional incompleto (sem cargos/posições, sem líder formal, sem orçamento por departamento).

---

### 2.4 Agentes operacionais

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `agents` (id, blueprintId, blueprintCode, instanceName, division, positionId, departmentId, projectId, projectName, runtimeEngine, provider, model, adapter, tools, permissions, credentialRef, envRefKeys, maxExecutionsPerDay, monthlyBudgetBRL, spentBudgetBRL, heartbeatIntervalSec, executionState, assignedTasksCount, guardrailPolicy, lastHeartbeat, origin) | `agentes_empresariais` (001: id, nome, slug, divisao, papel, departamento_id, hermes_agent_id, hermes_profile_id, status, capabilities text[], created_at/updated_at) + `agentes_runtime` (003: id, nome, slug, divisao, papel, departamento_id, status, capabilities, hermes_agent_id, hermes_profile_id, last_heartbeat_at, life_cycle_state) | Sem `blueprintId/code`, `projectId/projectName`, `runtimeEngine`, `provider`, `model`, `adapter`, `tools`, `permissions`, `credentialRef`, `envRefKeys`, `maxExecutionsPerDay`, `monthlyBudgetBRL`, `spentBudgetBRL`, `heartbeatIntervalSec`, `assignedTasksCount`, `guardrailPolicy`. `agentes_runtime` (003) existe mas não é consumido por `server.ts` (`supabaseRepo` não tem métodos para agentes_runtime). | Unificar `agentes_empresariais` + `agentes_runtime`; adicionar campos faltantes (model, provider, tools, permissions, budget); implementar métodos `SupabaseRepository` para agentes_runtime; expor rotas `/api/empresariais/agentes` (já existem no router.ts:1020-1065). |
| Lifecycle (hire, onboard, configure, pause, resume, terminate) + `agent_lifecycle_events` | `POST /api/hermes/agents/hire` (router.ts:348-372); `patch` (407), `delete` (441), `wakeup` (469), `heartbeat` (481), `pause` (493), `resume` (505), `runtime-state` (517) | `hire` chama `profile create <slug> --no-skills` via CLI e ignora falha; pause/resume/terminate dependem de endpoints HTTP que o Hermes CLI não expõe (bloqueado por Hermes); `activeTokens` Map em memória (perde em restart). | Implementar persistência de lifecycle (tabela `agent_lifecycle_events` já existe na 003); trocar `activeTokens` por Supabase; reconhecer que pause/resume/terminate precisam de orquestração própria TokenizAi fora do Hermes. |
| `backend/src/agents.ts` (hireAgentRoute via `@nettoscorp/agent-hire`, Paperclip Runtime ou TokenizAi Native Orchestrator) | Não integrado a `server.ts` — backend separado (backend/src/index.ts) em memória (`hiredAgents Map`) | Backend Paperclip/NettosCorp não conectado ao server.ts do TokenizAi V2; armazenamento em memória perdido em restart. | Unificar backends ou manter separado com persistência Supabase para agentes contratados. |

**Status: PARCIAL** — cadastro básico de agente existe; lifecycle parcial (hire via CLI, pause/resume/heartbeat como endpoints mas sem runtime real); `agentes_runtime` não consumido.

---

### 2.5 Skills (catálogo de habilidades)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `skills` (id, code, name, division, description, competencies, knowledgeAreas, homologationStatus, paperclipCompatible, sourceCatalog, origin) | `skills_catalog` (migração 004: id, name, description, version, manifest jsonb, source agency-agents/paperclip/custom, source_ref, install_count, last_reconciled_at) | Sem `code`, `division`, `homologationStatus`, `paperclipCompatible`, `knowledge_areas`; `source` restrito a 3 valores (não Paperclip diretamente como compatível). | Enriquecer `skills_catalog` com `code`, `division`, `competencies`; conectar ao runtime; popular com dados reais da Agency (283) em vez de catálogo estático de 12. |
| `@paperclipai/plugin-sdk`; skills instaláveis com versionamento + reconcile engine (5 states) | `GET /api/hermes/skills` (router.ts:923-939) retorna `id/name/description/status` apenas; frontend consome `key/slug/version/folderPath/source` que o backend não retorna; dois DTOs (minimal API:577-584 vs rich TYPES:479-497) | Parser achatado (`parseProfileList`); UI consome fields ausentes; nenhum skill catalog service funcional; sem versionamento nem reconcile engine. | Corrigir parser para retornar fields completos; conectar skills a `skills_catalog`; implementar versionamento e reconcile ou remover fields mortos do frontend. |

**Status: PARCIAL** — `skills_catalog` existe na migração 004 mas não consumido; endpoint `/api/hermes/skills` retorna DTO achatado; gap de contrato frontend↔backend.

---

### 2.6 Posições organizacionais (cargos)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `positions` (id, title, departmentId, reportsToPositionId, authorityLevel, holderType humano|agente_operacional|vago, holderId, budgetLimitBRL, responsibilities, projectIds, operationalState) | Não existe no TokenizAi V2 | Nenhuma tabela de cargos/posições; sem `reports_to_position_id`, sem `holder_type/holder_id`, sem `budget_limit_brl`, sem `responsibilities`. | Criar tabela `positions` com self-FK `reports_to_position_id`; vincular `holders` a `perfis_empresariais` e `agentes_empresariais`; adicionar orçamento por posição. |

**Status: AUSENTE** — não há equivalente no TokenizAi V2.

---

### 2.7 Projetos

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `projects` (id, code, name, objective, description, area, leadId, leadName, budgetBRL, spentBRL, humanTeamIds, selectedAgentIds, operationalInstanceIds, status, priority, deadline, progress, repoSlug, architectureSummary, requirements, linkedAccountId→companies, linkedContractId, linkedProductId, linkedConversationId, origin) | `projetos` (001: id, codigo, nome, cliente_id, cliente_nome, stage, owner_name, start_date, end_date, progress 0..100, budget_brl, spent_brl, hermes_project_id, strategic_objective, problem_to_solve, expected_outcome, priority, managing_agent_id, team_agent_ids, ...) | Sem `objective`, `description`, `area`, `leadId/leadName` (só `owner_name`), `humanTeamIds`, `selectedAgentIds`, `operationalInstanceIds`, `deadline`, `repoSlug`, `architectureSummary`, `requirements`, `linkedContractId`, `linkedProductId`, `linkedConversationId`; `leadId` não existe (só owner_name texto). | Adicionar `lead_id` FK→perfis_empresariais/agentes, `description`, `area`, `deadline`, `repo_slug`, `requirements jsonb`; vincular `hermes_project_id` ativamente ao runtime Hermes. |
| `parent_goal_id` self-FK (metas) | `metas` (001: id, titulo, descricao, status, nivel, progress_percent, owner_agent_id→agentes_empresariais, parent_goal_id self-FK) | `metas` existe mas não vinculada a projetos (`projetos` não tem `meta_id`); `owner_agent_id` referencia `agentes_empresariais` (id text) mas tipos divergem (uuid vs text). | Vincular `metas` a `projetos`; unificar tipos de id (text vs uuid). |

**Status: PARCIAL** — `projetos` e `metas` existem com progresso e `hermes_project_id`, mas modelo achatado, sem lead formal, sem vínculo ativo com Hermes, sem vinculação projeto↔meta.

---

### 2.8 Tarefas (project tasks)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `project_tasks` (id, projectId, title, description, assigneeId, assigneeName, assigneeKind humano|agente_operacional, delegatedBy, status 8 estados, dueDate, priority, completionCriteria, completionEvidence, subtasks jsonb, sourceConversationId, sourceMessageId, commentsCount) | `tasks` (001: id, titulo, descricao, status default 'todo', prioridade, assignee_agent_id→agentes_empresariais, assignee_agent_name, projeto_id→projetos, projeto_nome, parent_id self-FK, created_at/updated_at) + `GET/POST/PATCH /api/hermes/tasks` (router.ts:632-717) | Sem `assigneeKind`, `delegatedBy`, `completionCriteria`, `completionEvidence`, `subtasks` jsonb (apenas `parent_id` self-FK), `sourceConversationId`, `sourceMessageId`, `commentsCount`; parser `HermesTaskDto` retorna apenas `id/title/status`; drawer nunca populado; `taskInitialId` perdido ao trocar de rota. | Enriquecer `tasks` com campos faltantes; implementar subtarefas reais (não apenas `parent_id`); corrigir parser `HermesTaskDto`; persistir estado de navegação. |
| Hierarquia via `parentId`; dispatch_task → queue → runtime; recovery engine; heartbeats | `tasks` com `parent_id`; `runs` para execuções; `execution-orchestrator.ts` + `exeuction-queue.ts` no server/services | Cancelamento é `no-op` explícito; sem heartbeats HTTP; sem recovery via API. | Implementar cancelamento real; adicionar endpoints heartbeat/recovery ou delegar ao orquestrador próprio. |

**Status: PARCIAL** — `tasks` existe com self-FK e rotas Hermes, mas campos achatados, parser pobre, cancelamento sem efeito, estado de UI perdido.

---

### 2.9 Execuções (runs)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `executions` (id, agente_id→agentes_runtime, task_id→tasks, status queued/running/completed/failed, trigger_source, hermes_execution_id, started_at, finished_at, duration_ms, result_summary, error_message, logs jsonb, cost_cents, currency, heartbeat_at) | `runs` (001: id, agent_id, agent_name, task_id, task_identifier, status queued/running/completed/failed, trigger_source, started_at, finished_at, duration_ms, result_summary, error_message, logs jsonb, cost_cents, currency) + `GET/POST /api/hermes/runs` (router.ts:241-261) | `runs` não tem `heartbeat_at`; logs/eventos "não expostos" (RUNS:247-265); cancelamento `no-op` com aviso; sem `task_identifier` preenchido de forma confiável. | Adicionar `heartbeat_at`; expor logs/eventos via API; implementar cancelamento real ou documentar como bloqueado por Hermes. |

**Status: PARCIAL** — `runs` espelha `executions` parcialmente; logs/cancelamento bloqueados pelo runtime Hermes.

---

### 2.10 Rotinas (routines / automações)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `routines` (id, nome, descricao, trigger_type cron|manual|event, cron, execution_limit, active, last_run_at, next_run_at) | `routines` (007: mesma estrutura) + `GET/POST /api/hermes/routines` (router.ts:718-732) + `department-routines.ts` + `department-workers.ts` | `parseCronList` stub sempre `[]` (HPARSERS:38-42) → tela sempre vazia; `handleCreateRoutine` engole falha e reporta sucesso falso; endpoints `routines/:id/run`, `routines/:id/triggers` chamados pelo frontend não existem no backend. | Corrigir `parseCronList` para retornar dados reais; implementar handlers de run/trigger de rotina; remover sucesso-falso de `handleCreateRoutine`. |
| `automacoes` (001: id, nome, trigger, action, target_agent_name, active, runs_last_30d, last_run_at) | `automacoes` table + `POST/PATCH /api/enterprise/automations` (server.ts:1089-1130) | `automacoes` são fluxos empresa→agentes simplificados (não rotinas com cron); `runs_last_30d`/`last_run_at` nunca atualizados de forma confiável. | Unificar `automacoes` e `routines` ou manter separadas com semântica clara; atualizar contadores de run. |

**Status: FRONTEND SEM BACKEND / PARCIAL** — tabelas existem, endpoints de consulta existem, mas gatilhos e execução de rotina não têm handler backend.

---

### 2.11 Conectores (integrações externas)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `connectors` (008: id, nome, tipo, configuracao jsonb, status ativo/inativo/erro, ultima_sincronizacao) | `connectors` table existe (008) | `GET/POST /api/hermes/connectors` **não existe** no backend (LIM-001); capabilities anunciam `connectors:read/manage` mas sem registro; 12 adapters Paperclip (Claude, Codex, etc.) não mapeados; `HermesGateway` CLI path hardcoded `/home/lg/.local/bin/hermes`. | Implementar rotas `/api/hermes/connectors` e `/api/connectors`; mapear conectores aos adapters disponíveis; tornar CLI path configurável via env. |

**Status: AUSENTE** — tabela `connectors` existe na migração 008 mas não há endpoint nem consumo no app.

---

### 2.12 Orçamentos (budgets)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `budgets` (009: id, empresa_id→empresas, nome, amount_cents, spent_cents, alert_threshold_pct, periodo mensal|anual) | `budgets` table (009) | Não consumida pelo app (`supabaseRepo` sem métodos para budgets); `costs/summary` retorna `budgetMonthlyCents: null` sempre; UI copia `costCents` como "Teto Mensal" (dado enganoso). | Implementar métodos `SupabaseRepository` para `budgets`; expor rotas `/api/orcamentos`; corrigir DTO `HermesCostSummaryDto` para incluir orçamento real; separar custo de orçamento na UI. |
| `costs` (001: id, agent_id, agent_name, cost_cents, cost_type confirmado|estimado|nao_apurado|indisponivel, period_start/end, source, evidence) | `costs` table + `GET /api/hermes/costs/summary` (router.ts:810-858) | `dataQuality` ausente; `allSettled` silencia falhas; `budgetMonthlyCents: null`. | Corrigir DTO; adicionar `dataQuality`; remover silêncio de `allSettled` ou adicionar estado de erro. |

**Status: PARCIAL** — tabelas `budgets` e `costs` existem; endpoint de resumo de custos existe mas com dados ausentes/enganosos.

---

### 2.13 Auditoria

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `audit_log` + extensões; reconcile engine ledger + hash-match; 5 states tracking; event logging; PAPERCLIP_BUILD_COMMIT__; git restore points | `auditoria` (001: id, timestamp, actor, action, target, origin Plataforma|Hermes Adapter|Seguranca, metadata jsonb) + `audit_log` (010: mesma estrutura) + `appendAudit` (server.ts:281-300) + `appendAuditFn` passado ao Hermes router (router.ts:27, **unused**) | `appendAuditFn` unused; `audit` table migration existe mas não usada pelo app (`supabaseRepo` nunca invoca `audit`); `persistState` re-lê JSON inteiro a cada mutation (races perdidas); `Date.now()` para IDs (colisão mesma milissegundo); `rowTo*` mappings descartam histórico (deliverables/activities/interactions/payments ausentes). | Registrar `appendAuditFn` no router; usar `audit_log`/`auditoria` table via Supabase; atomic write no JSON; chave de idempotência; IDs estáveis (uuid). |

**Status: PARCIAL** — auditoria existe como `enterprise.auditLogs` derivado de `enterpriseState`, mas tabela Supabase não usada, `appendAuditFn` unused, races de persistência.

---

### 2.14 Aprovações e governança

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `approve/reject/revision` handlers; QA Gate NEXUS → Evidence; approval system; authority engine RBAC; policy engine budgets | `aprovacoes` (001: id, tipo, titulo, descricao, status pendente|aprovada|rejeitada|em_revisao, requested_by_agent_id→agentes_empresariais, requested_by_name, approver_user_id→perfis_empresariais, issue_id, decision_note, payload jsonb) + `GET/POST /api/hermes/approvals` (router.ts:768-808) + `HermesApprovalsPanel` no AiOpsView | Backend tem `/approvals`; frontend removeu integração (`ApprovalsPage`/`ApprovalDetailPage` exibem EmptyState "gestão de aprovações não integrada"); ações desativadas para não simular governança; `governance_records` (schema Paperclip) não tem equivalente no Supabase. | Reativar integração frontend de aprovações ou documentar intencionalmente desativada; criar `governance_records` (DEC/CNS/DELIB/AUDIT) se governança formal for necessária. |

**Status: BACKEND SEM FRONTEND** — backend tem handlers de aprovação; frontend desativou.

---

### 2.15 Equipes (team)

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `teams` (Paperclip) + `memberships` (user↔company) + `division → role mapping` + reusable workflows/NEXUS playbooks | `equipes` (001: id, nome, descricao, departamento_id, lider_id→agentes_empresariais, integrantes text[]) + rotas `/api/empresariais/equipes` (router.ts:1075-1143) | Sem `memberships` user↔empresa formal (só `empresa_usuario` na 011 não consumido); sem `division → role mapping`; sem teams reutilizáveis; `enterpriseState` não trackia membros de equipe. | Popular `empresa_usuario`; adicionar mapping division→role; suportar times reutilizáveis; vincular `equipes.integrantes` a `perfis_empresariais` e `agentes_empresariais` com tipos unificados. |

**Status: PARCIAL** — `equipes` existe com rotas, mas sem memberships formais, sem mapping de divisão, sem times reutilizáveis.

---

### 2.16 Chat / comunicação

| Paperclip | Código TokenizAi correspondente | Gap | Adaptação necessária |
|-----------|--------------------------------|-----|----------------------|
| `chat_channels`, `chat_conversations`, `chat_deliveries` (multi-provider Discord/Slack/GitHub/Telegram/Teams) | `GET/POST /api/hermes/chats` (router.ts:553-576) + `HermesChatPanel` | Endpoints de chat existem mas sem persistência de conversas/mensagens no Supabase; sem `chat_channels`/`chat_conversations`/`chat_deliveries` tabelas. | Adicionar tabelas de chat se comunicação persistente for requerida; atualmente delegado ao Hermes runtime. |

**Status: PARCIAL / delegado ao Hermes.**

---

### 2.17 Modelos de domínio adicionais do Paperclip sem equivalente TokenizAi

| Mecanismo Paperclip | Status TokenizAi V2 |
|---------------------|---------------------|
| `governance_records` (DEC/CNS/DELIB/AUDIT, auditHash) | **AUSENTE** — apenas `aprovacoes` simplificada. |
| `agent_config_revisions` (versionamento de config de agente) | **AUSENTE** — `agentes_empresariais` não versionado. |
| `agent_runtime_state` (conceito histórico) | **PARCIAL** — `agentes_runtime.life_cycle_state` existe (003) mas não consumido. |
| `nexus_pipelines`, `task_delegations` | **AUSENTE** — orquestração delegada ao Hermes CLI. |
| `execution_workspaces`, `workspace_snapshots`, `restore_points` | **AUSENTE** — não há workspaces/git ops no TokenizAi V2. |
| `cost_events`, `budget_policies` (modelo de domínio 06-MODELO-DE-DOMINIO) | **PARCIAL** — `costs` e `budgets` existem nas migrações, mas modelo detalhado (budget_policies, cost_events por categoria/provedor) não implementado. |

---

## 3. Resumo de gaps por categoria

| Categoria | Status dominante | Quantidade de lacunas |
|-----------|-----------------|----------------------|
| Empresas / multi-tenant | AUSENTE | 1 (isolamento por tenant) |
| Usuários / perfis | PARCIAL | 1 (campos faltantes) |
| Departamentos / estrutura org | PARCIAL | 2 (cargos/posições, orçamento depto) |
| Agentes / lifecycle | PARCIAL | 3 (campos runtime, persistência de lifecycle, pause/resume bloqueado) |
| Skills / catálogo | PARCIAL | 2 (contrato DTO, versionamento/reconcile) |
| Posições / cargos | AUSENTE | 1 (tabela inteira) |
| Projetos / metas | PARCIAL | 2 (lead formal, vínculo projeto↔meta, hermes_project_id ativo) |
| Tarefas | PARCIAL | 2 (subtarefas reais, parser DTO, cancelamento) |
| Execuções / runs | PARCIAL | 2 (logs, heartbeat, cancelamento real) |
| Rotinas / automações | FRONTEND SEM BACKEND | 2 (handlers run/trigger, parseCronList real) |
| Conectores | AUSENTE | 1 (endpoint inexistente) |
| Orçamentos / custos | PARCIAL | 2 (budgetMonthlyCents null, dado enganoso teto=custo) |
| Auditoria | PARCIAL | 3 (appendAuditFn unused, races, IDs instáveis) |
| Aprovações / governança | BACKEND SEM FRONTEND | 1 (frontend desativado) |
| Equipes | PARCIAL | 2 (memberships formais, times reutilizáveis) |
| Chat | PARCIAL/delegado | 1 (sem persistência de conversas) |

**Total de lacunas identificadas: ~24** em 17 categorias funcionais.

---

## 4. Recomendações de adaptação (prioridade)

1. **Multi-tenant** — Adicionar `empresa_id`/`tenant_id` às tabelas de domínio; reescrever RLS com isolamento; filtrar `enterpriseState` por empresa do actor. Crítico para produção.
2. **Persistência Supabase** — `supabaseRepo` não consome várias tabelas das migrações 002-011 (`empresas`, `empresa_usuario`, `agentes_runtime`, `skills_catalog`, `budgets`, `audit_log`). Implementar métodos e rotas correspondentes.
3. **Contrato Hermes↔Frontend** — Corrigir parsers achatados (`parseProfileList`, `parseCronList`, `HermesTaskDto`, `HermesSkillDto`) para retornar fields que o frontend consome (`key`, `slug`, `version`, `folderPath`, `source`, prioridade, agente, projeto).
4. **Agentes lifecycle** — Persistir `activeTokens` em Supabase; reconhecer que pause/resume/terminate são bloqueados pelo Hermes CLI e exigem orquestração própria.
5. **Auditoria** — Registrar `appendAuditFn`; usar tabela `auditoria`/`audit_log`; atomic write; IDs estáveis.
6. **Segurança** — Adicionar CORS, helmet, rate-limit; remover founder e-mail hardcode; políticas RLS além de `using (true)`.

---

## 5. Evidências de código consultadas

- `server.ts` — buildApp, rotas enterprise, appendAudit, persistState, enterpriseState, initializeServerState.
- `supabase/migrations/001_initial_schema.sql` — 21 tabelas, 21 políticas RLS `using (true)`, funções tokenizai_*.
- `supabase/migrations/MIGRACOES_002_011_CONSOLIDADO.sql` — empresas, agentes_runtime, agent_lifecycle_events, skills_catalog, task_hierarchy, executions, routines, connectors, budgets, audit_log, empresa_usuario.
- `server/integrations/hermes/router.ts` — rotas `/api/hermes/*` (status, runs, agents, tasks, routines, approvals, costs, skills, chats, org, departamentos, equipes).
- `server/supabase/repository.ts` — SupabaseRepository (métodos list/create/update para projects, clients, deals, products, subscriptions, finance, automations, users, departamentos, agentesEmpresariais, equipes, auditLogs, runs, activities, deliverables, projectActivities).
- `server/supabase.ts` — authenticate, createSupabaseUserClient, getSupabaseAdmin, isPlatformAdmin.
- `server/persistence.ts` — appendAudit, createRun, createActivity (re-lê JSON inteiro).
- `src/types/platform.ts` — HermesCapability, HermesTaskDto, HermesRunDto, HermesRoutineDto, HermesCostSummaryDto, HermesApprovalDto, HermesSkillDto, EnterpriseDataState.
- `backend/src/{agents,auth,index,supabase}.ts` — backend separado NettosCorp (hireAgent via @nettoscorp/agent-hire, JWT HS256, Supabase HTTP via fetch).
- `packages/db/src/schema.ts` — schema Paperclip (companies, users, roles, memberships, agents, skills, positions, departments, projects, project_tasks, governance_records).
- `06-MODELO-DE-DOMINIO.md` — modelo conceitual NettosCorp (Company, Auth User, Company Membership, Role, Agent, Skill Package, Task, Execution Workspace, Chat, Budget Policy, Cost Event, Audit Log, Approval Request).
- `MATRIZ_EQUIVALENCIA_FUNCIONAL.md` e `AUDITORIA_COMPARATIVA_PAPERCLIP_TOKENIZAI.md` — achados anteriores alinhados.

---

**Fim do documento.** Este mapeamento é estático e baseado em inspeção de código; qualquer mudança nas migrações ou rotas deve ser refletida aqui para manter a rastreabilidade.