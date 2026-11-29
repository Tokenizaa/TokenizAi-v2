# Plano de Implementação — Endpoints do Backend Paperclip a Incorporar no TokenizAi V2

**Repositório:** TokenizAi-v2  
**Caminho do documento:** `documentação institucional/17-PLANO-BACKEND-PAPERCLIP-TOKENIZAI.md`  
**Versão:** 1.0  
**Data:** 29 de novembro de 2026  
**Responsável:** Hermes Agent (Backend Architect)  
**Status:** Planejado (não implementado)  
**Classificação:** Planejamento arquitetural com evidências de código (inspeção estática)

---

## 1. Contexto e escopo

Este documento analisa o backend Express do TokenizAi V2 (`server.ts`, `server/integrations/hermes/`, `server/supabase/`, `server/services/`) e o compara com o backend do Paperclip instalado (`/home/lg/workspace/NettosCorp/TokenizAi/backend/src/{agents,auth,index,supabase}.ts` e `/home/lg/workspace/NettosCorp/TokenizAi/packages/agent-hire/`).

Objetivo: identificar endpoints Paperclip que devem ser incorporados ao TokenizAi, definir contratos de API, DTOs e middleware de auth/RBAC, e produzir um plano de implementação dos endpoints ausentes.

**Regras documentais aplicadas** (conforme `00-INDICE-E-GOVERNANCA.md`):
- Toda afirmação técnica cita a origem: `[EVIDENCIADO] arquivo:linha`.
- Classificações: EVIDENCIADO / INFERIDO / PLANEJADO / AUSENTE.
- Paperclip é tratado como referência de contrato/DTO/middleware a ser aproveitado no domínio próprio do TokenizAi — não como dependência de runtime (conforme regra permanente do índice: Paperclip não é runtime operacional do TokenizAi V2).

---

## 2. Fontes analisadas (evidências de código)

### TokenizAi V2 (corrente)

| Arquivo | Trecho relevante | Conteúdo |
|---------|-----------------|----------|
| `server.ts` | 323–1204 | `buildApp()`: rotas `/api/health`, `/api/auth/*`, `/api/enterprise/*`, `createHermesRouter`, `appendAudit`, `persistState` |
| `server.ts` | 281–300 | `appendAudit()` (auditoria em memória) |
| `server.ts` | 307–316 | `persistState()` (JSON + sincronia Supabase) |
| `server/integrations/hermes/adminAuth.ts` | 1–408 | `TokenizAiRole` (5 perfis), `PlatformPermission` (8 permissões), `WorkspaceActor`, `hasPermission`, `requirePermission`, `activeTokens` Map em memória, `issueNonAdminUserSession`, `claimAdminPasscode`, `loginAdminPasscode` |
| `server/integrations/hermes/index.ts` | 1–233 | `HermesGateway` (status, capacidades, conexão CLI Hermes) |
| `server/integrations/hermes/router.ts` | 1–1322 | Rotas `/api/hermes/*`, `/api/empresariais/*`, `/api/monitoring/*`, `/api/hermes/admin/auth/*` |
| `server/supabase.ts` | 1–113 | `validateSupabaseToken`, `authenticate` (middleware Supabase JWT), `createSupabaseUserClient`, `getSupabaseAdmin`, `isPlatformAdmin` |
| `server/supabase/repository.ts` | — | `SupabaseRepository`: list/create/update para projects, clients, deals, products, subscriptions, finance, automations, users, departamentos, agentesEmpresariais, equipes, auditLogs, runs, activities, deliverables, projectActivities |
| `server/services/*` | — | execution-orchestrator, execution-queue, department-routines, department-workers, interdepartment-router, worker-manager, monitoring-service |

### Paperclip (referência de contrato)

