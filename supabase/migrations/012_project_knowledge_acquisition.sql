-- TokenizAi V2 — Migration 012: persistent project knowledge.
-- Knowledge acquisition is a first-class domain; audit findings are separate.
create table if not exists project_sources (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_type text not null check (source_type in ('github','local','archive','git')),
  source_uri text not null,
  repository_full_name text,
  default_branch text,
  selected_ref text,
  last_seen_commit_sha text,
  source_metadata jsonb not null default '{}',
  status text not null default 'active' check (status in ('active','inactive','unavailable','error')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, source_uri)
);
create index if not exists idx_project_sources_project on project_sources(project_id);
create unique index if not exists idx_project_sources_one_primary on project_sources(project_id) where is_primary;

create table if not exists project_import_runs (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_id uuid references project_sources(id) on delete set null,
  trigger_type text not null default 'manual' check (trigger_type in ('manual','initial_import','commit_sync','scheduled','webhook')),
  phase text not null default 'discovery' check (phase in ('discovery','inventory','knowledge_build','knowledge_refresh','audit','completed')),
  status text not null default 'queued' check (status in ('queued','running','completed','partial','failed','cancelled')),
  source_ref text,
  commit_sha text,
  started_at timestamptz,
  finished_at timestamptz,
  summary text,
  metrics jsonb not null default '{}',
  error_details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_project_import_runs_project on project_import_runs(project_id, created_at desc);
create index if not exists idx_project_import_runs_status on project_import_runs(status);

create table if not exists project_source_files (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_id uuid not null references project_sources(id) on delete cascade,
  import_run_id uuid references project_import_runs(id) on delete set null,
  file_path text not null,
  blob_sha text,
  language text,
  file_kind text,
  size_bytes bigint,
  parse_status text not null default 'pending' check (parse_status in ('pending','parsed','unsupported','error','skipped')),
  parse_summary text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(source_id, file_path)
);
create index if not exists idx_project_source_files_project on project_source_files(project_id);
create index if not exists idx_project_source_files_run on project_source_files(import_run_id);

create table if not exists project_knowledge_items (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_id uuid references project_sources(id) on delete set null,
  import_run_id uuid references project_import_runs(id) on delete set null,
  item_type text not null check (item_type in ('purpose','domain','repository','module','component','service','database','table','column','api','endpoint','integration','infrastructure','deployment','dependency','auth_flow','business_flow','architecture_decision','environment','other')),
  stable_key text not null,
  name text not null,
  description text,
  parent_item_id uuid references project_knowledge_items(id) on delete set null,
  lifecycle_status text not null default 'current' check (lifecycle_status in ('current','superseded','unverified','removed')),
  confidence numeric(4,3) check (confidence >= 0 and confidence <= 1),
  facts jsonb not null default '{}',
  evidence jsonb not null default '[]',
  first_seen_at timestamptz not null default now(),
  last_verified_at timestamptz,
  superseded_by uuid references project_knowledge_items(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, item_type, stable_key)
);
create index if not exists idx_project_knowledge_project on project_knowledge_items(project_id, item_type);
create index if not exists idx_project_knowledge_parent on project_knowledge_items(parent_item_id);
create index if not exists idx_project_knowledge_facts on project_knowledge_items using gin(facts);

create table if not exists project_knowledge_edges (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  from_item_id uuid not null references project_knowledge_items(id) on delete cascade,
  to_item_id uuid not null references project_knowledge_items(id) on delete cascade,
  relation_type text not null,
  description text,
  confidence numeric(4,3) check (confidence >= 0 and confidence <= 1),
  evidence jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique(from_item_id, to_item_id, relation_type),
  check(from_item_id <> to_item_id)
);
create index if not exists idx_project_knowledge_edges_project on project_knowledge_edges(project_id);
create index if not exists idx_project_knowledge_edges_from on project_knowledge_edges(from_item_id);
create index if not exists idx_project_knowledge_edges_to on project_knowledge_edges(to_item_id);

create table if not exists project_knowledge_snapshots (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_id uuid references project_sources(id) on delete set null,
  import_run_id uuid references project_import_runs(id) on delete set null,
  source_ref text,
  commit_sha text,
  version integer not null,
  executive_summary text,
  architecture_summary text,
  coverage jsonb not null default '{}',
  knowledge_item_count integer not null default 0,
  relationship_count integer not null default 0,
  generated_at timestamptz not null default now(),
  unique(project_id, source_id, version)
);
create index if not exists idx_project_knowledge_snapshots_project on project_knowledge_snapshots(project_id, generated_at desc);

-- Audit findings are deliberately independent from architectural knowledge.
create table if not exists project_audit_findings (
  id uuid primary key default uuid_generate_v4(),
  project_id text not null references projetos(id) on delete cascade,
  source_id uuid references project_sources(id) on delete set null,
  import_run_id uuid references project_import_runs(id) on delete set null,
  finding_key text not null,
  title text not null,
  description text,
  severity text check (severity in ('critical','high','medium','low','info')),
  status text not null default 'open' check (status in ('open','accepted','resolved','false_positive','deferred')),
  evidence jsonb not null default '[]',
  recommendation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, finding_key)
);
create index if not exists idx_project_audit_findings_project on project_audit_findings(project_id, status, severity);

alter table project_sources enable row level security;
alter table project_import_runs enable row level security;
alter table project_source_files enable row level security;
alter table project_knowledge_items enable row level security;
alter table project_knowledge_edges enable row level security;
alter table project_knowledge_snapshots enable row level security;
alter table project_audit_findings enable row level security;

comment on table project_sources is 'One project may have multiple GitHub, local, archive or Git sources.';
comment on table project_import_runs is 'Traceable discovery and knowledge acquisition runs; audit is a secondary phase.';
comment on table project_source_files is 'File inventory and parsing evidence for each project source.';
comment on table project_knowledge_items is 'Durable structured architectural and domain memory, separate from audit findings.';
comment on table project_knowledge_edges is 'Evidence-backed relationships among project knowledge items.';
comment on table project_knowledge_snapshots is 'Versioned project understanding tied to a source ref or commit.';
comment on table project_audit_findings is 'Optional audit results, stored separately from project knowledge.';
