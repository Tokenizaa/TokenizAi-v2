# Roadmap de Incorporação de Módulos — TokenizAi V2

**Status**: Planejado  
**Autor**: Hermes Agent (Product Manager — Alex)  
**Última atualização**: 29/11/2026  
**Versão**: 1.0  
**Stakeholders**: Eng Lead, Design Lead, Founder (Netto Farias), CS/Support, Compliance  
**Fonte canônica**: `documentação institucional/` (regras em `00-INDICE-E-GOVERNANCA.md`)  
**Runtime operacional**: Hermes (porta 3000, backend Express). Fonte de verdade: Supabase (PostgreSQL + RLS). Paperclip é referência histórica apenas — não há dependência.

---

## 1. Contexto e Problema

TokenizAi V2 já concluiu a migração Paperclip → Hermes (commits `e4da7c1`, `140026d`, `aea0a25`, `9667f62`) e possui o schema base `001_initial_schema.sql` (21 tabelas) mais as migrations `002` a `011` escritas e não aplicadas em banco. O que falta é incorporar, em ordem segura, os módulos empresariais que transformam o painel em uma plataforma de orquestração de agentes multi-tenant:

1. organizacoes/empresas
2. equipes/departamentos
3. agentes com lifecycle
4. projetos
5. tarefas hierarquicas
6. execucoes com heartbeat
7. aprovacoes
8. rotinas
9. conectores
10. orcamentos
11. auditoria
12. UI (frontend para todos os módulos acima)

O risco central é construir módulos por valor de negócio isolado, ignorando a cadeia de dependências técnicas (FKs, RLS, RBAC), o que gera retrabalho, dados órfãos e buracos de segurança. Este roadmap define uma sequência estrita: **não inicia a fase seguinte enquanto a atual não estiver concluída, validada, documentada e homologada** (regra permanente em `00-INDICE-E-GOVERNANCA.md`, item 3.4).

---

## 2. Objetivos e Métricas de Sucesso

| Objetivo | Métrica | Baseline | Target | Janela de medição |
|----------|---------|----------|--------|-------------------|
| Multi-tenancy operacional | % de tabelas sensíveis com RLS por `empresa_id` | 0% | 100% (módulos incorporados) | Ao final da Fase 1 |
| Agentes provisionáveis via Hermes | Agentes com `hermes_agent_id` e `life_cycle_state` populados | 0 | 100% dos agentes criados | Ao final da Fase 2 |
| Execuções rastreáveis | Execuções com `heartbeat_at` atualizado e `status` correto | 0 | 100% das execuções iniciadas | Ao final da Fase 3 |
| Governança | Aprovações, rotinas, orçamentos e auditoria com trilha imutável | Ausente | 100% das mutações sensíveis auditadas | Ao final da Fase 4 |
| Conectores | Conectores externos listados e testáveis | 0 | Catálogo mínimo de 3 conectores | Ao final da Fase 5 |
| UI | Telas funcionais para todos os módulos acima, acessíveis (WCAG 2.1 AA) | 0% | 100% dos módulos com UI | Ao final da Fase 6 |

**Métrica norteadora (North Star)**: % de empresas ativas com pelo menos 1 agente executando ≥1 tarefa com execução concluída com sucesso.

---

## 3. Não-Objetivos (esta iteração)

- Não reescrever módulos existentes do zero (`001_initial_schema.sql` é aproveitado).
- Não reinstalar, iniciar ou configurar Paperclip (legado histórico, fora do escopo).
- Não entregar Vector DB / Knowledge Graph / RAG (memória institucional — iniciativa separada, v2).
- Não entregar mobile (uso < 8% da base para este módulo).
- Não entregar configuração de nível admin até validar o comportamento base.

---

## 4. Critério de Priorização

Cada módulo foi pontuado em duas dimensões:

- **Dependência técnica** (quanto outros módulos dependem dele; FKs e RLS existentes): Alta / Média / Baixa.
- **Valor de negócio** (impacto direto no usuário e na receita/operacionalidade): Alto / Médio / Baixo.

A ordem do roadmap respeita: **dependência técnica primeiro; entre módulos com dependência similar, valor de negócio mais alto vai primeiro.** Nenhum módulo é iniciado antes de suas dependências estarem em produção/homologadas.

---

## 5. Matriz de Dependências Técnicas (Evidenciada)

