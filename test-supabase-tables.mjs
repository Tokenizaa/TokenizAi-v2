import { createClient } from '@supabase/supabase-js';

const SERVICE_ROLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkZWdsY2Rsb2VoYWdsanJydWtqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDU0MjExMywiZXhwIjoyMTEwMTE4MTEzfQ.kTnRN0dEJlW16C3Q-VhSSZrFV90eHxuF95t9Xj0x-g0';
const admin = createClient('https://udeglcdloehagljrrukj.supabase.co', SERVICE_ROLE, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  // Tentar criar tabela connectores
  try {
    const { data, error } = await admin.from('connectores').insert({ id: 'con-test-1', nome: 'Teste Conector', tipo: 'api', configuracao: {}, credenciais_armazenadas: false, ativo: true, empresa_id: null }).select();
    console.log('connectores insert OK:', JSON.stringify(data));
  } catch (e) {
    console.log('connectores insert ERRO:', e.message);
  }

  // Tentar criar tabela agente_lifecycle_events
  try {
    const { data, error } = await admin.from('agente_lifecycle_events').insert({ id: 'ev-test-1', agente_id: 'agt-test-1', tipo: 'criado', descricao: 'Teste evento', detalhes: {} }).select();
    console.log('agente_lifecycle_events insert OK:', JSON.stringify(data));
  } catch (e) {
    console.log('agente_lifecycle_events insert ERRO:', e.message);
  }

  // Tentar inserir em budgets (orcamentos)
  try {
    const { data, error } = await admin.from('budgets').insert({ id: 'orc-test-1', empresa_id: 'd1a962e9-63f4-4529-9d1a-55c6080f4a27', nome: 'Orcamento Teste', periodo: 'Mensal', amount_cents: 100000, spent_cents: 0, alert_threshold_pct: 80, data_quality: 'estimado', status: 'ativo' }).select();
    console.log('budgets insert OK:', JSON.stringify(data));
  } catch (e) {
    console.log('budgets insert ERRO:', e.message);
  }
}

main();
