-- Seed: Equipes e Agentes Empresariais
-- Executa no SQL Editor do Supabase (projeto TokenizAi)
-- Popula as tabelas `equipes` e `agentes_empresariais` criadas na migration 001

-- ============================================
-- 1. Agentes Empresariais (tabela: agentes_empresariais)
-- ============================================
INSERT INTO agentes_empresariais (id, nome, slug, divisao, papel, departamento_id, status, capabilities, created_at, updated_at) VALUES
  ('agemp-01', 'Helena Vasconcelos', 'helena-vasconcelos', 'Diretoria Executiva', 'CEO / Diretora Executiva', 'dep-01', 'ativo', '["governance","strategy","approval","budget oversight"]', now(), now()),
  ('agemp-02', 'Rafael Mendes', 'rafael-mendes', 'Engenharia de Software', 'Tech Lead / Gestor Operacional', 'dep-02', 'ativo', '["software architecture","delivery","code review","devops"]', now(), now()),
  ('agemp-03', 'Mariana Costa', 'mariana-costa', 'Operações & SRE', 'Controladoria / Financeiro', 'dep-03', 'ativo', '["finance","billing","cost control","revenue ops"]', now(), now()),
  ('agemp-04', 'Camila Duarte', 'camila-duarte', 'Comercial & Revenue Ops', 'Comercial & CRM', 'dep-04', 'ativo', '["sales","crm","client success","negotiation"]', now(), now())
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  slug = EXCLUDED.slug,
  divisao = EXCLUDED.divisao,
  papel = EXCLUDED.papel,
  departamento_id = EXCLUDED.departamento_id,
  status = EXCLUDED.status,
  capabilities = EXCLUDED.capabilities,
  updated_at = now();

-- ============================================
-- 2. Equipes (tabela: equipes)
-- ============================================
INSERT INTO equipes (id, nome, descricao, departamento_id, lider_id, integrantes, created_at, updated_at) VALUES
  ('eq-01', 'Diretoria Executiva', 'Liderança estratégica, governança corporativa e tomada de decisões de alto nível', 'dep-01', 'agemp-01', '["agemp-01"]', now(), now()),
  ('eq-02', 'Engenharia de Software', 'Desenvolvimento de produtos, plataformas, arquitetura e entrega técnica', 'dep-02', 'agemp-02', '["agemp-02"]', now(), now()),
  ('eq-03', 'Operações & SRE', 'Operações, infraestrutura, confiabilidade, controladoria e financeiro', 'dep-03', 'agemp-03', '["agemp-03"]', now(), now()),
  ('eq-04', 'Comercial & Revenue Ops', 'Vendas, receita, CRM, sucesso do cliente e negociação comercial', 'dep-04', 'agemp-04', '["agemp-04"]', now(), now())
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  descricao = EXCLUDED.descricao,
  departamento_id = EXCLUDED.departamento_id,
  lider_id = EXCLUDED.lider_id,
  integrantes = EXCLUDED.integrantes,
  updated_at = now();

-- ============================================
-- 3. Delegação de projetos (tabela: projetos)
-- ============================================
-- Atualiza os projetos existentes com managing_agent_id e team_agent_ids
-- (assumindo que as colunas existem na tabela projetos via migration 012)
UPDATE projetos SET
  managing_agent_id = 'agemp-02',
  team_agent_ids = '["agemp-02"]'
WHERE id = 'proj-01';

UPDATE projetos SET
  managing_agent_id = 'agemp-03',
  team_agent_ids = '["agemp-03"]'
WHERE id = 'proj-02';

UPDATE projetos SET
  managing_agent_id = 'agemp-01',
  team_agent_ids = '["agemp-01"]'
WHERE id = 'proj-03';

UPDATE projetos SET
  managing_agent_id = 'agemp-04',
  team_agent_ids = '["agemp-04"]'
WHERE id = 'proj-04';

UPDATE projetos SET
  managing_agent_id = 'agemp-02',
  team_agent_ids = '["agemp-02"]'
WHERE id = 'proj-05';

-- ============================================
-- Verificação
-- ============================================
SELECT 'agentes_empresariais' AS tabela, count(*) AS total FROM agentes_empresariais
UNION ALL
SELECT 'equipes', count(*) FROM equipes
UNION ALL
SELECT 'projetos com managing_agent_id', count(*) FROM projetos WHERE managing_agent_id IS NOT NULL;