| Módulo | Migration | Depende de | Notas |
|--------|-----------|------------|-------|
| empresas | `002_add_organizational_model.sql` | 001 (departamentos, perfis_empresariais) | Raiz do multi-tenant; `empresa_id` FK |
| departamentos/equipes | `002_add_organizational_model.sql` | 001 + empresas | `departamentos.empresa_id`, `pai_id` (hierarquia) |
| empresa_usuario (RBAC) | `011_add_empresa_usuario.sql` | 002 (empresas) + 001 (perfis_empresariais) | RLS por `empresa_id`; substitui `using (true)` |
| agentes com lifecycle | `003_add_agent_lifecycle.sql` | 002 (departamentos) | `agentes_runtime.departamento_id`; eventos de ciclo de vida |
| projetos | `001_initial_schema.sql` | 001 | Já existe; ativar exposição via API |
| tarefas hierarquicas | `005_add_task_hierarchy.sql` | 001 (tasks) + 003 (agentes_runtime) | `assigned_agent` → `agentes_runtime(id)`; self-FK hierarquia |
| execucoes com heartbeat | `006_add_executions.sql` | 001 (tasks) + 003 (agentes_runtime) | `task_id`, `agent_id`, `heartbeat_at`, `cost_cents` |
| aprovacoes | (modelo domínio 06) | 003 + 005 | Gates sobre tarefas/agentes/orçamentos |
| rotinas | `007_add_routines.sql` | 003 + 005 | Disparo sobre tarefas/agentes |
| conectores | `008_add_connectors.sql` | 002 (empresas) | Escopo por empresa |
| orcamentos | `009_add_budgets.sql` | 002 (empresas) | Limites por empresa/projeto/agente |
| auditoria | `010_add_audit_log.sql` | 002 (empresas) | `company_id` em todas as mutações |
| UI | (frontend) | Todas as fases acima (APIs) | Depende de endpoints por módulo |

---

## 6. Roadmap Sequencial por Fase

Abaixo, cada fase lista os módulos, o porquê (valor negócio), as dependências técnicas, as atividades e os **critérios de conclusão de cada módulo** (checklist obrigatório antes de prosseguir).

> Regra permanente: cada fase é uma unidade completa de trabalho, do início à homologação formal. Não iniciar a próxima fase sem a atual concluída e validada (`00-INDICE-E-GOVERNANCA.md`, 3.4).

---

### 🟢 FASE 1 — Fundação Organizacional e Multi-tenancy (Semanas 1–4)

**Módulos**: organizacoes/empresas, equipes/departamentos, empresa_usuario (RBAC)

**Por que primeiro**: é a raiz de tudo. Sem `empresas` + isolamento por `empresa_id`, nenhum outro módulo pode ser multi-tenant seguro. Valor de negócio alto: habilita contratos B2B, faturamento por empresa e segurança de dados (SOC 2 / ISO 27001).

**Dependências técnicas**: `001_initial_schema.sql` (departamentos, perfis_empresariais já existem). Migrations `002` e `011` prontas, não aplicadas.

**Atividades**:
1. Aplicar `002_add_organizational_model.sql` (tabela `empresas`, `departamentos.empresa_id`, `departamentos.pai_id`, `perfis_empresariais.empresa_id`, índices).
2. Aplicar `011_add_empresa_usuario.sql` (RBAC: ADMIN/MANAGER/OPERATOR/VIEWER, `permissions` jsonb, RLS ativo).
3. Migrar RLS de `using (true)` para políticas com `empresa_id` nas tabelas impactadas.
4. Seed inicial de empresas/departamentos a partir do censo existente (`SEED_INICIAL_SUPABASE.sql` ou `INITIAL_ENTERPRISE_DATA`).
5. Configurar `SUPABASE_SERVICE_ROLE_KEY` e migrar `useSupabase` para `true` no servidor.
6. Definir roles e permissões de usuários/empresas existentes em `empresa_usuario`.

**Critérios de conclusão — módulo organizacoes/empresas**:
- [ ] Tabela `empresas` criada; `nome`, `codigo` (unique), `cnpj`, `plano`, `status` preenchidos no seed.
- [ ] `departamentos.empresa_id` e `perfis_empresariais.empresa_id` populados sem perda de dados.
- [ ] Índices `idx_departamentos_empresa`, `idx_perfis_empresa` existentes.

**Critérios de conclusão — módulo equipes/departamentos**:
- [ ] Hierarquia `departamentos.pai_id` funcional (departamento raiz + filhos).
- [ ] Cada departamento vinculado a exatamente uma empresa (`empresa_id` NOT NULL após seed).
- [ ] Consulta de departamentos por empresa retorna apenas dados da empresa (isolamento).

