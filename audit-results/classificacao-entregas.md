# CLASSIFICAÇÃO DE ENTREGAS — MÓDULO PROJETOS (TokenizAi V2)

**Checkpoint preservado:** commit `65855ad` — "feat(projetos): cadastra pilotos DefesaI Saúde e MaisClientes v3.2 com pré-auditoria de 13 domínios"

Este documento classifica cada entrega segundo as 4 categorias da diretriz:
1. **Implementado e comprovado** — código existe, funciona, foi verificado contra evidência real
2. **Implementado, mas ainda não validado** — código existe, mas não foi comprovado contra ambiente real
3. **Parcialmente implementado** — existe parte, falta parte crítica
4. **Planejado, mas não implementado** — só existe no papel/especificação

---

## 1. Implementado e comprovado

| Item | Descrição | Evidência |
|------|-----------|-----------|
| `ProjectRecord` type | Tipo TypeScript com campos estratégicos (strategicObjective, problemToSolve, expectedOutcome, etc.) e metadados técnicos (auditState, importStatus, maturityScore, detectedTechnologies, etc.) | `src/types/platform.ts` linhas 57-95 |
| Rotas API de projetos | POST/PATCH/DELETE `/api/enterprise/projects/:id`, POST `/:id/sources`, `/:id/imports`, `/:id/audits`, `/:id/findings`, `/:id/teams`, `/:id/execution-plans` | `server.ts` linhas 537-1300+ |
| CRUD de fontes/imports/audits/findings/equipes/planos | Métodos completos no `SupabaseRepository` com fallback em memória | `server/supabase/repository.ts` linhas 1031-1379 |
| Migration 012 | Tabelas project_sources, project_imports, project_audits, project_audit_findings, project_team_assignments, project_execution_plans, project_execution_plan_steps + RLS | `supabase/migrations/012_add_project_domain.sql` |
| Migration 013 | Campos estratégicos em `projetos` (strategic_objective, problem_to_solve, etc.) | `supabase/migrations/013_add_project_strategic_fields.sql` |
| Projetos-piloto cadastrados | PRJ-225 (DefesaI Saúde) e PRJ-226 (MaisClientes v3.2) com fontes GitHub, importações e auditorias | `audit-results/findings-PRJ-225.json`, `findings-PRJ-226.json` |
| 26 findings de auditoria | 13 domínios × 2 projetos, com maturidade 0-5, evidências, riscos, prioridades | `audit-results/findings-PRJ-225.json` (maturidade 0.92/5), `findings-PRJ-226.json` (maturidade 2.92/5) |
| Relatórios executivos | Individual por projeto + consolidado | `audit-results/relatorio-executivo-*.md` |
| Especificações de tarefa dos agentes | 8 agentes × 2 projetos, com campos obrigatórios (maturidade, evidências, problemas, riscos, etc.) | `audit-results/prj225-defesai-saude-tarefas.md`, `prj226-maisclientes-tarefas.md` |
| Resultado real de agente (database-optimizer) | subagent_id: hermes-subagent-database-optimizer-prj225, análise detalhada do commit d1bfd7e1 | `audit-results/database-optimizer-prj225-defesai-saude.md` |

---

## 2. Implementado, mas ainda não validado

| Item | Descrição | Por que não validado |
|------|-----------|---------------------|
| Persistência Supabase | `SupabaseRepository` suporta Supabase via `getSupabaseAdmin()`, mas `supabaseConfigured` é false porque as chaves no `.env` são placeholders (`eyJhbG...YG60`, `eyJhbG...x-g0`) | Dados gravados vão apenas para `mem` (estado em memória). Nunca foi testado contra um Supabase real. |
| `projectDomainService` | Instância criada com `new SupabaseRepository({} as any)` — estado vazio, sem dados iniciais | Não foi testado com estado real da empresa. |
| Delegação de agentes Agency | `agency_agents_delegate` funciona quando chamado diretamente, mas o wrapper `tool_call` está quebrado nesta sessão | Apenas 1 de 16 delegações planejadas teve saída real (database-optimizer). As outras 15 não foram executadas. |

---

## 3. Parcialmente implementado

