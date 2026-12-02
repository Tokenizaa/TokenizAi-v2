-- ============================================================================
-- TokenizAi V2 — Migration 012: Domínio de Projetos (Fontes, Auditorias, Equipes, Planos)
-- ============================================================================
-- Estende o domínio empresarial de `projetos` para suportar importação de
-- repositórios (GitHub e locais), pré-auditoria multidisciplinar, relatórios
-- técnicos, formação de equipes e planos de execução.
--
-- Preserva a identidade empresarial de `projetos` sem misturar metadados de
-- repositório com dados de gestão. Um projeto pode ter vários repositórios
-- vinculados (project_sources) e um repositório pode ser componente de
-- vários projetos.
--
-- Idempotente: seguro para reexecução em banco já parcialmente migrado.
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------
-- Campos adicionais em `projetos` (metadados de domínio técnico)
-- ------------------------------------------------------------
alter table projetos
  add column if not exists project_type text check (project_type in ('software', 'operacional', 'estrategico', 'concepcao', 'outro')),
  add column if not exists audit_state text not null default 'nao_iniciado' check (audit_state in ('nao_iniciado', 'importando', 'importado', 'aguardando_auditoria', 'em_auditoria', 'consolidando', 'aguardando_avaliacao_executiva', 'em_planejamento', 'aprovado_execucao', 'em_execucao', 'concluido', 'bloqueado')),
  add column if not exists import_status text not null default 'pendente' check (import_status in ('pendente', 'em_andamento', 'concluido', 'falhou')),
  add column if not exists last_imported_at timestamptz,
  add column if not exists executive_summary text,
  add column if not exists maturity_score integer check (maturity_score >= 0 and maturity_score <= 5),
  add column if not exists detected_technologies text[] default '{}',
  add column if not exists documentation_found text[] default '{}';

-- ------------------------------------------------------------
-- project_sources: origens e repositórios vinculados a projetos
-- ------------------------------------------------------------
create table if not exists project_sources (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  provider text not null check (provider in ('github', 'local', 'manual')),
  source_type text not null check (source_type in ('repository', 'directory', 'snapshot')),
  repository_url text,
  owner text,
  organization text,
  branch text,
  default_branch text,
  commit_sha text,
  commit_message text,
  commit_authored_at timestamptz,
  local_path text,
  detected_languages text[] default '{}',
  detected_frameworks text[] default '{}',
  detected_technologies text[] default '{}',
  structure_summary jsonb default '{}',
  documentation_files text[] default '{}',
  import_status text not null default 'pendente' check (import_status in ('pendente', 'em_andamento', 'concluido', 'falhou')),
  last_imported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_sources_projeto on project_sources(projeto_id);
create index if not exists idx_project_sources_empresa on project_sources(empresa_id);
create index if not exists idx_project_sources_provider on project_sources(provider);
create index if not exists idx_project_sources_commit on project_sources(commit_sha);

-- ------------------------------------------------------------
-- project_imports: histórico de importações e snapshots
-- ------------------------------------------------------------
create table if not exists project_imports (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  project_source_id uuid references project_sources(id) on delete set null,
  empresa_id uuid references empresas(id),
  import_type text not null check (import_type in ('github', 'local', 'manual')),
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'concluido', 'falhou', 'cancelado')),
  started_at timestamptz,
  finished_at timestamptz,
  duration_ms bigint,
  files_scanned integer default 0,
  files_relevant integer default 0,
  secrets_blocked integer default 0,
  commit_sha text,
  branch text,
  snapshot_path text,
  error_message text,
  logs jsonb default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_imports_projeto on project_imports(projeto_id);
create index if not exists idx_project_imports_source on project_imports(project_source_id);
create index if not exists idx_project_imports_status on project_imports(status);
create index if not exists idx_project_imports_empresa on project_imports(empresa_id);