**Critérios de conclusão — módulo empresa_usuario (RBAC)**:
- [ ] Tabela `empresa_usuario` com RLS ativo; política `Isolamento por empresa` aplicada.
- [ ] Roles `ADMIN/MANAGER/OPERATOR/VIEWER` funcionando; `permissions` jsonb gravável.
- [ ] RLS anterior `using (true)` substituído nas tabelas sensíveis.
- [ ] Usuários existentes mapeados para empresas com role definido.

**Gate de saída Fase 1**: `supabase db reset` aplica 001+002+011 sem erro; `useSupabase = true`; lint/typecheck passando; RLS isolando por empresa (teste de tentativa de acesso cross-empresa retorna vazio).

---

### 🟡 FASE 2 — Agentes com Lifecycle (Semanas 5–8)

**Módulo**: agentes com lifecycle (`agentes_runtime`, `agent_lifecycle_events`)

**Por que**: é o coração operacional da plataforma. Agentes são a unidade que executa trabalho. Valor de negócio alto: habilita provisionamento, ativação, pausa e término de agentes via Hermes, que é o diferencial competitivo do TokenizAi.

**Dependências técnicas**: Fase 1 concluída (empresas/departamentos para escopo; `agentes_runtime.departamento_id` referencia departamentos). Migration `003` pronta.

**Atividades**:
1. Aplicar `003_add_agent_lifecycle.sql` (`agentes_runtime`, `agent_lifecycle_events`, índices).
2. Implementar endpoints de agente/runtime com ponte Hermes (`trigger_hermes`): create → `profile create <slug> --no-skills`; pause/resume/terminate → CLI correspondente; registrar sucesso/erro em `agent_lifecycle_events`.
3. Exibir `life_cycle_state` (CREATED/ACTIVE/PAUSED/TERMINATED/ERROR) e `last_heartbeat_at` no frontend (AgentsPage).
4. Implementar `appendAuditFn` ativo para mutações de agente (grava em `audit_log`).
5. Testar com e sem CLI Hermes disponível (degradação graciosa; estado interno consistente).

**Critérios de conclusão — módulo agentes com lifecycle**:
- [ ] Tabelas `agentes_runtime` e `agent_lifecycle_events` aplicadas; índices existentes.
- [ ] Endpoint `POST /api/agentes-runtime` com `trigger_hermes: true` dispara CLI; sucesso/erro registrado em `agent_lifecycle_events`.
- [ ] `PATCH /api/agentes-runtime/:id` com `trigger_hermes` altera `life_cycle_state` e registra evento.
- [ ] `life_cycle_state` exibido na AgentsPage; `last_heartbeat_at` populado.
- [ ] `appendAuditFn` registrando mutações de agente em `audit_log`.
- [ ] Sem CLI Hermes: operação gracefull; `hermes.configured` reflete realidade (não hardcode `true`).
- [ ] `GET /api/health` não mente sobre estado do sistema.

**Gate de saída Fase 2**: agente provisionado via API aparece em `agentes_runtime` com `status` e `life_cycle_state` coerentes; pausa/retomada refletem no banco; teste cross-empresa não vê agentes de outra empresa.

---

### 🟡 FASE 3 — Execução de Trabalho (Semanas 9–14)

**Módulos**: projetos, tarefas hierarquicas, execucoes com heartbeat

**Por que**: entrega o valor central — trabalho sendo executado e rastreado. Projetos já existem no schema 001; tarefas hierárquicas permitem decomposição de trabalho; execuções com heartbeat dão visibilidade operacional e controle de custo. Valor de negócio alto: é o motivo de existir da plataforma.

**Dependências técnicas**: Fase 2 concluída (agentes_runtime para `assigned_agent` e `agent_id`). Migrations `005` e `006` prontas.

**Atividades**:
1. Aplicar `005_add_task_hierarchy.sql` (`task_hierarchy` parent/child, `assigned_agent`, progresso, prazo; estende `tasks` com progress/deadline).
2. Aplicar `006_add_executions.sql` (`executions` com `hermes_execution_id`, status, `heartbeat_at`, `cost_cents`, logs).
3. Endpoints: criar tarefa (com parent opcional), listar hierarquia, atribuir agente, criar execução (`QUEUED` → `RUNNING`), heartbeat (`POST /api/execucoes/:id/heartbeat`), cancelar execução.
4. Preencher drawers da TasksPage (`taskDetail` do store, `childTasks` populados) e AgentsPage (lookup `agentes_runtime` + `HermesBotDto`).
5. Preservar estado na navegação (`sessionStorage`, `taskInitialId`/`chatInitialRef`).
6. Conectar `parseCronList` real (não stub `[]`) à tabela de rotinas quando a Fase 4 estiver ativa — placeholder aqui.

