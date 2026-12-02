// ============================================================================
// Aplicar migration 014 via SQL direto no Supabase
// Tenta usar rpc para executar SQL, se não disponível, lista alternativas
// ============================================================================

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://udeglcdloehagljrrukj.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkZWdsY2Rsb2VoYWdsanJydWtqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDU0MjExMywiZXhwIjoyMTEwMTE4MTEzfQ.kTnRN0dEJlW16C3Q-VhSSZrFV90eHxuF95t9Xj0x-g0';

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshSession: false },
});

async function main() {
  console.log('=== APLICANDO MIGRACAO 014 NO SUPABASE REAL ===\n');

  // Tentar usar rpc para executar SQL
  try {
    const { data, error } = await admin.rpc('exec_sql', {
      sql: `CREATE TABLE IF NOT EXISTS project_components (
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
      );`
    });
    if (error) {
      console.log('rpc exec_sql não disponível:', error.message);
    } else {
      console.log('Tabela project_components criada via rpc!');
    }
  } catch (e) {
    console.log('rpc exec_sql falhou:', e.message);
  }

  // Verificar quais tabelas já existem
  const tables = [
    'project_components',
    'project_databases',
    'project_infrastructure',
    'project_integrations',
  ];

  for (const table of tables) {
    try {
      const { data, error } = await admin.from(table).select('*').limit(1);
      if (error) {
        console.log(`${table}: NÃO EXISTE (${error.message})`);
      } else {
        console.log(`${table}: EXISTE (${data?.length || 0} registros)`);
      }
    } catch (e) {
      console.log(`${table}: ERRO - ${e.message}`);
    }
  }

  console.log('\n=== FIM ===');
}

main().catch((err) => {
  console.error('ERRO:', err.message);
  process.exit(1);
});