-- ------------------------------------------------------------
-- project_audits: auditorias e seus estados
-- ------------------------------------------------------------
create table if not exists project_audits (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  project_import_id uuid references project_imports(id) on delete set null,
  empresa_id uuid references empresas(id),
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'consolidando', 'concluido', 'falhou', 'bloqueado')),
  started_at timestamptz,
  finished_at timestamptz,
  coordinator_agent_id uuid references agentes_runtime(id),
  overall_maturity integer check (overall_maturity >= 0 and overall_maturity <= 5),
  executive_report text,
  findings_summary jsonb default '{}',
  unresolved_questions text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_audits_projeto on project_audits(projeto_id);
create index if not exists idx_project_audits_import on project_audits(project_import_id);
create index if not exists idx_project_audits_status on project_audits(status);
create index if not exists idx_project_audits_empresa on project_audits(empresa_id);

-- ------------------------------------------------------------
-- project_audit_findings: descobertas, evidências, riscos e recomendações
-- ------------------------------------------------------------
create table if not exists project_audit_findings (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  project_audit_id uuid references project_audits(id) on delete set null,
  empresa_id uuid references empresas(id),
  domain text not null check (domain in (
    'produto_jornada',
    'frontend_ux',
    'backend_regras',
    'dados_isolamento',
    'seguranca_auth',
    'inteligencia_dominio',
    'pagamentos_billing',
    'posicionamento_copy',
    'aquisicao_canais',
    'ip_licencas',
    'privacidade_conformidade',
    'infra_observabilidade',
    'qa_validacao'
  )),
  maturity integer not null default 0 check (maturity >= 0 and maturity <= 5),
  evidence text[] default '{}',
  strengths text[] default '{}',
  problems text[] default '{}',
  risks text[] default '{}',
  pendencies text[] default '{}',
  recommendations text[] default '{}',
  priority text not null default 'P3' check (priority in ('P0', 'P1', 'P2', 'P3')),
  responsible_agent_id uuid references agentes_runtime(id),
  next_action text,
  completion_criteria text,
  verified boolean not null default false,
  verified_by uuid references perfis_empresariais(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_audit_findings_projeto on project_audit_findings(projeto_id);
create index if not exists idx_project_audit_findings_audit on project_audit_findings(project_audit_id);
create index if not exists idx_project_audit_findings_domain on project_audit_findings(domain);
create index if not exists idx_project_audit_findings_priority on project_audit_findings(priority);
create index if not exists idx_project_audit_findings_empresa on project_audit_findings(empresa_id);

-- ------------------------------------------------------------
-- project_team_assignments: equipes e agentes vinculados a projetos
-- ------------------------------------------------------------
create table if not exists project_team_assignments (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  agente_empresarial_id uuid references agentes_empresariais(id),
  agente_runtime_id uuid references agentes_runtime(id),
  papel text not null,
  responsavel boolean not null default false,
  alocado_em timestamptz not null default now(),
  desalocado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_team_assignments_projeto on project_team_assignments(projeto_id);
create index if not exists idx_project_team_assignments_empresa on project_team_assignments(empresa_id);
create index if not exists idx_project_team_assignments_agente on project_team_assignments(agente_empresarial_id);
create index if not exists idx_project_team_assignments_agente_runtime on project_team_assignments(agente_runtime_id);

-- ------------------------------------------------------------
-- project_execution_plans: planos, etapas, prioridades e critérios de conclusão
-- ------------------------------------------------------------
create table if not exists project_execution_plans (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  project_audit_id uuid references project_audits(id) on delete set null,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado', 'em_execucao', 'concluido', 'bloqueado', 'arquivado')),
  title text not null,
  description text,
  strategic_objective text,
  expected_outcome text,
  priority text not null default 'P2' check (priority in ('P0', 'P1', 'P2', 'P3')),
  approver_user_id uuid references perfis_empresariais(id),
  approved_at timestamptz,
  decision_note text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_execution_plans_projeto on project_execution_plans(projeto_id);
create index if not exists idx_project_execution_plans_empresa on project_execution_plans(empresa_id);
create index if not exists idx_project_execution_plans_audit on project_execution_plans(project_audit_id);
create index if not exists idx_project_execution_plans_status on project_execution_plans(status);

-- ------------------------------------------------------------
-- project_execution_plan_steps: etapas dentro de um plano de execução
-- ------------------------------------------------------------
create table if not exists project_execution_plan_steps (
  id uuid primary key default uuid_generate_v4(),
  plan_id uuid not null references project_execution_plans(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'concluido', 'bloqueado', 'cancelado')),
  priority text not null default 'P3' check (priority in ('P0', 'P1', 'P2', 'P3')),
  assignee_agent_id uuid references agentes_runtime(id),
  due_date date,
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  acceptance_criteria text[] default '{}',
  depends_on_step_id uuid references project_execution_plan_steps(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_execution_plan_steps_plan on project_execution_plan_steps(plan_id);
create index if not exists idx_project_execution_plan_steps_status on project_execution_plan_steps(status);
create index if not exists idx_project_execution_plan_steps_assignee on project_execution_plan_steps(assignee_agent_id);

-- ------------------------------------------------------------
-- RLS nas novas tabelas
-- ------------------------------------------------------------
alter table project_sources enable row level security;
alter table project_imports enable row level security;
alter table project_audits enable row level security;
alter table project_audit_findings enable row level security;
alter table project_team_assignments enable row level security;
alter table project_execution_plans enable row level security;
alter table project_execution_plan_steps enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_sources' and policyname = 'Isolamento por empresa - project_sources') then
    create policy "Isolamento por empresa - project_sources" on project_sources
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_imports' and policyname = 'Isolamento por empresa - project_imports') then
    create policy "Isolamento por empresa - project_imports" on project_imports
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_audits' and policyname = 'Isolamento por empresa - project_audits') then
    create policy "Isolamento por empresa - project_audits" on project_audits
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_audit_findings' and policyname = 'Isolamento por empresa - project_audit_findings') then
    create policy "Isolamento por empresa - project_audit_findings" on project_audit_findings
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_team_assignments' and policyname = 'Isolamento por empresa - project_team_assignments') then
    create policy "Isolamento por empresa - project_team_assignments" on project_team_assignments
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_execution_plans' and policyname = 'Isolamento por empresa - project_execution_plans') then
    create policy "Isolamento por empresa - project_execution_plans" on project_execution_plans
      for all to authenticated
      using (
        empresa_id in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_execution_plan_steps' and policyname = 'Isolamento por empresa - project_execution_plan_steps') then
    create policy "Isolamento por empresa - project_execution_plan_steps" on project_execution_plan_steps
      for all to authenticated
      using (
        (select empresa_id from project_execution_plans where id = plan_id) in (
          select empresa_id from empresa_usuario where usuario_id = auth.uid()
        )
        or exists (
          select 1 from perfis_empresariais pe
          where pe.id = auth.uid() and pe.role = 'Diretoria Executiva'
        )
      );
  end if;
end
$$;

-- ------------------------------------------------------------
-- Comentários de documentação
-- ------------------------------------------------------------
comment on table project_sources is 'Origens e repositórios vinculados a projetos (GitHub, local, manual).';
comment on table project_imports is 'Histórico de importações, snapshots e commits analisados.';
comment on table project_audits is 'Auditorias de projetos e seus estados de processamento.';
comment on table project_audit_findings is 'Descobertas, evidências, riscos e recomendações por domínio de auditoria.';
comment on table project_team_assignments is 'Equipes e agentes vinculados a projetos.';
comment on table project_execution_plans is 'Planos de execução vinculados a projetos e auditorias.';
comment on table project_execution_plan_steps is 'Etapas individuais dentro de um plano de execução.';
comment on column projetos.project_type is 'Tipo de projeto: software, operacional, estratégico, concepção ou outro.';
comment on column projetos.audit_state is 'Estado do ciclo de auditoria do projeto.';
comment on column projetos.import_status is 'Estado da última importação de repositório.';
comment on column projetos.detected_technologies is 'Tecnologias detectadas automaticamente na importação.';
comment on column project_audit_findings.maturity is 'Maturidade do domínio (0-5). Níveis 4 e 5 exigem evidência verificável.';