| Arquivo | Trecho relevante | Conteúdo |
|---------|-----------------|----------|
| `backend/src/auth.ts` | 1–414 | JWT HS256 (crypto built-in), `signToken`, `verifyToken`, `authenticate`, `requireAuthority`, `requireRole`, `login`, `register`, `logout`, `me`, `JWTClaims` (sub, email, role, authorityLevel, clearanceLevel, companyId, modules) |
| `backend/src/agents.ts` | 1–217 | `hireAgentRoute` (POST /api/agents), `listAgentsRoute`, `getAgentRoute`, `decommissionAgentRoute`, `HireAgentRequestSchema` (Zod), `hiredAgents` Map em memória, `mapUserRoleToHireRole` |
| `backend/src/index.ts` | 1–203 | Express app: CORS manual, `/api/health` (checa Supabase), rotas auth/agentes, `/api/user/profile`, `/api/admin/metrics` (`requireAuthority executiva_humana`), handler global de erros, 404 |
| `backend/src/supabase.ts` | 1–93 | `supabaseRequest` via `fetch` built-in ao Supabase REST (chaves de `/tmp/anon_key.txt`, `/tmp/svc_key.txt`), `supabaseAdminRequest` |
| `packages/agent-hire/src/hire-agent.ts` | 1–346 | `hireAgent()` factory: autorização RBAC → corpusGet → division-mapping → frontmatter-extension → validação Zod → tool-provisioning (3+ runtimes) → budget-binding → instância Paperclip (opcional); `HireAgentInputSchema` |
| `packages/agent-hire/src/types.ts` | 1–160 | `AgentConfig`, `AgentConfigBase`, `BudgetPolicy`, `ToolProvisioningResult`, `ToolInstallment`, `NettoscorpFrontmatter`, `HireOptions`, `PaperclipAgentResult` |
| `packages/agent-hire/src/rbac-hire.ts` | 1–341 | `HireRole` (6 papéis), `HireAction` (6 ações), `HireContext`, `HireGrant`, `HIRE_ROLE_GRANTS` (matriz), `authorizeHire`, `HireAuditEvent` (isolamento own-department/company/platform) |
| `packages/agent-hire/src/paperclip-client.ts` | 1–260 | `PaperclipClient`, `hireAgent` (POST /api/agents no Paperclip), `PaperclipAgentSpec` (AgentConfigurationDocument), `buildPaperclipSpec`, `validateHireSpec` |
| `packages/agent-hire/openapi/hire-api.yaml` | 1–520 | OpenAPI 3.1.0: `POST /hire`, `GET /hire/corpus/{slug}`, `GET /hire/budget-policies`; schemas `HireRequest`, `HireResponse`, `BudgetPolicy`, `ToolProvisioningResult`, `ToolInstallment`, `Error` |
| `packages/db/src/schema.ts` | 1–427 | Drizzle schema Paperclip: `companies`, `users`, `roles`, `memberships`, `agents`, `skills`, `positions`, `departments`, `projects`, `project_tasks`, `governance_records` (+ Zod insert/select schemas) |

---

## 3. Síntese comparativa dos backends

| Dimensão | TokenizAi V2 | Paperclip (instalado) |
|----------|-------------|----------------------|
| Runtime | Express monólito, porta 3000, Hermes CLI como integração | Express separado, porta 3000, Paperclip API como alvo de contratação |
| Persistência | `enterpriseState` em memória + JSON + Supabase (fonte de verdade durável) | `hiredAgents` Map em memória (agentes); Supabase via fetch (auth/empresas) |
| Auth | Supabase JWT + HMAC workspace tokens; `resolveWorkspaceActor` | JWT HS256 próprio emitido após login/registro Supabase Auth |
| Claims do usuário | id, email, role, appMetadata.platform_role | sub, email, role, authorityLevel, clearanceLevel, companyId, modules |
| RBAC | `requirePermission(permission)` — 8 permissões baseadas em papel | `requireAuthority(minLevel)` (6 níveis) + `requireRole(...)`; rbac-hire com matriz de 6 papéis de contratação e isolamento por tenant |
| Auditoria | `appendAudit` (memória); `appendAuditFn` não registrado no router | `HireAuditEvent` estruturado por decisão de contratação |
| Erros | `{ error, code }` | `{ code, message, details?, request_id }` |
| Validação de entrada | Casts manuais `req.body as` | Zod schemas (`HireAgentRequestSchema`, `insert*/select*` schemas do Drizzle) |
| Contrato de API | Não há OpenAPI | `hire-api.yaml` (OpenAPI 3.1.0) para contratação de agentes |

