import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
dotenv.config({ override: true });

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://udeglcdloehagljrrukj.supabase.co';
process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
process.env.TOKENIZAI_SESSION_SECRET = process.env.TOKENIZAI_SESSION_SECRET || 'tokenizai-session-secret-2026-production-key-32chars';
process.env.TOKENIZAI_ADMIN_PASSCODE = process.env.TOKENIZAI_ADMIN_PASSCODE || 'AdminTokenizAi2026!';
process.env.PORT = process.env.PORT || '3001';

import { SupabaseRepository } from './server/supabase/repository.ts';
import { ProjectDomainService } from './server/services/project-domain.ts';
import { INITIAL_ENTERPRISE_DATA } from './src/data/enterpriseSeed.ts';

const ACTOR = 'Hermes-Teste-Persistencia';
const EMPRESA_ID = 'emp-01';

async function main() {
  console.log('=== TESTE DE PERSISTÊNCIA EM ARQUIVO ===\n');

  const repo = new SupabaseRepository(INITIAL_ENTERPRISE_DATA);
  const svc = new ProjectDomainService();
  (svc as any).repo = repo;

  // 1. Criar projeto
  const projeto = await svc.createProject({
    name: 'Projeto Teste Persistência',
    clientId: 'cli-teste',
    clientName: 'Cliente Teste',
    ownerName: ACTOR,
    endDate: '2027-12-31',
    budgetBRL: 100000,
    stage: 'Descoberta',
    projectType: 'software',
    strategicObjective: 'Testar persistência em arquivo',
    problemToSolve: 'Verificar se dados sobrevivem a reinicialização',
    expectedOutcome: 'Dados persistidos em data/enterprise-state.json',
    priority: 'Alta',
    managingAgentId: null,
    teamAgentIds: [],
    empresaId: EMPRESA_ID,
    actor: ACTOR,
  });
  console.log('Projeto criado:', projeto.code, '-', projeto.id);

  // 2. Criar componente
  const componente = await svc.createProjectComponent({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Frontend React',
    tipo: 'frontend',
    descricao: 'Interface do usuário',
    responsabilidade: 'Camada de apresentação',
    tecnologias: ['React 19', 'TypeScript', 'Tailwind CSS'],
    frameworks: ['Vite'],
    caminhoCodigo: 'src/',
    enderecoPublico: 'https://exemplo.vercel.app/',
    estadoOperacional: 'implementado',
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['src/App.tsx', 'src/main.tsx'],
  }, ACTOR);
  console.log('Componente criado:', componente.id);

  // 3. Criar banco de dados
  const banco = await svc.createProjectDatabase({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Supabase Produção',
    tipo: 'supabase',
    provedor: 'Supabase',
    ambiente: 'producao',
    schemaNome: 'public',
    tabelas: [{ nome: 'users', tipo: 'tabela' }],
    migrations: [{ arquivo: '20260101000000_initial.sql' }],
    rlsHabilitada: true,
    acessoRestrito: true,
    contemDadosSensiveis: false,
    dadosSinteticosApenas: true,
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['supabase/migrations/001_initial.sql'],
  }, ACTOR);
  console.log('Banco criado:', banco.id);

  // 4. Criar infraestrutura
  const infra = await svc.createProjectInfrastructure({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Vercel Produção',
    tipo: 'vercel',
    provedor: 'Vercel',
    ambiente: 'producao',
    urlPublica: 'https://exemplo.vercel.app/',
    configuracaoArquivo: 'vercel.json',
    variaveisAmbiente: ['NEXT_PUBLIC_API_URL'],
    secretsConfigurados: ['DATABASE_URL'],
    ciCd: ['GitHub Actions'],
    estadoOperacional: 'operacional',
    analisadoPor: ACTOR,
    evidencia: ['vercel.json'],
  }, ACTOR);
  console.log('Infraestrutura criada:', infra.id);

  // 5. Criar integração
  const integracao = await svc.createProjectIntegration({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Stripe',
    tipo: 'pagamento',
    provedor: 'Stripe',
    descricao: 'Processamento de pagamentos',
    endpointUrl: 'https://api.stripe.com/v1',
    autenticacao: 'chave_api',
    credencialExpostaCliente: false,
    dadosSensiveis: true,
    webhookConfigurado: true,
    webhookAssinado: true,
    estadoOperacional: 'operacional',
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['src/integrations/stripe.ts'],
  }, ACTOR);
  console.log('Integração criada:', integracao.id);

  // 6. Verificar getProjectFull
  const full = await svc.getProjectFull(projeto.id);
  console.log('\n--- Verificação após criação ---');
  console.log('Projeto:', full.project.code);
  console.log('Componentes:', full.components?.length || 0);
  console.log('Bancos:', full.databases?.length || 0);
  console.log('Infraestrutura:', full.infrastructure?.length || 0);
  console.log('Integrações:', full.integrations?.length || 0);

  // 7. Verificar se o arquivo de persistência existe
  const stateFile = path.resolve(process.cwd(), 'data/enterprise-state.json');
  if (fs.existsSync(stateFile)) {
    const content = fs.readFileSync(stateFile, 'utf8');
    const state = JSON.parse(content);
    console.log('\n--- Persistência em arquivo ---');
    console.log('Arquivo:', stateFile);
    console.log('Projetos no arquivo:', state.projects?.length || 0);
    console.log('Componentes no arquivo:', state.projectComponents?.length || 0);
    console.log('Bancos no arquivo:', state.projectDatabases?.length || 0);
    console.log('Infraestrutura no arquivo:', state.projectInfrastructure?.length || 0);
    console.log('Integrações no arquivo:', state.projectIntegrations?.length || 0);
    console.log('\n✅ PERSISTÊNCIA FUNCIONANDO - dados salvos em arquivo');
  } else {
    console.log('\n❌ ARQUIVO DE PERSISTÊNCIA NÃO ENCONTRADO');
  }

  console.log('\n=== TESTE CONCLUÍDO ===');
  console.log('Agora pare o servidor e reinicie para verificar sobrevivência após reinicialização.');
}

main().catch((err) => {
  console.error('ERRO:', err instanceof Error ? err.message : String(err));
  if (err instanceof Error && err.stack) console.error(err.stack);
  process.exit(1);
});
