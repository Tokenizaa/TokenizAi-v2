-- ============================================================================
-- TokenizAi V2 — Migration 013: Campos Estratégicos em Projetos
-- ============================================================================
-- Adiciona os campos do modelo estratégico empresarial à tabela `projetos`
-- que já existem no TypeScript ProjectRecord mas nao foram criados no banco.
-- Idempotente: seguro para reexecucao.
-- ============================================================================

alter table projetos
  add column if not exists strategic_objective text,
  add column if not exists problem_to_solve text,
  add column if not exists expected_outcome text,
  add column if not exists success_indicators text[] default '{}',
  add column if not exists priority text check (priority in ('Baixa', 'Media', 'Alta', 'Critica')),
  add column if not exists risks_and_dependencies text[] default '{}',
  add column if not exists managing_agent_id text,
  add column if not exists team_agent_ids text[] default '{}',
  add column if not exists strategic_milestones text[] default '{}',
  add column if not exists linked_documents text[] default '{}',
  add column if not exists decision_history text[] default '{}';

comment on column projetos.strategic_objective is 'Objetivo estratégico do projeto.';
comment on column projetos.problem_to_solve is 'Problema que o projeto resolve.';
comment on column projetos.expected_outcome is 'Resultado esperado do projeto.';
comment on column projetos.success_indicators is 'Indicadores de sucesso (KPIs).';
comment on column projetos.priority is 'Prioridade: Baixa, Media, Alta, Critica.';
comment on column projetos.risks_and_dependencies is 'Riscos e dependencias.';
comment on column projetos.managing_agent_id is 'ID do agente gerente (vinculo com agentes_runtime).';
comment on column projetos.team_agent_ids is 'IDs dos agentes da equipe.';
comment on column projetos.strategic_milestones is 'Milestones estrategicos.';
comment on column projetos.linked_documents is 'Documentos vinculados.';
comment on column projetos.decision_history is 'Historico de decisoes.';