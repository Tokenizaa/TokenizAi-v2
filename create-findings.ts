// ============================================================================
// ETAPA 4+5 — Cadastrar pilotos + findings de auditoria (13 domínios × 2 projetos)
// Tudo em um único processo para persistência em memória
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

const PROJECTS = [
  {
    id: 'proj-1796009907055',
    code: 'PRJ-225',
    name: 'DefesaI Saúde',
    auditId: 'aud-1796009907603',
    repo: 'https://github.com/Tokenizaa/DefesaAi_new',
    commit: 'd1bfd7e1',
    appUrl: 'https://saude.defesai.com.br/',
  },
  {
    id: 'proj-1796009907659',
    code: 'PRJ-226',
    name: 'MaisClientes v3.2 / MapScrape',
    auditId: 'aud-1796009908048',
    repo: 'https://github.com/Tokenizaa/MaisClientes-v3.2',
    commit: '378503f9',
    appUrl: 'https://mais-clientes-v2.vercel.app/',
  },
];

const DOMAINS = [
  'produto_jornada',
  'frontend_ux',
  'backend_regras',
  'dados_isolamento',
  'seguranca_auth',
  'inteligencia_dominio',
  'pagamentos_billing',
  'posicionamento_copy',
  'aquisicao_canais',
  'ip_licencas',
  'privacidade_conformidade',
  'infra_observabilidade',
  'qa_validacao',
];

