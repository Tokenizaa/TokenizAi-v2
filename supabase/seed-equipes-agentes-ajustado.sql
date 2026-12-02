-- ============================================================================
-- Seed: Equipes e Agentes Empresariais (AJUSTADO para execução via SQL Editor)
-- Projeto: udeglcdloehagljrrukj (nettocorp) — Supabase SQL Editor
-- https://app.supabase.com/project/udeglcdloehagljrrukj/sql
-- ============================================================================
-- Observações importantes antes de executar:
-- 1. A tabela `equipes` NÃO existe no banco remoto (migration 001 não aplicada).
--    Este script a cria (idempotente) antes de inserir.
-- 2. A coluna `capabilities` de agentes_empresariais é text[] (PostgreSQL array),
--    não string JSON. Usamos ARRAY[...]::text[].
-- 3. Apenas 1 projeto existe no banco (UUID a1b2c3d4-...). Os IDs proj-01..proj-05
--    só existem no SEED_INICIAL_SUPABASE.sql (não aplicado). Este script atualiza
--    o projeto existente e sinaliza os 4 ausentes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Garantir que a tabela equipes exista (idempotente, espelha migration 001)
-- ----------------------------------------------------------------------------
create table if not exists equipes (
  id text primary key,
  nome text not null,
  descricao text,
  departamento_id text references departamentos(id),
  lider_id text references agentes_empresariais(id),
  integrantes text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_equipes_departamento on equipes(departamento_id);
create index if not exists idx_equipes_lider on equipes(lider_id);

-- ----------------------------------------------------------------------------
-- 1. Agentes Empresariais (tabela: agentes_empresariais)
--    capabilities como text[] (PostgreSQL array), NÃO string JSON
-- ----------------------------------------------------------------------------
INSERT INTO agentes_empresariais (id, nome, slug, divisao, papel, departamento_id, status, capabilities, created_at, updated_at) VALUES
  ('agemp-01', 'Helena Vasconcelos', 'helena-vasconcelos', 'Diretoria Executiva', 'CEO / Diretora Executiva', 'dep-01', 'ativo', ARRAY['governance','strategy','approval','budget oversight'], now(), now()),
  ('agemp-02', 'Rafael Mendes', 'rafael-mendes', 'Engenharia de Software', 'Tech Lead / Gestor Operacional', 'dep-02', 'ativo', ARRAY['software architecture','delivery','code review','devops'], now(), now()),
  ('agemp-03', 'Mariana Costa', 'mariana-costa', 'Operações & SRE', 'Controladoria / Financeiro', 'dep-03', 'ativo', ARRAY['finance','billing','cost control','revenue ops'], now(), now()),
  ('agemp-04', 'Camila Duarte', 'camila-duarte', 'Comercial & Revenue Ops', 'Comercial & CRM', 'dep-04', 'ativo', ARRAY['sales','crm','client success','negotiation'], now(), now())
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  slug = EXCLUDED.slug,
  divisao = EXCLUDED.divisao,
  papel = EXCLUDED.papel,
  departamento_id = EXCLUDED.departamento_id,
  status = EXCLUDED.status,
  capabilities = EXCLUDED.capabilities,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 2. Equipes (tabela: equipes)
--    integrantes como text[] (PostgreSQL array), NÃO string JSON
-- ----------------------------------------------------------------------------
INSERT INTO equipes (id, nome, descricao, departamento_id, lider_id, integrantes, created_at, updated_at) VALUES
  ('eq-01', 'Diretoria Executiva', 'Liderança estratégica, governança corporativa e tomada de decisões de alto nível', 'dep-01', 'agemp-01', ARRAY['agemp-01'], now(), now()),
  ('eq-02', 'Engenharia de Software', 'Desenvolvimento de produtos, plataformas, arquitetura e entrega técnica', 'dep-02', 'agemp-02', ARRAY['agemp-02'], now(), now()),
  ('eq-03', 'Operações & SRE', 'Operações, infraestrutura, confiabilidade, controladoria e financeiro', 'dep-03', 'agemp-03', ARRAY['agemp-03'], now(), now()),
  ('eq-04', 'Comercial & Revenue Ops', 'Vendas, receita, CRM, sucesso do cliente e negociação comercial', 'dep-04', 'agemp-04', ARRAY['agemp-04'], now(), now())
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  descricao = EXCLUDED.descricao,
  departamento_id = EXCLUDED.departamento_id,
  lider_id = EXCLUDED.lider_id,
  integrantes = EXCLUDED.integrantes,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 3. Delegação de projetos (tabela: projetos)
--    ATENÇÃO: só existe 1 projeto no banco (UUID a1b2c3d4-...).
--    Os IDs proj-01..proj-05 só existem se o SEED_INICIAL_SUPABASE.sql
--    tiver sido aplicado. Atualizamos o projeto existente e sinalizamos abaixo.
-- ----------------------------------------------------------------------------
UPDATE projetos SET
  managing_agent_id = 'agemp-02',
  team_agent_ids = ARRAY['agemp-02']
WHERE id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

-- ----------------------------------------------------------------------------
-- 4. Verificação pós-execução
-- ----------------------------------------------------------------------------
SELECT 'agentes_empresariais' AS tabela, count(*) AS total FROM agentes_empresariais
UNION ALL
SELECT 'equipes', count(*) FROM equipes
UNION ALL
SELECT 'projetos com managing_agent_id', count(*) FROM projetos WHERE managing_agent_id IS NOT NULL;

-- Lista detalhada para conferência
SELECT id, nome, slug, divisao, papel, status, capabilities FROM agentes_empresariais ORDER BY id;
SELECT id, nome, departamento_id, lider_id, integrantes FROM equipes ORDER BY id;
SELECT id, codigo, nome, managing_agent_id, team_agent_ids FROM projetos ORDER BY id;
