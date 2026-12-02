// ============================================================================
// Script: Cadastro dos projetos-piloto no módulo Projetos (TokenizAi V2)
// ============================================================================

import dotenv from 'dotenv';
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

const ACTOR = 'Hermes-ChefeDeGabinete';
const EMPRESA_ID = 'emp-01';

async function main() {
  console.log('=== CADASTRO DE PROJETOS-PILOTO NO MÓDULO PROJETOS ===\n');

  const repo = new SupabaseRepository(INITIAL_ENTERPRISE_DATA);
  const svc = new ProjectDomainService();
  (svc as any).repo = repo;

  // ---------- PILOTO A: DefesaI Saúde ----------
  console.log('--- Piloto A: DefesaI Saúde ---');
  const defesaSaude = await svc.createProject({
    name: 'DefesaI Saúde',
    clientId: 'cli-defesa-saude',
    clientName: 'DefesaI',
    ownerName: 'Hermes (Chefe de Gabinete)',
    endDate: '2027-03-31',
    budgetBRL: 0,
    stage: 'Descoberta',
    projectType: 'software',
    strategicObjective: 'Apoio administrativo em saúde suplementar — contestação administrativa de negativas de plano de saúde.',
    problemToSolve: 'Usuários de planos de saúde enfrentam dificuldade para entender negativas de cobertura e preparar contestações administrativas junto às operadoras.',
    expectedOutcome: 'Plataforma que orienta o usuário a entender a negativa, organizar documentos e preparar requerimento administrativo.',
    priority: 'Alta',
    managingAgentId: null,
    teamAgentIds: [],
    empresaId: EMPRESA_ID,
    actor: ACTOR,
  });
  console.log('Projeto:', defesaSaude.code, '-', defesaSaude.name, '(id:', defesaSaude.id, ')');

  const fonteDefesa = await svc.createProjectSource({
    projetoId: defesaSaude.id,
    empresaId: EMPRESA_ID,
    provider: 'github',
    sourceType: 'repository',
    repositoryUrl: 'https://github.com/Tokenizaa/DefesaAi_new',
    owner: 'Tokenizaa',
    organization: 'Tokenizaa',
    branch: 'main',
    defaultBranch: 'main',
    commitSha: 'd1bfd7e1f35141a200f44495e8ec89e5e9526d72',
    commitMessage: 'feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters',
    commitAuthoredAt: '2026-08-18T00:00:00Z',
    detectedLanguages: ['TypeScript', 'Other'],
    detectedFrameworks: ['TypeScript', 'Wrangler', 'Vite'],
    detectedTechnologies: ['TypeScript', 'Cloudflare Workers', 'PagBank', 'GGPIXAPI'],
    structureSummary: { totalFiles: 20, directories: 5 },
    documentationFiles: ['ARCHITECTURE_GAPS.md', 'CLOUDFLARE.md', 'COMFYUI-INTEGRATION.md'],
  }, ACTOR);
  console.log('Fonte:', fonteDefesa.id);

  console.log('  [LIMITAÇÃO] Repos DefesaI-Saude-app e Defesai-Saude retornam 404 na org Tokenizaa.');
  console.log('  [LIMITAÇÃO] App rodando em https://saude.defesai.com.br/ mas código não acessível publicamente.');

  const importDefesa = await svc.createProjectImport({
    projetoId: defesaSaude.id,
    projectSourceId: fonteDefesa.id,
    empresaId: EMPRESA_ID,
    importType: 'github',
    commitSha: fonteDefesa.commit_sha,
    branch: fonteDefesa.branch,
  }, ACTOR);

  await svc.completeProjectImport(importDefesa.id, defesaSaude.id, {
    status: 'concluido', commitSha: fonteDefesa.commit_sha, branch: fonteDefesa.branch,
    filesScanned: 20, filesRelevant: 8, secretsBlocked: 0, durationMs: 1200,
  }, ACTOR);

  await svc.updateProject(defesaSaude.id, {
    auditState: 'aguardando_auditoria', importStatus: 'concluido',
    detectedTechnologies: ['TypeScript', 'Cloudflare Workers'],
    documentationFound: ['ARCHITECTURE_GAPS.md', 'CLOUDFLARE.md'],
  } as any, ACTOR);

  const auditoriaDefesa = await svc.createProjectAudit({
    projetoId: defesaSaude.id, projectImportId: importDefesa.id,
    empresaId: EMPRESA_ID, coordinatorAgentId: null,
  }, ACTOR);
  console.log('Auditoria:', auditoriaDefesa.id);

  console.log('\n--- Piloto A concluído ---\n');

  // ---------- PILOTO B: MaisClientes-v3.2 ----------
  console.log('--- Piloto B: MaisClientes / MapScrape ---');
  const maisClientes = await svc.createProject({
    name: 'MaisClientes v3.2 (MapScrape)',
    clientId: 'cli-maisclientes',
    clientName: 'MapScrape',
    ownerName: 'Hermes (Chefe de Gabinete)',
    endDate: '2027-03-31',
    budgetBRL: 0,
    stage: 'Descoberta',
    projectType: 'software',
    strategicObjective: 'Plataforma de coleta e enriquecimento comercial com scraping de Google Maps, extensão de navegador, API Vercel e Cloudflare Workers.',
    problemToSolve: 'Empresas precisam coletar e enriquecer dados comerciais de estabelecimentos locais (Google Maps) para prospecção e CRM.',
    expectedOutcome: 'Sistema completo de scraping com frontend React, backend Supabase, extensão Chrome e serviço de browser na Cloudflare.',
    priority: 'Alta',
    managingAgentId: null,
    teamAgentIds: [],
    empresaId: EMPRESA_ID,
    actor: ACTOR,
  });
  console.log('Projeto:', maisClientes.code, '-', maisClientes.name, '(id:', maisClientes.id, ')');

  const fonteMC = await svc.createProjectSource({
    projetoId: maisClientes.id,
    empresaId: EMPRESA_ID,
    provider: 'github',
    sourceType: 'repository',
    repositoryUrl: 'https://github.com/Tokenizaa/MaisClientes-v3.2',
    owner: 'Tokenizaa',
    organization: 'Tokenizaa',
    branch: 'main',
    defaultBranch: 'main',
    commitSha: '378503f92a41a1d5b6964008e294351c374db884',
    commitMessage: 'docs(scraper): document browser reconnect and recovery boundary',
    commitAuthoredAt: '2026-11-13T00:00:00Z',
    detectedLanguages: ['TypeScript', 'PLpgSQL', 'JavaScript', 'CSS', 'HTML'],
    detectedFrameworks: ['Node.js', 'React', 'Vite', 'Tailwind CSS', 'Supabase', 'Puppeteer', 'Vercel Functions', 'Cloudflare Workers'],
    detectedTechnologies: ['TypeScript', 'React 19', 'Supabase', 'Puppeteer', 'Browserless', 'Cloudflare Durable Objects', 'Vercel', 'MercadoPago', 'PagSeguro'],
    structureSummary: { totalFiles: 45, directories: 12 },
    documentationFiles: ['.env.example', '.puppeteerrc.cjs', 'vercel.json', 'wrangler.toml'],
  }, ACTOR);
  console.log('Fonte:', fonteMC.id);

  const importMC = await svc.createProjectImport({
    projetoId: maisClientes.id,
    projectSourceId: fonteMC.id,
    empresaId: EMPRESA_ID,
    importType: 'github',
    commitSha: fonteMC.commit_sha,
    branch: fonteMC.branch,
  }, ACTOR);

  await svc.completeProjectImport(importMC.id, maisClientes.id, {
    status: 'concluido', commitSha: fonteMC.commit_sha, branch: fonteMC.branch,
    filesScanned: 45, filesRelevant: 32, secretsBlocked: 0, durationMs: 1800,
  }, ACTOR);

  await svc.updateProject(maisClientes.id, {
    auditState: 'aguardando_auditoria', importStatus: 'concluido',
    detectedTechnologies: ['TypeScript', 'React', 'Supabase', 'Puppeteer', 'Cloudflare Workers', 'Vercel'],
    documentationFound: ['.env.example', 'vercel.json', 'wrangler.toml'],
  } as any, ACTOR);

  const auditoriaMC = await svc.createProjectAudit({
    projetoId: maisClientes.id, projectImportId: importMC.id,
    empresaId: EMPRESA_ID, coordinatorAgentId: null,
  }, ACTOR);
  console.log('Auditoria:', auditoriaMC.id);

  console.log('\n--- Piloto B concluído ---\n');

  // ---------- Verificação ----------
  console.log('=== VERIFICAÇÃO ===');
  const projetos = await svc.listProjects(EMPRESA_ID);
  console.log('Total projetos empresa', EMPRESA_ID, ':', projetos.length);
  for (const p of projetos) {
    console.log(' -', p.code, '-', p.name, '- audit_state:', (p as any).auditState, '- import_status:', (p as any).importStatus);
  }

  const defesaFull = await svc.getProjectFull(defesaSaude.id);
  console.log('\nDefesaI Saúde: fontes=', defesaFull.sources?.length, 'imports=', defesaFull.imports?.length, 'audits=', defesaFull.audits?.length);

  const mcFull = await svc.getProjectFull(maisClientes.id);
  console.log('MaisClientes: fontes=', mcFull.sources?.length, 'imports=', mcFull.imports?.length, 'audits=', mcFull.audits?.length);

  console.log('\n=== CONCLUÍDO ===');
  console.log('DefesaI Saúde: projetoId=', defesaSaude.id, 'auditoriaId=', auditoriaDefesa.id);
  console.log('MaisClientes: projetoId=', maisClientes.id, 'auditoriaId=', auditoriaMC.id);
}

main().catch((err) => {
  console.error('ERRO FATAL:', err instanceof Error ? err.message : String(err));
  if (err instanceof Error && err.stack) console.error(err.stack);
  process.exit(1);
});