---

## 4. Endpoints Paperclip candidatos à incorporação

Tabela de mapeamento endpoint → status no TokenizAi → recomendação.

| # | Endpoint Paperclip | Método | DTO request / response | Correspondente TokenizAi | Status | Recomendação |
|---|-------------------|--------|------------------------|--------------------------|--------|--------------|
| 1 | `/api/auth/login` | POST | email/password → `{token, user}` | `/api/auth/login-admin` (só fundador) + `/api/auth/session` | PARCIAL | Incorporar login de usuário corporativo genérico via Supabase Auth + emissão de sessão workspace (hoje só founder/login-admin). |
| 2 | `/api/auth/register` | POST | email/password/name/companyId → `{token, user}` | **Ausente** | AUSENTE | Incorporar: registro de usuário no Supabase Auth + emissão de JWT interno/sessão. |
| 3 | `/api/auth/logout` | POST | Bearer token → ok | `/api/auth/logout` + `/api/hermes/admin/auth/logout` | MAPEADO | Manter TokenizAi; alinhar formato de resposta. |
| 4 | `/api/auth/me` | GET | Bearer → `{id, email, role, authorityLevel, clearanceLevel, companyId, modules}` | `/api/auth/me` (sem authorityLevel/clearanceLevel/companyId/modules) | PARCIAL | Enriquecer `SupabaseUser`/`WorkspaceActor` com authorityLevel, clearanceLevel, companyId, modules. |
| 5 | `/api/user/profile` | GET | idêntico a /me | `/api/auth/me` | MAPEADO (duplicado) | Não necessário; /me já cobre. |
| 6 | `/api/agents` | POST (hire) | `HireRequest` (slug, divisionOverride, department, clearance, authority, knowledge_domains, runtimeEngine, projectId, dryRun, correlationId) → `HireResponse`/`AgentConfig` | `/api/hermes/agents/hire` (só `profile create` via CLI, sem corpus/frontmatter/tool-provisioning/budget-binding) | PARCIAL | Incorporar fluxo completo `@nettoscorp/agent-hire` como `/api/agents/hire` (ou sob `/api/hermes/agents/hire` enriquecido). |
| 7 | `/api/agents` | GET | — → `{agents, count}` | `/api/hermes/agents` (bots Hermes) + `/api/empresariais/agentes` (empresariais) | PARCIAL | Unificar: listar agentes contratados/operacionais persistidos em Supabase (`agentes_empresariais` + `agentes_runtime`). |
| 8 | `/api/agents/:id` | GET | — → agente | `/api/hermes/agents/:agentId` (oneshot chat) | PARCIAL | Detalhe do agente contratado com `AgentConfig` (tools, permissions, budgetPolicy). |
| 9 | `/api/agents/:id` | DELETE | confirmação → descomissionado | `/api/hermes/agents/:agentId` (TERMINATE_AGENT) | PARCIAL | Manter; adicionar offboarding com `hire.revoke` (rbac-hire) e persistência. |
| 10 | `/api/agents/corpus/:slug` | GET | slug → `CorpusAgent` | **Ausente** | AUSENTE | Incorporar: pré-visualizar agente do corpus Agency antes de contratar. |
| 11 | `/api/agents/budget-policies` | GET | — → `{authority, monthlyBudgetBRL, maxExecutionsPerDay}[]` | **Ausente** | AUSENTE | Incorporar: políticas de orçamento por nível de autoridade. |
| 12 | `/api/admin/metrics` | GET | Bearer (executiva_humana) → `{companies}` | **Ausente** (monitoring existe em `/api/monitoring/*` mas sem métricas admin) | AUSENTE | Incorporar endpoint de métricas administrativas. |
| 13 | `/api/health` | GET | — → `{status, integrations.supabase, ...}` | `/api/health` (checa Hermes) | PARCIAL | Enriquecer health com cheque de conexão Supabase (estilo Paperclip). |