**Critérios de conclusão — módulo projetos**:
- [ ] Tabela `projects` (schema 001) exposta via API (listar, criar, associar empresa).
- [ ] Tarefa vinculada a projeto e empresa (isolamento por `empresa_id`).

**Critérios de conclusão — módulo tarefas hierarquicas**:
- [ ] Tabela `task_hierarchy` aplicada; `parent_task`/`child_task` com self-FK e constraint sem auto-loop.
- [ ] `tasks.progress` (0–100) e `tasks.deadline` populáveis.
- [ ] Tarefa atribuída a agente (`assigned_agent` → `agentes_runtime(id)`).
- [ ] Consulta de subtarefas por tarefa pai funciona; progresso agregado.

**Critérios de conclusão — módulo execucoes com heartbeat**:
- [ ] Tabela `executions` aplicada; `hermes_execution_id` único; `heartbeat_at` atualizável.
- [ ] `POST /api/execucoes` gera `hermes_execution_id` localmente; status inicial `QUEUED`.
- [ ] `POST /api/execucoes/:id/heartbeat` atualiza `heartbeat_at`.
- [ ] `POST /api/execucoes/:id/cancel` → `status = CANCELLED` + evento + aviso ao usuário.
- [ ] `cost_cents` e `currency` (BRL) rastreados por execução.

**Gate de saída Fase 3**: criar tarefa → atribuir agente → criar execução → receber heartbeat → cancelar, tudo com estado coerente no banco e visível na UI (drawers populados). Teste cross-empresa isolado.

---

### 🔴 FASE 4 — Governança e Controle (Semanas 15–20)

**Módulos**: aprovacoes, rotinas, orcamentos, auditoria

**Por que**: controle operacional e compliance. Aprovações gateiam ações sensíveis; rotinas automatizam disparos recorrentes; orçamentos limitam custos; auditoria dá trilha imutável para SOC 2 / ISO 27001. Valor de negócio médio-alto: exigência de clientes enterprise e controle de custos de LLM/infra.

**Dependências técnicas**: Fase 3 concluída (tarefas e execuções como alvo de aprovação/rotina; empresas para escopo de orçamento/auditoria). Migrações `007`, `008` (conectores — veja Fase 5), `009`, `010` prontas. `010_add_audit_log.sql` depende de `empresas` (`company_id`).

**Atividades**:
1. Aplicar `007_add_routines.sql` (`routines` com `trigger_type enum`).
2. Aplicar `009_add_budgets.sql` (`budgets` com `amount_cents`, `spent_cents`, `alert_threshold_pct`).
3. Aplicar `010_add_audit_log.sql` (`audit_log` estruturado, append-only).
4. Implementar endpoint de aprovações (criar, votar, aprovar/rejeitar, expiração) sobre tarefas/agentes/orçamentos.
5. Implementar `listAgentActionsAudit` endpoint (listado na matriz, ausente hoje).
6. Corrigir `budgetMonthlyCents` para dado real ou remover display; adicionar `dataQuality` ao DTO.
7. Conectar `appendAuditFn` ativo em todas as mutações sensíveis (agentes, tarefas, execuções, orçamentos, aprovações).
8. Implementar `/api/connectores` (veja Fase 5) — ou deixar para Fase 5; aqui focar em aprovacoes/rotinas/orcamentos/auditoria.

**Critérios de conclusão — módulo aprovacoes**:
- [ ] Endpoint de criação de solicitação de aprovação (requester, ação, resource, required_approvers, expires_at).
- [ ] Fluxo aprovar/rejeitar com `decided_by`, `decided_at`, `decision_reason`.
- [ ] Expiração automática de aprovações pendentes.

**Critérios de conclusão — módulo rotinas**:
- [ ] Tabela `routines` com `trigger_type` (cron/event/webhook) populável.
- [ ] `parseCronList` real retornando dados (não `[]`); rotinas vinculadas a tarefas/agentes.
- [ ] Disparo de rotina cria execução/tarefa conforme definido.