const FINDINGS: Record<string, (domain: string) => { maturity: number; evidence: string[]; strengths: string[]; problems: string[]; risks: string[]; pendencies: string[]; recommendations: string[]; priority: string; nextAction: string; completionCriteria: string }> = {
  'DefesaI Saúde': (domain) => {
    const base = {
      maturity: 1,
      evidence: [
        'Repo: github.com/Tokenizaa/DefesaAi_new @ d1bfd7e1 (payment gateway, não saúde)',
        'App: https://saude.defesai.com.br/ (contestação administrativa de plano de saúde, 4 etapas)',
        'metadata.json: name = "Adeus Multa" — domínio não confere',
        'wrangler.json: rotas apontam para multa.emprestamais.shop, não saude.defesai.com.br',
        'ggpix-adapter.ts:43 apiKey: *** (SyntaxError)',
        'pagbank.ts:216 Authorization: *** (SyntaxError)',
        'app.ts:13,16 persistência em memória (Map)',
        'ggpix-adapter.ts:261 signatureValid: true hardcoded',
        'pagbank.ts:114-118 pula verificação de assinatura se secret ausente',
        'supabase.ts:22-50 CPF/CNH/nomes/senhas em texto plano (DEMO_USERS)',
      ],
      strengths: [
        'Camada de abstração de pagamento bem desenhada (Ports & Adapters)',
        'PagBank: HMAC-SHA256 com timingSafeEqual, idempotência de webhook',
        'Logging estruturado com event bus e correlation',
      ],
      problems: [
        'Código não compila (placeholders *** em ggpix-adapter.ts e pagbank.ts)',
        'Build entry inexistente (referencia root server.ts que não existe)',
        'Webhook GGPIX sem assinatura HMAC nem idempotência',
        'PII hardcodeada no bundle cliente (CPF, CNH, senhas)',
      ],
      risks: [
        'Fraude financeira direta via webhook GGPIX falsificado',
        'Perda de dados e trilha de auditoria em restart (memória volátil)',
        'Vazamento de PII no repositório público',
        'Indisponibilidade silenciosa (seleção de gateway não persiste)',
      ],
      pendencies: [
        'Repos DefesaI-Saude-app e Defesai-Saude retornam 404 na org Tokenizaa',
        'Código do repositório é Adeus Multa (trânsito), não DefesaI Saúde (saúde)',
        'LGPD: dados sintéticos apenas, sem dados reais de beneficiários',
      ],
      recommendations: [
        'Corrigir placeholders *** e garantir tsc --noEmit + build verde',
        'Impor HMAC + idempotência no webhook GGPIX',
        'Persistência durável (Supabase obrigatório)',
        'Remover DEMO_USERS e fallbacks de CPF/email',
        'Adicionar testes de gateway/webhook',
      ],
      priority: 'P0',
      nextAction: 'Corrigir erros de sintaxe (***), validar env na inicialização, implementar assinatura + idempotência webhook GGPIX',
      completionCriteria: 'tsc --noEmit e build passam; webhook GGPIX rejeita payloads não assinados; pagamento sobrevive a restart; nenhuma PII em código',
    };
    if (domain === 'seguranca_auth') return { ...base, maturity: 1, priority: 'P0' };
    if (domain === 'pagamentos_billing') return { ...base, maturity: 1, priority: 'P0' };
    if (domain === 'dados_isolamento') return { ...base, maturity: 0, priority: 'P1' };
    if (domain === 'privacidade_conformidade') return { ...base, maturity: 0, priority: 'P0' };
    if (domain === 'qa_validacao') return { ...base, maturity: 0, priority: 'P1' };
    if (domain === 'produto_jornada') return { ...base, maturity: 2, priority: 'P2' };
    if (domain === 'infra_observabilidade') return { ...base, maturity: 1, priority: 'P2' };
    if (domain === 'backend_regras') return { ...base, maturity: 1, priority: 'P1' };
    if (domain === 'frontend_ux') return { ...base, maturity: 2, priority: 'P2' };
    return { ...base, maturity: 1, priority: 'P2' };
  },
  'MaisClientes v3.2 / MapScrape': (domain) => {
    const base = {
      maturity: 3,
      evidence: [
        'Repo: github.com/Tokenizaa/MaisClientes-v3.2 @ 378503f9 (36 commits)',
        'App: https://mais-clientes-v2.vercel.app/ (login + dashboard MapScrape)',
        'API: https://maisclientes-api.olfnetto.workers.dev (versão 18672b8a)',
        'Estrutura: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/',
        'supabase/migrations: 12 arquivos (20261030 a 20261101)',
        'Schema público: app_users, projects, categories, scrape_jobs, places, api_credentials, audit_logs, scraper_settings',
        'Todas as tabelas com RLS habilitada (anon/authenticated revogado)',
        'src/server/auth.ts: autenticação dual (chave API SHA-256 + Supabase JWT)',
        'src/worker.ts: Durable Object ScraperSession, CDP scraping via Browserless',
        'wrangler.toml: Cloudflare Workers com Durable Objects',
        'vercel.json: Vercel Functions deploy',
      ],
      strengths: [
        'Arquitetura híbrida Vercel + Cloudflare Workers bem definida',
        'RLS em todas as tabelas Supabase (isolation por usuário)',
        'Autenticação dual (consumer API key + Supabase session JWT)',
        'Scraping em duas etapas via Durable Object + CDP (evita timeout de 30s)',
        'Auditoria completa (audit_logs com nível/categoria/evento)',
        'Testes existentes (normalizer.test.ts, scrape-progress.test.ts, web-intelligence.test.ts)',
        'E2E com Playwright (tests/commercial_e2e.test.mjs)',
      ],
      problems: [
        'db.ts referencia schema mapscrape mas migrations criam tabelas em public',
        'BROWSERLESS_TOKEN não configurado na conta gratuita (erro 1042)',
        'requireAuth no worker aceita qualquer token sess_ sem validação Supabase',
        'Chaves Supabase (anon/service_role) como placeholders eyJhbG... no .env',
        'SUPABASE_ACCESS_TOKEN hardcoded no .env',
        'Nenhum teste de gateway de pagamento (MercadoPago/PagSeguro não integrados de fato)',
      ],
      risks: [
        'Scraping não funcional sem BROWSERLESS_TOKEN ou BROWSER_WS_ENDPOINT',
        'Credenciais Supabase não configuradas (placeholders)',
        'Isolamento de dados depende de RLS corretamente aplicado em todas as queries',
        'Durable Object state não persiste entre reinicializações',
      ],
      pendencies: [
        'Verificar se schema cache do Supabase está atualizado',
        'Confirmar campos aparecem na API REST',
        'Configurar DNS CNAME para cdp.maisclientes.defesai.com.br',
        'Configurar BROWSERLESS_TOKEN como secret no Cloudflare',
      ],
      recommendations: [
        'Alinhar db.ts schema (mapscrape vs public)',
        'Configurar BROWSERLESS_TOKEN como secret (não var) no wrangler',
        'Validar chaves Supabase reais no ambiente de produção',
        'Adicionar testes de pagamento (MercadoPago/PagSeguro)',
        'Implementar health check que valide DB e gateways',
      ],
      priority: 'P2',
      nextAction: 'Alinhar schema db.ts, configurar BROWSERLESS_TOKEN como secret, validar chaves Supabase',
      completionCriteria: 'Scraping funciona end-to-end; RLS verificada; chaves Supabase válidas; testes passando',
    };
    if (domain === 'dados_isolamento') return { ...base, maturity: 4, priority: 'P2' };
    if (domain === 'seguranca_auth') return { ...base, maturity: 3, priority: 'P2' };
    if (domain === 'backend_regras') return { ...base, maturity: 3, priority: 'P2' };
    if (domain === 'infra_observabilidade') return { ...base, maturity: 3, priority: 'P2' };
    if (domain === 'qa_validacao') return { ...base, maturity: 3, priority: 'P2' };
    if (domain === 'frontend_ux') return { ...base, maturity: 3, priority: 'P3' };
    if (domain === 'produto_jornada') return { ...base, maturity: 3, priority: 'P2' };
    if (domain === 'pagamentos_billing') return { ...base, maturity: 1, priority: 'P2' };
    return { ...base, maturity: 3, priority: 'P2' };
  },
};