**Resumo de status:** 3 MAPEADO, 6 PARCIAL, 4 AUSENTE (dos 13 endpoints Paperclip analisados).

---

## 5. Contratos de API e DTOs a incorporar

### 5.1 Autenticação (DTOs baseados em `backend/src/auth.ts`)

**JWTClaims** (claims do token interno Paperclip):
```ts
interface JWTClaims {
  sub: string;              // id do usuário (Supabase auth.uid)
  email: string;
  role: string;             // papel (ex. direcao_executiva, gestor, financeiro, operacional)
  authorityLevel: string;   // executiva_humana | estrategica_delegada | gerencial | operacional | tecnica
  clearanceLevel: string;   // publico | restrito | gerencial | estrategica | confidencial
  companyId?: string;       // tenant (isolamento multi-tenant)
  modules: string[];        // módulos habilitados
  iat?, exp?, iss?, aud?;
}
```

**Login / Register response:**
```ts
{ code: 'ok', token: string, user: { id, email, role, authorityLevel, clearanceLevel, companyId, modules } }
```

**Recomendação para TokenizAi:** estender `WorkspaceActor` (`adminAuth.ts:21`) e `SupabaseUser` (`supabase.ts:49`) com `authorityLevel`, `clearanceLevel`, `companyId` e `modules`, populados a partir de `app_metadata`/`user_metadata` do Supabase, permitindo RBAC por nível de autoridade além do papel.

### 5.2 Contratação de agentes (baseado em `packages/agent-hire/openapi/hire-api.yaml` e `types.ts`)

**HireRequest** (`POST /api/agents`):
```ts
interface HireRequest {
  slug: string;                                   // obrigatório: slug do agente no corpus Agency
  divisionOverride?: string;
  department?: string;
  clearance?: 'publico'|'restrito'|'gerencial'|'estrategica'|'confidencial';
  authority?: 'executiva_humana'|'estrategica_delegada'|'gerencial'|'operacional'|'tecnica';
  knowledge_domains?: string[];
  runtimeEngine?: 'Paperclip Runtime' | 'TokenizAi Native Orchestrator';
  projectId?: string;
  dryRun?: boolean;                               // valida sem efeitos colaterais
  correlationId?: string;                         // trace_id para correlação
}
```

**HireResponse / AgentConfig** (`types.ts:133–160`):
```ts
interface AgentConfigBase {
  id: string; code: string; slug: string; name: string; division: string; role: string;
  nettoscorp: NettoscorpFrontmatter;              // { department, clearance, authority, knowledge_domains }
  specialty: string; summary: string; instructions: string;
  tools: string[]; permissions: string[];          // least privilege derivado do módulo
  rawSource: string; source: AgentSource; hiredAt: string;
}
interface AgentConfig extends AgentConfigBase {
  toolProvisioning: ToolProvisioningResult;        // { agentId, slug, runtimes, provisioned[], installedCount, failedCount, completedAt }
  budgetPolicy: BudgetPolicy;                      // { policyId, agentId, slug, role, authority, clearance, monthlyBudgetBRL, spentBudgetBRL, maxExecutionsPerDay, currency, source, boundAt, companyId?, projectId? }
}
```

**CorpusAgent** (`GET /api/agents/corpus/:slug`): `{ slug, name, division, rawSource, source }`.

**BudgetPolicy** (`GET /api/agents/budget-policies`): `{ authority, monthlyBudgetBRL, maxExecutionsPerDay }[]`.