**Critérios de conclusão — módulo orcamentos**:
- [ ] Tabela `budgets` com `amount_cents`, `spent_cents`, `alert_threshold_pct`.
- [ ] `budgetMonthlyCents` com dado real; `dataQuality` no DTO.
- [ ] Alerta quando gasto ultrapassa threshold; opção de bloquear (enforcement).

**Critérios de conclusão — módulo auditoria**:
- [ ] Tabela `audit_log` aplicada; `company_id`, `actor_type/actor_id`, `action`, `resource_type/resource_id`, `before_state`/`after_state`.
- [ ] `appendAuditFn` ativo registrando mutações (não `unused`).
- [ ] `listAgentActionsAudit` endpoint funcional.
- [ ] Trilha imutável (append-only) para SOC 2 / ISO 27001.

**Gate de saída Fase 4**: ação sensível (ex: orçamento acima do threshold) gera aprovação → aprovação registrada em audit_log → rotina dispara tarefa → execução rastreada; tudo com isolamento por empresa.

---

### 🔵 FASE 5 — Integrações e Conectores (Semanas 21–24)

**Módulo**: conectores

**Por que**: expande a plataforma para ferramentas externas. Valor de negócio médio: depende de adoção de clientes; menor prioridade que governança porque o núcleo de execução já funciona sem conectores.

**Dependências técnicas**: Fase 1 (empresas para escopo de conector). Migration `008_add_connectors.sql` pronta.

**Atividades**:
1. Aplicar `008_add_connectors.sql` (`connectors` table + endpoint).
2. Endpoint `/api/connectores` (listar, criar, testar conexão).
3. Catálogo mínimo de conectores populado (ex: 3 conectores de uso comum).
4. Vincular conector a empresa (isolamento).

**Critérios de conclusão — módulo conectores**:
- [ ] Tabela `connectors` aplicada; endpoint `/api/connectores` funcional (200/201).
- [ ] Catálogo de conectores populado; teste de conexão returns resultado real (não mock).
- [ ] Conector vinculado a empresa; isolamento cross-empresa respeitado.

**Gate de saída Fase 5**: conector criado, testado com sucesso, visível apenas para usuários da empresa proprietária.

---

### 🟣 FASE 6 — UI (Semanas 25–30)

**Módulo**: UI (frontend para todos os módulos acima)

**Por que**: é a camada de acesso do usuário. Valor de negócio alto para adoção, mas depende de todas as APIs estarem prontas (não faz sentido construir UI antes do backend).

**Dependências técnicas**: Fases 1–5 concluídas (endpoints por módulo). Sistema de design em `21-SISTEMA-DESIGN-PAPERCLIP-TOKENIZAI.md` (planejado).

**Atividades**:
1. Corrigir toasts: `console.log` → componente `Toast` com `role="alert"`, `aria-live="polite"`; remover warnings C3.
2. Popular drawers: TasksPage (`taskDetail`, `childTasks`), AgentsPage (`agentes_runtime` lookup, `life_cycle_state`).
3. Preservar estado na navegação (`sessionStorage`, `taskInitialId`/`chatInitialRef`, `beforeUnload`).
4. Acessibilidade: `<tr role="row">`, ícones com `aria-label` descritivo, `SlideDrawer` com `useFocusTrap` (Tab/Shift+Tab, Escape).
5. Testes de acessibilidade automatizados (jest-axe) em páginas críticas (TasksPage, AgentsPage, Dashboard).

**Critérios de conclusão — módulo UI**:
- [ ] Toasts visíveis com `role="alert"` + `aria-live="polite"`; C3 warnings removidos.
- [ ] Drawers populados em TasksPage e AgentsPage; dado fluindo do store/backend.
- [ ] Estado preservado em 5+ transições de rota sem perda de dado.
- [ ] Acessibilidade: axe passa em páginas críticas; `aria-label` em todos ícones interativos.
- [ ] Telas funcionais para: empresas, departamentos, agentes, tarefas, execuções, aprovações, rotinas, orçamentos, conectores, auditoria.

**Gate de saída Fase 6**: usuário consegue executar fluxo completo end-to-end pela UI (criar empresa → departamento → agente → tarefa → execução → aprovação → rotina → orçamento → auditoria) com acessibilidade AA.

---

## 7. Cronograma Estimado (Resumo)