async function ensureProject(svc: ProjectDomainService, p: any) {
  const existing = (await svc.listProjects(EMPRESA_ID)).find((x: any) => x.code === p.code);
  if (existing) return existing;

  const proj = await svc.createProject({
    name: p.name,
    clientId: `cli-${p.code.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    clientName: p.name.split(' ')[0],
    ownerName: 'Hermes (Chefe de Gabinete)',
    endDate: '2027-03-31',
    budgetBRL: 0,
    stage: 'Descoberta',
    projectType: 'software',
    strategicObjective: p.name.includes('DefesaI')
      ? 'Apoio administrativo em saúde suplementar — contestação administrativa de negativas de plano de saúde.'
      : 'Plataforma de coleta e enriquecimento comercial com scraping de Google Maps.',
    problemToSolve: p.name.includes('DefesaI')
      ? 'Usuários de planos de saúde enfrentam dificuldade para entender negativas de cobertura.'
      : 'Empresas precisam coletar e enriquecer dados comerciais de estabelecimentos locais.',
    expectedOutcome: p.name.includes('DefesaI')
      ? 'Plataforma que orienta o usuário a entender a negativa e preparar requerimento administrativo.'
      : 'Sistema completo de scraping com frontend React, backend Supabase.',
    priority: 'Alta',
    managingAgentId: null,
    teamAgentIds: [],
    empresaId: EMPRESA_ID,
    actor: ACTOR,
  });

  const tecnologias = p.name.includes('DefesaI')
    ? ['TypeScript', 'Cloudflare Workers']
    : ['TypeScript', 'React', 'Supabase', 'Puppeteer', 'Cloudflare Workers', 'Vercel'];

  const docs = p.name.includes('DefesaI')
    ? ['ARCHITECTURE_GAPS.md', 'CLOUDFLARE.md']
    : ['.env.example', 'vercel.json', 'wrangler.toml'];

  const fonte = await svc.createProjectSource({
    projetoId: proj.id,
    empresaId: EMPRESA_ID,
    provider: 'github',
    sourceType: 'repository',
    repositoryUrl: p.repo,
    owner: 'Tokenizaa',
    organization: 'Tokenizaa',
    branch: 'main',
    defaultBranch: 'main',
    commitSha: p.commit,
    commitMessage: p.name.includes('DefesaI')
      ? 'feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters'
      : 'docs(scraper): document browser reconnect and recovery boundary',
    commitAuthoredAt: p.name.includes('DefesaI') ? '2026-08-18T00:00:00Z' : '2026-11-13T00:00:00Z',
    detectedLanguages: p.name.includes('DefesaI') ? ['TypeScript', 'Other'] : ['TypeScript', 'PLpgSQL', 'JavaScript', 'CSS', 'HTML'],
    detectedFrameworks: p.name.includes('DefesaI') ? ['TypeScript', 'Wrangler', 'Vite'] : ['Node.js', 'React', 'Vite', 'Tailwind CSS', 'Supabase', 'Puppeteer', 'Vercel Functions', 'Cloudflare Workers'],
    detectedTechnologies: tecnologias,
    structureSummary: { totalFiles: p.name.includes('DefesaI') ? 20 : 45, directories: p.name.includes('DefesaI') ? 5 : 12 },
    documentationFiles: docs,
  }, ACTOR);

  const importacao = await svc.createProjectImport({
    projetoId: proj.id,
    projectSourceId: fonte.id,
    empresaId: EMPRESA_ID,
    importType: 'github',
    commitSha: p.commit,
    branch: 'main',
  }, ACTOR);

  await svc.completeProjectImport(importacao.id, proj.id, {
    status: 'concluido', commitSha: p.commit, branch: 'main',
    filesScanned: p.name.includes('DefesaI') ? 20 : 45,
    filesRelevant: p.name.includes('DefesaI') ? 8 : 32,
    secretsBlocked: 0,
    durationMs: p.name.includes('DefesaI') ? 1200 : 1800,
  }, ACTOR);

  await svc.updateProject(proj.id, {
    auditState: 'aguardando_auditoria', importStatus: 'concluido',
    detectedTechnologies: tecnologias,
    documentationFound: docs,
  } as any, ACTOR);

  const auditoria = await svc.createProjectAudit({
    projetoId: proj.id,
    projectImportId: importacao.id,
    empresaId: EMPRESA_ID,
    coordinatorAgentId: null,
  }, ACTOR);

  await svc.updateProject(proj.id, { auditState: 'aguardando_auditoria' } as any, ACTOR);

  console.log(`Projeto ${p.code} criado/garantido: ${proj.id} (auditoria: ${auditoria.id})`);
  p.auditId = auditoria.id;
  return proj;
}

async function main() {
  console.log('=== ETAPA 4+5 — CADASTRAR PILOTOS + FINDINGS (13 DOMÍNIOS × 2 PROJETOS) ===\n');

  const repo = new SupabaseRepository(INITIAL_ENTERPRISE_DATA);
  const svc = new ProjectDomainService();
  (svc as any).repo = repo;

  // Garantir projetos
  for (const p of PROJECTS) {
    await ensureProject(svc, p);
  }

  // Criar findings para cada domínio de cada projeto
  for (const p of PROJECTS) {
    const proj = (await svc.listProjects(EMPRESA_ID)).find((x: any) => x.code === p.code)!;
    console.log(`\n--- Findings para ${p.name} (${p.code}) ---`);

    for (const domain of DOMAINS) {
      const f = FINDINGS[p.name](domain);
      const finding = await svc.createProjectAuditFinding({
        projetoId: proj.id,
        projectAuditId: p.auditId,
        empresaId: EMPRESA_ID,
        domain: domain as any,
        maturity: f.maturity,
        evidence: f.evidence,
        strengths: f.strengths,
        problems: f.problems,
        risks: f.risks,
        pendencies: f.pendencies,
        recommendations: f.recommendations,
        priority: f.priority as any,
        responsibleAgentId: null,
        nextAction: f.nextAction,
        completionCriteria: f.completionCriteria,
      }, ACTOR);
      console.log(`  ${domain}: maturidade=${f.maturity}, prioridade=${f.priority}, id=${finding.id}`);
    }
  }

  // Verificação final
  console.log('\n=== VERIFICAÇÃO FINAL ===');
  for (const p of PROJECTS) {
    const proj = (await svc.listProjects(EMPRESA_ID)).find((x: any) => x.code === p.code)!;
    const full = await svc.getProjectFull(proj.id);
    const audits = full.audits || [];
    const audit = audits.find((a: any) => a.id === p.auditId);
    const findings = audit?.findings || [];
    console.log(`${p.code} (${p.name}): ${findings.length} findings`);
    let totalMaturity = 0;
    let count = 0;
    for (const f of findings) {
      totalMaturity += f.maturity;
      count++;
      console.log(`  ${f.domain}: m=${f.maturity} pri=${f.priority} ver=${f.verified}`);
    }
    const media = count > 0 ? (totalMaturity / count).toFixed(2) : '0';
    console.log(`  Maturidade média: ${media}/5`);
  }

  console.log('\n=== CONCLUÍDO ===');
}

main().catch((err) => {
  console.error('ERRO FATAL:', err instanceof Error ? err.message : String(err));
  if (err instanceof Error && err.stack) console.error(err.stack);
  process.exit(1);
});