**Erro padronizado** (`hire-api.yaml`):
```ts
interface Error { code: string; message: string; details?: object|null; request_id: string; }
```

**Recomendação:** adotar esse contrato OpenAPI para o endpoint de contratação do TokenizAi, com versionamento por caminho (`/v1`) e política de depreciação (cliff nunca abrupto), conforme o próprio `hire-api.yaml`.

### 5.3 Middleware de auth/RBAC

**Paperclip** (`auth.ts` + `rbac-hire.ts`):
- `authenticate`: verifica JWT HS256, anexa `req.user` (JWTClaims).
- `requireAuthority(minLevel)`: 6 níveis (executiva_humana=5 … tecnica=1).
- `requireRole(...)`: lista de papéis permitidos.
- `rbac-hire`: 6 papéis de contratação (recruiter, hiring_manager, department_head, security_officer, company_admin, platform_admin), 6 ações (hire.request/approve/provision/revoke/view_audit/manage_matrix), matriz de concessão com escopo de tenant (`own-department` \| `company` \| `platform`) e `HireAuditEvent` estruturado para toda decisão.

**TokenizAi** (`adminAuth.ts`):
- `authenticate` (`supabase.ts:88`): valida JWT Supabase.
- `resolveWorkspaceActor` (`adminAuth.ts:143`): aceita token workspace HMAC ou Supabase JWT.
- `requirePermission(permission)`: 8 permissões (`read`, `admin:integration`, `approvals:decide`, `enterprise:projects:write`, `enterprise:crm:write`, `enterprise:finance:write`, `hermes:ops:write`).
- `hasPermission`: regras por papel (Diretoria Executiva = tudo; Gestor Operacional = projects + hermes ops; etc.).
- Limitação: `activeTokens` é um `Map` em memória (`adminAuth.ts:83`) — perde estado em restart; sem `companyId`/isolamento por tenant; sem níveis de autoridade.

**Proposta de unificação (não substituição):**
1. Manter `requirePermission` para rotas enterprise (`/api/enterprise/*`).
2. Adicionar `requireAuthority(minLevel)` e `requireRole(...)` (estilo Paperclip) para rotas de agentes e admin.
3. Enriquecer o actor com `companyId`, `authorityLevel`, `clearanceLevel`, `modules` (claims do Supabase `app_metadata`/`user_metadata`).
4. Adotar a matriz `rbac-hire` para o fluxo de contratação de agentes: `hire.request` (recruiter/hiring_manager/company_admin/platform_admin), `hire.provision` (company_admin/platform_admin), `hire.revoke` (company_admin/platform_admin), `hire.view_audit` (security_officer+/company_admin/platform_admin).
5. Isolamento por tenant: `companyId` vem dos claims JWT autenticados, nunca de parâmetros de requisição (regra do `rbac-hire.ts:237-248`).
6. Substituir `activeTokens` Map por persistência em Supabase (`audit_log`/`auditoria` já existem nas migrações 001/010, mas não são consumidas — `server.ts` não chama `supabaseRepo` para auditoria; `appendAuditFn` não registrado, `router.ts:27` unused).

---

## 6. Endpoints ausentes no TokenizAi (escopo do plano de implementação)

Os seguintes endpoints Paperclip não existem (ou estão incompletos) no TokenizAi V2 e integram o plano:

1. `POST /api/auth/register` — registro de usuário corporativo (Supabase Auth signup + emissão de sessão).
2. `POST /api/agents` — contratação de agente operacional via fluxo `@nettoscorp/agent-hire` (corpus → AgentConfig → tool provisioning → budget binding → instância Paperclip opcional).
3. `GET /api/agents` — listagem de agentes contratados persistidos (não só bots Hermes).
4. `GET /api/agents/:id` — detalhe do agente contratado (`AgentConfig` completo).
5. `DELETE /api/agents/:id` — descomissionamento/offboarding com `hire.revoke`.
6. `GET /api/agents/corpus/:slug` — pré-visualização de agente do corpus Agency.
7. `GET /api/agents/budget-policies` — políticas de orçamento por autoridade.
8. `GET /api/admin/metrics` — métricas administrativas (ex. empresas, usuários, agentes ativos).
9. Enriquecimento de `GET /api/health` com cheque de conexão Supabase.
10. Middleware ausentes: `requireAuthority`, `requireRole`, claims `companyId`/`authorityLevel`/`clearanceLevel`/`modules`, persistência de tokens de sessão em Supabase, matriz RBAC de contratação (`rbac-hire`).