| Fase | Módulos | Semanas | Dependência de entrada | Gate de saída |
|------|---------|---------|------------------------|---------------|
| 1 | empresas, departamentos, RBAC | 1–4 | 001 aplicado | RLS por empresa; `useSupabase=true` |
| 2 | agentes com lifecycle | 5–8 | Fase 1 | Agente provisionado via Hermes; `life_cycle_state` |
| 3 | projetos, tarefas hierárquicas, execuções/heartbeat | 9–14 | Fase 2 | Tarefa → agente → execução → heartbeat → cancel |
| 4 | aprovacoes, rotinas, orcamentos, auditoria | 15–20 | Fase 3 | Aprovação + audit_log + rotina + orçamento |
| 5 | conectores | 21–24 | Fase 1 | Conector testado por empresa |
| 6 | UI | 25–30 | Fases 1–5 | Fluxo E2E pela UI; WCAG 2.1 AA |

**Total estimado: ~30 semanas.** Fases sequenciais; Fase 1 é pré-requisito de todas as seguintes.

---

## 8. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Migrações 002–011 não aplicadas em banco | Alta | Alta | Aplicar em staging primeiro; `supabase db reset`; seed idempotente |
| Testes vitest travam (CLI Hermes real sem timeout) | Alta | Alta | Isolar testes de integração do hermes; timeout de processo; mock CLI em CI |
| `useSupabase` não `true` em produção | Média | Alta | Migração Fase 1; variável de ambiente `SUPABASE_SERVICE_ROLE_KEY` configurada |
| Alvo de deploy divergente (Vercel vs Cloudflare Pages) | Média | Média | Unificar `vercel.json`/`wrangler.toml`/CI antes da Fase 6 |
| Sem CLI Hermes em produção | Média | Média | Degradação graciosa; estado interno consistente; `hermes.configured` real |
| Scope creep mid-sprint | Média | Alta | Documentar todo change request; aceitar/adiedar/rejeitar formalmente (regra PM #8) |

---

## 9. Plano de Lançamento e Rollback

| Fase | Público | Gate de sucesso | Critério de rollback |
|------|---------|-----------------|----------------------|
| 1 | Internal alpha (time + 5 design partners) | Sem P0 bugs; isolamento por empresa funcionando | RLS vazando dados cross-empresa → revert feature flag |
| 2 | Closed beta (50 clientes opted-in) | <5% erro na criação/pausa de agentes | Erro >5% ou heartbeat falhando >10% → desabilitar provisionamento Hermes |
| 3 | GA 20% → 100% (2 semanas) | Execuções com heartbeat; custo rastreado | Erro de execução >5% → pausar novas execuções |
| 4 | GA | Aprovações e auditoria operacionais | Falha de audit_log → bloquear mutações sensíveis |
| 5–6 | GA | UI completa e acessível | Bugs P0 na UI → rollback da release frontend |

**Rollback owner**: Eng Lead — página via canal de incidentes definido. Comunicação de rollback: notificar stakeholders e CS/Support com template pré-aprovado.

---

## 10. Referências

- [EVIDENCIADO] `supabase/migrations/002_add_organizational_model.sql` — empresas, departamentos, `empresa_id`
- [EVIDENCIADO] `supabase/migrations/003_add_agent_lifecycle.sql` — agentes_runtime, agent_lifecycle_events
- [EVIDENCIADO] `supabase/migrations/005_add_task_hierarchy.sql` — tarefas hierárquicas
- [EVIDENCIADO] `supabase/migrations/006_add_executions.sql` — execuções com heartbeat e custo
- [EVIDENCIADO] `supabase/migrations/011_add_empresa_usuario.sql` — RBAC por empresa
- [EVIDENCIADO] `documentação institucional/06-MODELO-DE-DOMINIO.md` — entidades de domínio (organização, agentes, tarefas, execução, orçamento, auditoria)
- [EVIDENCIADO] `documentação institucional/00-INDICE-E-GOVERNANCA.md` — regras documentais, regra permanente de execução das fases
- [EVIDENCIADO] `ROADMAP_IMPLEMENTACAO_CONTROL_PLANE.md` — fases 1–5 do Control Plane (referência)
- [PLANEJADO] `documentação institucional/21-SISTEMA-DESIGN-PAPERCLIP-TOKENIZAI.md` — sistema de design para a Fase 6 (UI)
- [PLANEJADO] Este documento (`25-ROADMAP-INCORPORACAO-MODULOS.md`)

---

*Este documento é a fonte canônica do roadmap de incorporação de módulos. Alterações apenas via PR revisado ou autorização direta do Founder (Netto Farias).*