| Item | O que existe | O que falta |
|------|-------------|-------------|
| `server/services/project-domain.ts` | Classe `ProjectDomainService` completa (691 linhas) com todos os métodos de domínio | Não está importada/usada pelo `server.ts` (que usa `projectDomainService` importado diretamente). Arquivo está **untracked** (não está no git). |
| `server/services/github-import.ts` | Serviço de importação GitHub (402 linhas) com `importGitHubRepository()`, `listGitHubRepositories()`, etc. | Não está integrado ao `server.ts`. Arquivo **untracked**. |
| Migrações 012/013 | Arquivos SQL existem no disco | **Untracked** (não estão no git). Nunca aplicadas a um Supabase real (chaves são placeholders). |
| Knowledge persistence across restart | Código suporta Supabase, mas não configurado | Não testado após reinicialização — dados só em memória. |

---

## 4. Planejado, mas não implementado

| Item | Descrição | Justificativa |
|------|-----------|---------------|
| Modelo de conhecimento do projeto | Entidades para representar identidade, objetivos, produto, jornada, funcionalidades, repositórios, arquitetura, bancos, infraestrutura, integrações, auth, documentação, estado operacional | A diretriz atual solicita exatamente isso — extrair dos pilotos um modelo que funcione para diferentes tipos de projeto |
| Representação de múltiplos repositórios por projeto | `project_sources` existe, mas sem lógica de agrupamento por produto/componente | Não implementado no código |
| Representação de serviços/componentes independentes | Não existe entidade específica | Não implementado |
| Mapeamento de bancos e fontes de dados | `project_sources` tem detected_languages/technologies mas sem esquema de banco detalhado | Não implementado |
| Equipe e agentes vinculados a projetos | `project_team_assignments` existe no SQL, mas `projectDomainService.createProjectTeamAssignment` não é exposto via rota API em `server.ts` | Não implementado nas rotas |
| Plano de execução vinculado a auditoria | `project_execution_plans` existe no SQL, mas rotas API incompletas | Não implementado nas rotas |
| Histórico de evolução do conhecimento | `decision_history` em ProjectRecord, mas sem mecanismo estruturado de atualização | Não implementado |
| Distinção documento vs. comportamento comprovado | Findings têm campo `evidence`, mas não há campo para "verificado/comprovado operacionalmente" | Não implementado |

---

## 5. Problemas críticos identificados

### P0 — Supabase não está realmente configurado
As chaves no `.env` são placeholders truncados (`eyJhbG...YG60`, `eyJhbG...x-g0`). `supabaseConfigured = false` → todo dado é apenas em memória. **Nenhum registro criado está persistido em Supabase real.** Após reinicialização do servidor, todos os dados são perdidos.

### P0 — Identidade divergente do DefesaI Saúde
O app está em https://saude.defesai.com.br/ (plataforma de saúde), mas os repositórios `DefesaI-Saude-app` e `Defesai-Saude` retornam 404 na org Tokenizaa. O único repositório público relacionado é `DefesaAi_new` (commit d1bfd7e1), que é um **gateway de pagamento (PagBank/GGPIXAPI)**, não um sistema de saúde. Isso compromete a representação técnica do projeto PRJ-225.

### P1 — Arquivos de infraestrutura não estão no git
`server/services/project-domain.ts`, `server/services/github-import.ts`, `supabase/migrations/012_add_project_domain.sql`, `supabase/migrations/013_add_project_strategic_fields.sql` estão **untracked**. Não fazem parte do commit 65855ad.

---

## 6. Conclusão da classificação

O commit 65855ad estabelece a base do módulo Projetos (tipos, rotas API, migrações, pilotos cadastrados, findings). Entretanto:

- **Persistência real não foi validada** (Supabase não configurado)
- **Delegação de agentes está bloqueada** (tool_call quebrado)
- **Arquivos de infraestrutura não estão commitados**
- **O modelo de conhecimento ainda não foi extraído dos pilotos**

A próxima fase (conforme a diretriz) é: investigar profundamente ambos os pilotos, extrair um modelo de conhecimento que funcione para diferentes tipos de projeto, e evoluir o módulo Projetos para implementar esse modelo.