---

## 7. Plano de implementação

O plano é dividido em 4 fases. Cada fase tem critérios de aceitação; não iniciar a próxima antes de concluir, validar, documentar e homologar a fase corrente (regra permanente do índice, `00-INDICE-E-GOVERNANCA.md:90`).

### Fase 1 — Auth, middleware e DTOs base (semana 1)

**Objetivo:** colocar o TokenizAi no mesmo patamar contratual de auth/RBAC do Paperclip.

Etapas:
1.1. Estender `SupabaseUser` (`server/supabase.ts:49`) com `authorityLevel`, `clearanceLevel`, `companyId`, `modules`, lidos de `app_metadata`/`user_metadata`. `[EVIDENCIADO] supabase.ts:49-57`
1.2. Estender `WorkspaceActor` (`adminAuth.ts:21-28`) com `companyId`, `authorityLevel`, `clearanceLevel`, `modules`.
1.3. Adicionar middleware `requireAuthority(minLevel)` e `requireRole(...)` (estilo Paperclip `auth.ts:139-183`) ao `adminAuth.ts`.
1.4. Implementar `POST /api/auth/register`: chamada Supabase Auth `/auth/signup` (`auth.ts:292-365` no Paperclip) + emissão de sessão workspace via `issueToken` (`adminAuth.ts:101`).
1.5. Implementar `POST /api/auth/login` para usuário corporativo genérico (além do `login-admin` founder).
1.6. Padronizar respostas de erro para `{ code, message, details?, request_id }` (alinhar com `hire-api.yaml`, mantendo compatibilidade com `{ error, code }` existente via content negotiation ou novo campo `code` já presente).
1.7. Substituir `activeTokens` Map em memória (`adminAuth.ts:83`) por persistência em Supabela (tabela `audit_log`/`auditoria` migração 010, já existente mas não consumida).

Critérios de aceitação:
- `POST /api/auth/register` cria usuário no Supabase e retorna token + user com claims completos.
- `requireAuthority` e `requireRole` bloqueiam/liberam corretamente por nível e papel.
- Tokens sobrevivem a restart do servidor (persistidos em Supabase).

### Fase 2 — Endpoints de contratação de agentes (semana 2)

**Objetivo:** incorporar o fluxo `@nettoscorp/agent-hire` como endpoint(s) do TokenizAi.

Etapas:
2.1. Criar `server/services/agent-hire.ts` (ou adaptar `@nettoscorp/agent-hire` como dependência local) com `hireAgent()` equivalente: corpusGet (Agency/Paperclip corpus), division-mapping, frontmatter-extension `nettoscorp`, validação Zod do contrato, least-privilege permissions, tool-provisioning (3+ runtimes), budget-binding, instância Paperclip opcional. `[EVIDENCIADO] packages/agent-hire/src/hire-agent.ts:97-344`
2.2. Implementar `POST /api/agents` (hire) com `HireRequest` Zod schema e resposta `AgentConfig`. Protegido por `authenticate` + `authorizeHire('hire.request', ctx)` (`rbac-hire.ts:249`).
2.3. Implementar `GET /api/agents` (listagem de agentes contratados, persistidos em Supabase via `agentes_empresariais` + `agentes_runtime`).
2.4. Implementar `GET /api/agents/:id` (detalhe `AgentConfig`).
2.5. Implementar `DELETE /api/agents/:id` (descomissionamento; `authorizeHire('hire.revoke', ...)`; confirmação `x-confirm-destructive`).
2.6. Implementar `GET /api/agents/corpus/:slug` (pré-visualização `CorpusAgent`).
2.7. Implementar `GET /api/agents/budget-policies` (lista `BudgetPolicy` por autoridade).
2.8. Persistir contratações em Supabase (métodos `SupabaseRepository` para `agentes_empresariais`/`agentes_runtime`, já mapeados nas migrações 001/003, mas não consumidos por `server.ts` — `16-MAPEAMENTO`: gap PARCIAL).

