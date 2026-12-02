-- ============================================================================
-- TokenizAi V2 — Migration 014: Modelo de Conhecimento do Projeto
-- ============================================================================
-- Adiciona tabelas para representar componentes, bancos de dados,
-- infraestrutura e integrações externas de projetos, extraídas do
-- aprendizado dos pilotos DefesaI Saúde e MaisClientes v3.2.
-- Idempotente: seguro para reexecução.
-- ============================================================================

-- ------------------------------------------------------------
-- project_components: componentes independentes de um projeto
-- (frontend, backend, API, extensão, worker, scraper, etc.)
-- ------------------------------------------------------------
create table if not exists project_components (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  nome text not null,
  tipo text not null check (tipo in ('frontend','backend','api','extension','worker','scraper','database','mobile','desktop','outro')),
  descricao text,
  responsabilidade text,
  tecnologias text[] default '{}',
  frameworks text[] default '{}',
  caminho_codigo text,
  repositorio_id uuid references project_sources(id) on delete set null,
  endereco_publico text,
  estado_operacional text not null default 'desconhecido' check (estado_operacional in ('desconhecido','nao_verificado','implementado','testado','operacional','depreciado')),
  ultima_analise_em timestamptz,
  analisado_por text,
  evidencia text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_components_projeto on project_components(projeto_id);
create index if not exists idx_project_components_tipo on project_components(tipo);
create index if not exists idx_project_components_empresa on project_components(empresa_id);

-- ------------------------------------------------------------
-- project_databases: bancos de dados e fontes de persistência
-- próprios do projeto (separados do banco da TokenizAi)
-- ------------------------------------------------------------
create table if not exists project_databases (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  nome text not null,
  tipo text not null check (tipo in ('supabase','postgresql','mysql','mongodb','d1','kv','durable_objects','outro','nao_informado')),
  provedor text,
  url text,
  ambiente text not null default 'nao_informado' check (ambiente in ('desenvolvimento','homologacao','producao','nao_informado')),
  schema_nome text,
  tabelas jsonb default '[]',
  migrations jsonb default '[]',
  rls_habilitada boolean not null default false,
  acesso_restrito boolean not null default true,
  contem_dados_sensiveis boolean not null default false,
  dados_sinteticos_apenas boolean not null default true,
  ultima_analise_em timestamptz,
  analisado_por text,
  evidencia text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_databases_projeto on project_databases(projeto_id);
create index if not exists idx_project_databases_tipo on project_databases(tipo);
create index if not exists idx_project_databases_empresa on project_databases(empresa_id);

-- ------------------------------------------------------------
-- project_infrastructure: hospedagem e deploy do projeto
-- ------------------------------------------------------------
create table if not exists project_infrastructure (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  nome text not null,
  tipo text not null check (tipo in ('vercel','cloudflare_workers','aws','azure','gcp','docker','kubernetes','local','outro','nao_informado')),
  provedor text,
  ambiente text not null default 'nao_informado' check (ambiente in ('desenvolvimento','homologacao','producao','nao_informado')),
  url_publica text,
  configuracao_arquivo text,
  variaveis_ambiente text[] default '{}',
  secrets_configurados text[] default '{}',
  ci_cd text[] default '{}',
  ultimo_deploy timestamptz,
  versao_atual text,
  estado_operacional text not null default 'desconhecido' check (estado_operacional in ('desconhecido','nao_verificado','implementado','testado','operacional','indisponível')),
  analisado_por text,
  evidencia text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_infrastructure_projeto on project_infrastructure(projeto_id);
create index if not exists idx_project_infrastructure_tipo on project_infrastructure(tipo);
create index if not exists idx_project_infrastructure_empresa on project_infrastructure(empresa_id);

-- ------------------------------------------------------------
-- project_integrations: APIs, provedores e serviços externos
-- ------------------------------------------------------------
create table if not exists project_integrations (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid not null references projetos(id) on delete cascade,
  empresa_id uuid references empresas(id),
  nome text not null,
  tipo text not null check (tipo in ('pagamento','autenticacao','scraping','armazenamento','notificacao','analise','outro','nao_informado')),
  provedor text,
  descricao text,
  endpoint_url text,
  autenticacao text not null default 'nao_informado' check (autenticacao in ('chave_api','jwt','oauth','nenhuma','nao_informado')),
  credencial_exposta_cliente boolean not null default false,
  dados_sensiveis boolean not null default false,
  webhook_configurado boolean not null default false,
  webhook_assinado boolean not null default false,
  estado_operacional text not null default 'desconhecido' check (estado_operacional in ('desconhecido','nao_verificado','implementado','testado','operacional','falha')),
  ultima_analise_em timestamptz,
  analisado_por text,
  evidencia text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_integrations_projeto on project_integrations(projeto_id);
create index if not exists idx_project_integrations_tipo on project_integrations(tipo);
create index if not exists idx_project_integrations_empresa on project_integrations(empresa_id);

-- ------------------------------------------------------------
-- RLS nas novas tabelas (isolamento por empresa)
-- ------------------------------------------------------------
alter table project_components enable row level security;
alter table project_databases enable row level security;
alter table project_infrastructure enable row level security;
alter table project_integrations enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'project_components' and policyname = 'Isolamento por empresa - project_components') then
    create policy "Isolamento por empresa - project_components" on project_components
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
  if not exists (select 1 from pg_policies where tablename = 'project_databases' and policyname = 'Isolamento por empresa - project_databases') then
    create policy "Isolamento por empresa - project_databases" on project_databases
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
  if not exists (select 1 from pg_policies where tablename = 'project_infrastructure' and policyname = 'Isolamento por empresa - project_infrastructure') then
    create policy "Isolamento por empresa - project_infrastructure" on project_infrastructure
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
  if not exists (select 1 from pg_policies where tablename = 'project_integrations' and policyname = 'Isolamento por empresa - project_integrations') then
    create policy "Isolamento por empresa - project_integrations" on project_integrations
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

-- ------------------------------------------------------------
-- Adicionar campo verificado_operacionalmente em project_audit_findings
-- ------------------------------------------------------------
alter table project_audit_findings
  add column if not exists verificado_operacionalmente boolean not null default false;

comment on table project_components is 'Componentes independentes de um projeto (frontend, backend, API, extensão, worker, etc.).';
comment on table project_databases is 'Bancos de dados e fontes de persistência próprios do projeto (separados do banco da TokenizAi).';
comment on table project_infrastructure is 'Hospedagem e deploy do projeto (Vercel, Cloudflare Workers, AWS, etc.).';
comment on table project_integrations is 'APIs, provedores e serviços externos usados pelo projeto.';
comment on column project_audit_findings.verificado_operacionalmente is 'Indica se a funcionalidade foi comprovada como funcionando operacionalmente, não apenas documentada.';
