-- ============================================================================
-- TokenizAi V2 — MIGRAÇÕES PENDENTES (003-agente_lifecycle_events + 008-connectores)
-- ============================================================================
-- Aplique este script no SQL Editor do painel Supabase do projeto
-- https://app.supabase.com/project/udeglcdloehagljrrukj
-- ============================================================================

-- ------------------------------------------------------------
-- Migration 003 (parte): agent_lifecycle_events
-- ------------------------------------------------------------
create table if not exists agent_lifecycle_events (
  id uuid primary key default uuid_generate_v4(),
  agent_id uuid references agentes_runtime(id) on delete cascade,
  event_type text not null check (event_type in ('HIRE', 'CONFIGURE', 'PAUSE', 'RESUME', 'TERMINATE')),
  timestamp timestamptz not null default now(),
  payload jsonb default '{}',
  hermes_response jsonb default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_agent_lifecycle_events_agent on agent_lifecycle_events(agent_id);
create index if not exists idx_agent_lifecycle_events_type on agent_lifecycle_events(event_type);
create index if not exists idx_agent_lifecycle_events_ts on agent_lifecycle_events(timestamp);

comment on table agent_lifecycle_events is 'Audit trail de eventos de ciclo de vida de agentes (HIRE, CONFIGURE, PAUSE, RESUME, TERMINATE).';

-- ------------------------------------------------------------
-- Migration 008: conectores
-- ------------------------------------------------------------
create extension if not exists "uuid-ossp";

create table if not exists conectores (
  id uuid primary key default uuid_generate_v4(),
  nome text not null,
  descricao text,
  tipo text not null check (tipo in ('saas', 'api', 'webhook', 'banco_dados', 'email', 'telefone')),
  configuracao jsonb default '{}',
  credenciais_armazenadas boolean not null default false,
  ativo boolean not null default true,
  empresa_id uuid references empresas(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_connectores_tipo on conectores(tipo);
create index if not exists idx_connectores_ativo on conectores(ativo);
create index if not exists idx_connectores_empresa on conectores(empresa_id);

comment on table conectores is 'Catalogo de conectores de integracao externa.';
comment on column conectores.credenciais_armazenadas is 'Indica se credenciais estao armazenadas (cofre), nunca expostas em texto plano.';