Critérios de aceitação:
- `POST /api/agents` devolve `AgentConfig` compatível com `hire-api.yaml` (id, slug, name, role, nettoscorp, tools, permissions, toolProvisioning, budgetPolicy).
- `dryRun=true` valida sem efeitos colaterais.
- Decisões de contratação emitem `HireAuditEvent` (permitido ou negado).
- Isolamento por tenant: `companyId` dos claims, nunca do body.

### Fase 3 — Métricas admin, health e contratos OpenAPI (semana 3)

Etapas:
3.1. Implementar `GET /api/admin/metrics` (protegido por `requireAuthority('executiva_humana')` ou `requireRole('Diretoria Executiva')`), retornando agregados de empresas, usuários, agentes, custos. `[EVIDENCIADO] Paperclip index.ts:136-154`
3.2. Enriquecer `GET /api/health` com cheque de conexão Supabase (`supabase.ts` já expõe `getSupabaseAdmin`; Paperclip `index.ts:65-89` checa `companies?select=count`).
3.3. Escrever contrato OpenAPI 3.1.0 para os novos endpoints (`/api/auth/*`, `/api/agents/*`) no repositório TokenizAi, seguindo o modelo de `hire-api.yaml` (versionamento por caminho, deprecation com cabeçalhos Deprecation/Sunset, nenhum cliff abrupto).
3.4. Registrar todos os novos endpoints e DTOs na documentação (`11-MATRIZ-DE-ADERENCIA.md`, `12-EVIDENCIAS-E-PENDENCIAS.md`).

Critérios de aceitação:
- OpenAPI válido e compatível com `hire-api.yaml` nos schemas compartilhados (BudgetPolicy, ToolProvisioningResult, Error).
- `/api/health` reporta `integrations.supabase: ok` quando Supabase responde.

### Fase 4 — Testes, homologação e revisão de segurança (semana 4)

Etapas:
4.1. Testes unitários dos Zod schemas (`HireRequest`, `NettoscorpFrontmatter`, `BudgetPolicy`) e da função `hireAgent` (dryRun).
4.2. Testes de integração dos endpoints `/api/auth/register`, `/api/agents/*` com Supabase (usando `vitest` importando `app` diretamente, como já feito em TokenizAi — `server.ts:1197-1203`).
4.3. Revisão de segurança: least-privilege (permissões derivadas do módulo, nunca escopo total), validação Zod contra prompt injection no frontmatter externo (`hire-agent.ts:200-203`), comparação em tempo constante para chaves (`paperclip-client.ts:257-259`), RLS com isolamento por `company_id` (em vez de `using (true)` — gap identificado em `16-MAPEAMENTO:20`).
4.4. Homologação com o Founder (mudança de decisão arquitetural requer aprovação — `00-INDICE-E-GOVERNANCA.md:100`).

Critérios de aceitação:
- Testes passam (vitest).
- Nenhuma vulnerabilidade crítica na revisão de segurança.
- Documentação atualizada com evidências de código.

---

## 8. Riscos e decisões arquiteturais

