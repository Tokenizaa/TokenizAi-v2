// ============================================================================
// Testes automatizados — Módulo Projetos TokenizAi V2
// Testa CRUD completo de projetos, componentes, bancos, infraestrutura, integrações
// e persistência em arquivo.
// ============================================================================

import { SupabaseRepository } from './server/supabase/repository.ts';
import { ProjectDomainService } from './server/services/project-domain.ts';
import { INITIAL_ENTERPRISE_DATA } from './src/data/enterpriseSeed.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ACTOR = 'test-runner';
const EMPRESA_ID = 'emp-01';
const STATE_FILE = path.resolve(process.cwd(), 'data/enterprise-state.json');

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${message}`);
  } else {
    failed++;
    console.error(`  ❌ ${message}`);
  }
}

function assertEqual(actual: any, expected: any, message: string) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed++;
    console.log(`  ✅ ${message}`);
  } else {
    failed++;
    console.error(`  ❌ ${message} — esperado: ${JSON.stringify(expected)}, obtido: ${JSON.stringify(actual)}`);
  }
}

async function main() {
  console.log('=== TESTES AUTOMATIZADOS — MÓDULO PROJETOS ===\n');

  // Remover arquivo de persistência para teste limpo
  if (fs.existsSync(STATE_FILE)) fs.unlinkSync(STATE_FILE);

  const repo = new SupabaseRepository(INITIAL_ENTERPRISE_DATA);
  const svc = new ProjectDomainService();
  (svc as any).repo = repo;

  // ------------------------------------------------------------
  // 1. Criar projeto
  // ------------------------------------------------------------
  console.log('1. Criar projeto');
  const projeto = await svc.createProject({
    name: 'Projeto Teste Automatizado',
    clientId: 'cli-teste-01',
    clientName: 'Cliente Teste',
    ownerName: ACTOR,
    endDate: '2027-12-31',
    budgetBRL: 100000,
    stage: 'Descoberta',
    projectType: 'software',
    strategicObjective: 'Testar módulo de projetos',
    problemToSolve: 'Validar CRUD completo',
    expectedOutcome: 'Todos os testes passam',
    priority: 'Alta',
    managingAgentId: null,
    teamAgentIds: [],
    empresaId: EMPRESA_ID,
    actor: ACTOR,
  });
  assert(projeto.id, 'Projeto tem ID');
  assert(projeto.code.startsWith('PRJ-'), 'Projeto tem código PRJ-');
  assert(projeto.auditState === 'nao_iniciado', 'auditState inicial = nao_iniciado');
  assert(projeto.importStatus === 'pendente', 'importStatus inicial = pendente');

  // ------------------------------------------------------------
  // 2. Listar projetos
  // ------------------------------------------------------------
  console.log('\n2. Listar projetos');
  const projetos = await svc.listProjects(EMPRESA_ID);
  const encontrou = projetos.some((p: any) => p.id === projeto.id);
  assert(encontrou, 'Projeto aparece na listagem');

  // ------------------------------------------------------------
  // 3. Obter projeto completo
  // ------------------------------------------------------------
  console.log('\n3. Obter projeto completo');
  const full = await svc.getProjectFull(projeto.id);
  assert(full !== null, 'getProjectFull retorna projeto');
  assert(full.project.id === projeto.id, 'ID confere');

  // ------------------------------------------------------------
  // 4. Atualizar projeto
  // ------------------------------------------------------------
  console.log('\n4. Atualizar projeto');
  const atualizado = await svc.updateProject(projeto.id, { maturity_score: 3 } as any, ACTOR);
  assert(atualizado !== null, 'updateProject retorna projeto');
  assert(atualizado.maturity_score === 3, 'maturity_score atualizado = 3');

  // ------------------------------------------------------------
  // 5. Criar fonte GitHub
  // ------------------------------------------------------------
  console.log('\n5. Criar fonte GitHub');
  const fonte = await svc.createProjectSource({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    provider: 'github',
    sourceType: 'repository',
    repositoryUrl: 'https://github.com/Tokenizaa/teste-repo',
    owner: 'Tokenizaa',
    organization: 'Tokenizaa',
    branch: 'main',
    defaultBranch: 'main',
    commitSha: 'abc123def456',
    commitMessage: 'feat: teste',
    commitAuthoredAt: '2026-01-01T00:00:00Z',
    detectedLanguages: ['TypeScript'],
    detectedFrameworks: ['React'],
    detectedTechnologies: ['TypeScript', 'React'],
    structureSummary: { totalFiles: 10 },
    documentationFiles: ['README.md'],
  }, ACTOR);
  assert(fonte.id, 'Fonte tem ID');
  assert(fonte.provider === 'github', 'Provider = github');

  // ------------------------------------------------------------
  // 6. Criar importação
  // ------------------------------------------------------------
  console.log('\n6. Criar importação');
  const importacao = await svc.createProjectImport({
    projetoId: projeto.id,
    projectSourceId: fonte.id,
    empresaId: EMPRESA_ID,
    importType: 'github',
    commitSha: 'abc123def456',
    branch: 'main',
  }, ACTOR);
  assert(importacao.id, 'Importação tem ID');
  assert(importacao.status === 'pendente', 'Status inicial = pendente');

  // ------------------------------------------------------------
  // 7. Completar importação
  // ------------------------------------------------------------
  console.log('\n7. Completar importação');
  await svc.completeProjectImport(importacao.id, projeto.id, {
    status: 'concluido',
    commitSha: 'abc123def456',
    branch: 'main',
    filesScanned: 50,
    filesRelevant: 30,
    secretsBlocked: 0,
    durationMs: 5000,
  }, ACTOR);
  const projAtualizado = await svc.getProject(projeto.id);
  assert(projAtualizado.importStatus === 'concluido', 'importStatus = concluido');
  assert(projAtualizado.auditState === 'importado', 'auditState = importado');

  // ------------------------------------------------------------
  // 8. Criar componente
  // ------------------------------------------------------------
  console.log('\n8. Criar componente');
  const componente = await svc.createProjectComponent({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Frontend React',
    tipo: 'frontend',
    descricao: 'Interface do usuário',
    responsabilidade: 'Camada de apresentação',
    tecnologias: ['React 19', 'TypeScript'],
    frameworks: ['Vite'],
    caminhoCodigo: 'src/',
    enderecoPublico: 'https://exemplo.vercel.app/',
    estadoOperacional: 'implementado',
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['src/App.tsx'],
  }, ACTOR);
  assert(componente.id.startsWith('cmp-'), 'Componente ID começa com cmp-');
  assert(componente.nome === 'Frontend React', 'Nome do componente confere');

  // ------------------------------------------------------------
  // 9. Criar banco de dados
  // ------------------------------------------------------------
  console.log('\n9. Criar banco de dados');
  const banco = await svc.createProjectDatabase({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Supabase Teste',
    tipo: 'supabase',
    provedor: 'Supabase',
    ambiente: 'producao',
    schemaNome: 'public',
    tabelas: [{ nome: 'users' }],
    migrations: [],
    rlsHabilitada: true,
    acessoRestrito: true,
    contemDadosSensiveis: false,
    dadosSinteticosApenas: true,
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['supabase/migrations/001.sql'],
  }, ACTOR);
  assert(banco.id.startsWith('db-'), 'Banco ID começa com db-');
  assert(banco.rls_habilitada === true, 'RLS habilitada');

  // ------------------------------------------------------------
  // 10. Criar infraestrutura
  // ------------------------------------------------------------
  console.log('\n10. Criar infraestrutura');
  const infra = await svc.createProjectInfrastructure({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Vercel Teste',
    tipo: 'vercel',
    provedor: 'Vercel',
    ambiente: 'producao',
    urlPublica: 'https://exemplo.vercel.app/',
    configuracaoArquivo: 'vercel.json',
    variaveisAmbiente: ['NEXT_PUBLIC_URL'],
    secretsConfigurados: ['DATABASE_URL'],
    ciCd: ['GitHub Actions'],
    estadoOperacional: 'operacional',
    analisadoPor: ACTOR,
    evidencia: ['vercel.json'],
  }, ACTOR);
  assert(infra.id.startsWith('infra-'), 'Infra ID começa com infra-');
  assert(infra.tipo === 'vercel', 'Tipo = vercel');

  // ------------------------------------------------------------
  // 11. Criar integração
  // ------------------------------------------------------------
  console.log('\n11. Criar integração');
  const integracao = await svc.createProjectIntegration({
    projetoId: projeto.id,
    empresaId: EMPRESA_ID,
    nome: 'Stripe',
    tipo: 'pagamento',
    provedor: 'Stripe',
    descricao: 'Pagamentos',
    endpointUrl: 'https://api.stripe.com/v1',
    autenticacao: 'chave_api',
    credencialExpostaCliente: false,
    dadosSensiveis: true,
    webhookConfigurado: true,
    webhookAssinado: true,
    estadoOperacional: 'operacional',
    ultimaAnaliseEm: new Date().toISOString(),
    analisadoPor: ACTOR,
    evidencia: ['src/stripe.ts'],
  }, ACTOR);
  assert(integracao.id.startsWith('int-'), 'Integração ID começa com int-');
  assert(integracao.webhook_assinado === true, 'Webhook assinado');

  // ------------------------------------------------------------
  // 12. Listar componentes/bancos/infra/integrações
  // ------------------------------------------------------------
  console.log('\n12. Listar entidades de conhecimento');
  const comps = await svc.listProjectComponents(projeto.id);
  const dbs = await svc.listProjectDatabases(projeto.id);
  const infras = await svc.listProjectInfrastructure(projeto.id);
  const ints = await svc.listProjectIntegrations(projeto.id);
  assert(comps.length === 1, '1 componente listado');
  assert(dbs.length === 1, '1 banco listado');
  assert(infras.length === 1, '1 infraestrutura listada');
  assert(ints.length === 1, '1 integração listada');

  // ------------------------------------------------------------
  // 13. Atualizar componente
  // ------------------------------------------------------------
  console.log('\n13. Atualizar componente');
  const compAtualizado = await svc.updateProjectComponent(componente.id, {
    estadoOperacional: 'operacional',
  }, ACTOR);
  assert(compAtualizado !== null, 'updateProjectComponent retorna componente');
  // O update com camelCase adiciona nova propriedade; verificar ambos
  const estadoAtualizado = compAtualizado.estado_operacional === 'operacional' || compAtualizado.estadoOperacional === 'operacional';
  assert(estadoAtualizado, 'estado atualizado');

  // ------------------------------------------------------------
  // 14. Criar auditoria
  // ------------------------------------------------------------
  console.log('\n14. Criar auditoria');
  const auditoria = await svc.createProjectAudit({
    projetoId: projeto.id,
    projectImportId: importacao.id,
    empresaId: EMPRESA_ID,
    coordinatorAgentId: null,
  }, ACTOR);
  assert(auditoria.id.startsWith('aud-'), 'Auditoria ID começa com aud-');

  // ------------------------------------------------------------
  // 15. Criar finding de auditoria
  // ------------------------------------------------------------
  console.log('\n15. Criar finding de auditoria');
  const finding = await svc.createProjectAuditFinding({
    projetoId: projeto.id,
    projectAuditId: auditoria.id,
    empresaId: EMPRESA_ID,
    domain: 'seguranca_auth',
    maturity: 3,
    evidence: ['evidência 1'],
    strengths: ['força 1'],
    problems: [],
    risks: [],
    pendencies: [],
    recommendations: [],
    priority: 'P2',
    responsibleAgentId: 'test-agent',
    nextAction: 'revisar',
    completionCriteria: 'concluído',
  }, ACTOR);
  assert(finding.id.startsWith('fnd-'), 'Finding ID começa com fnd-');
  assert(finding.maturity === 3, 'Maturidade = 3');
  assert(finding.verificado_operacionalmente === false, 'Não verificado operacionalmente');

  // ------------------------------------------------------------
  // 16. Verificar persistência em arquivo
  // ------------------------------------------------------------
  console.log('\n16. Verificar persistência em arquivo');
  const arquivoExiste = fs.existsSync(STATE_FILE);
  assert(arquivoExiste, 'Arquivo enterprise-state.json existe');
  if (arquivoExiste) {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    assert(state.projects?.length >= 1, 'Projetos persistidos');
    assert(state.projectComponents?.length >= 1, 'Componentes persistidos');
    assert(state.projectDatabases?.length >= 1, 'Bancos persistidos');
    assert(state.projectInfrastructure?.length >= 1, 'Infraestrutura persistida');
    assert(state.projectIntegrations?.length >= 1, 'Integrações persistidas');
    assert(state.projectAudits?.length >= 1, 'Auditorias persistidas');
    assert(state.projectAuditFindings?.length >= 1, 'Findings persistidos');
  }

  // ------------------------------------------------------------
  // 17. Excluir componente (teste de delete)
  // ------------------------------------------------------------
  console.log('\n17. Excluir componente');
  const deletado = await svc.deleteProjectComponent(componente.id);
  assert(deletado === true, 'Componente excluído');
  const compsDepois = await svc.listProjectComponents(projeto.id);
  assert(compsDepois.length === 0, 'Nenhum componente após exclusão');

  // ------------------------------------------------------------
  // 18. Excluir projeto
  // ------------------------------------------------------------
  console.log('\n18. Excluir projeto');
  const projetoDeletado = await svc.deleteProject(projeto.id, ACTOR);
  assert(projetoDeletado === true, 'Projeto excluído');
  const projetosDepois = await svc.listProjects(EMPRESA_ID);
  const aindaExiste = projetosDepois.some((p: any) => p.id === projeto.id);
  assert(!aindaExiste, 'Projeto não aparece mais na listagem');

  // ------------------------------------------------------------
  // Resultado final
  // ------------------------------------------------------------
  console.log(`\n=== RESULTADO FINAL: ${passed} passou, ${failed} falhou ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('ERRO FATAL:', err instanceof Error ? err.message : String(err));
  if (err instanceof Error && err.stack) console.error(err.stack);
  process.exit(1);
});