| Risco | Mitigação |
|-------|-----------|
| Duplicação de backends (TokenizAi server.ts + Paperclip backend separado) | Manter o TokenizAi como backend único; incorporar a *lógica* do Paperclip (agent-hire, auth) como módulos internos, não como serviço separado. |
| `activeTokens` em memória perde estado em restart | Migrar para Supabase (Fase 1.7). |
| Pause/resume/terminate de agentes dependem do Hermes CLI, que não expõe HTTP para essas operações (`16-MAPEAMENTO:72`) | Implementar orquestração própria TokenizAi para lifecycle de agentes contratados; delegar apenas o que o Hermes expõe. |
| Prompt injection via frontmatter do corpus Agency | Validação Zod do contrato `nettoscorp` após leitura do corpus (`hire-agent.ts:200-203`); conteúdo externo entra no `AgentConfig` só após passar pelo schema. |
| Sem isolamento por tenant real (RLS `using (true)` — `16-MAPEAMENTO:20`) | Adicionar `company_id`/`tenant_id` às tabelas de domínio e reescrever políticas RLS (recomendação #1 de `16-MAPEAMENTO:244`). |

**Decisão arquitetural:** não adotar o Paperclip como runtime. Aproveitar seus *contratos* (DTOs, OpenAPI, matriz RBAC de contratação, fluxo agent-hire) e reimplementá-los no domínio próprio do TokenizAi, persistindo em Supabase. Isto respeita a regra permanente do índice (`00-INDICE-E-GOVERNANCA.md:110`): "Paperclip é somente referência histórica — conceitos eventualmente aproveitados devem ser reimplementados no domínio próprio, sem dependência do software Paperclip."

---

## 9. Evidências consultadas

- `server.ts` — buildApp, rotas, appendAudit, persistState (EVIDENCIADO)
- `server/integrations/hermes/adminAuth.ts` — TokenizAiRole, PlatformPermission, requirePermission, activeTokens (EVIDENCIADO)
- `server/integrations/hermes/router.ts` — rotas Hermes/empresariais/monitoring (EVIDENCIADO)
- `server/supabase.ts` — validateSupabaseToken, authenticate (EVIDENCIADO)
- `server/supabase/repository.ts` — SupabaseRepository (EVIDENCIADO)
- `backend/src/auth.ts` — JWT HS256, authenticate, requireAuthority, requireRole, login, register, me (EVIDENCIADO)
- `backend/src/agents.ts` — hireAgentRoute, listAgentsRoute, decommissionAgentRoute, HireAgentRequestSchema (EVIDENCIADO)
- `backend/src/index.ts` — health, CORS, admin/metrics (EVIDENCIADO)
- `backend/src/supabase.ts` — supabaseRequest via fetch (EVIDENCIADO)
- `packages/agent-hire/src/hire-agent.ts` — hireAgent factory (EVIDENCIADO)
- `packages/agent-hire/src/types.ts` — AgentConfig, BudgetPolicy, ToolProvisioningResult (EVIDENCIADO)
- `packages/agent-hire/src/rbac-hire.ts` — HireRole, HireAction, HIRE_ROLE_GRANTS, authorizeHire, HireAuditEvent (EVIDENCIADO)
- `packages/agent-hire/src/paperclip-client.ts` — PaperclipClient, PaperclipAgentSpec (EVIDENCIADO)
- `packages/agent-hire/openapi/hire-api.yaml` — OpenAPI 3.1.0 dos endpoints de hire (EVIDENCIADO)
- `packages/db/src/schema.ts` — schema domínio Paperclip (companies, users, roles, memberships, agents, skills, positions, departments, projects, project_tasks, governance_records) (EVIDENCIADO)
- `documentação institucional/16-MAPEAMENTO-ARQUITETURA-PAPERCLIP-TOKENIZAI.md` — mapeamento de gaps (EVIDENCIADO)
- `documentação institucional/00-INDICE-E-GOVERNANCA.md` — regras documentais e regra permanente de execução das fases (EVIDENCIADO)

---

**Fim do documento.** Este é um plano de implementação (PLANEJADO). Nenhum código foi alterado. A execução das fases deve seguir a regra permanente de execução (`00-INDICE-E-GOVERNANCA.md:90-93`) e ser homologada antes de avançar.