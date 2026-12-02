// Teste direto do fluxo de importação GitHub + pré-auditoria
// Roda sem Express, sem autenticação JWT

import { importGitHubRepository } from './server/services/github-import.ts';
import { projectDomainService } from './server/services/project-domain.ts';

const PROJECT_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
const EMPRESA_ID = null; // será determinado pelo projeto

async function main() {
  console.log('=== TESTE DE IMPORTAÇÃO GITHUB ===');
  console.log('Projeto:', PROJECT_ID);

  // 1. Importar repositório GitHub público (TokenizAi-v2)
  // API pública do GitHub permite 60 req/hora sem token
  console.log('\n1. Importando repositório Tokenizaa/TokenizAi-v2...');
  try {
    const result = await importGitHubRepository(
      '', // sem token - usa API pública
      'Tokenizaa',
      'TokenizAi-v2',
      'main'
    );
    console.log('   ✓ Importação bem-sucedida');
    console.log('   Commit:', result.commitSha.substring(0, 8));
    console.log('   Linguagens:', Object.keys(result.languages).join(', '));
    console.log('   Frameworks detectados:', result.detectedFrameworks.join(', '));
    console.log('   Arquivos relevantes:', result.structure.relevantFiles.length);
    console.log('   Documentação:', result.documentation.length);

    // 2. Criar source no Supabase
    console.log('\n2. Criando project_source...');
    const source = await projectDomainService.createProjectSource(
      {
        ...result.source,
        projetoId: PROJECT_ID,
        empresaId: EMPRESA_ID,
      },
      'Test Runner',
    );
    console.log('   ✓ Source criado:', source.id);

    // 3. Registrar importação
    console.log('\n3. Registrando importação...');
    const importacao = await projectDomainService.createProjectImport(
      {
        projetoId: PROJECT_ID,
        projectSourceId: source.id,
        empresaId: EMPRESA_ID,
        importType: 'github',
        commitSha: result.commitSha,
        branch: result.source.branch,
      },
      'Test Runner',
    );
    console.log('   ✓ Importação registrada:', importacao.id);

    // 4. Completar importação
    console.log('\n4. Completando importação...');
    await projectDomainService.completeProjectImport(
      importacao.id,
      PROJECT_ID,
      {
        status: 'concluido',
        commitSha: result.commitSha,
        branch: result.source.branch,
        filesScanned: result.structure.totalFiles,
        filesRelevant: result.structure.relevantFiles.length,
        durationMs: 0,
      },
      'Test Runner',
    );
    console.log('   ✓ Importação concluída');

    // 5. Atualizar projeto com tecnologias
    console.log('\n5. Atualizando projeto...');
    await projectDomainService.updateProject(PROJECT_ID, {
      detectedTechnologies: result.detectedFrameworks,
      auditState: 'importado',
    } as any);
    console.log('   ✓ Projeto atualizado');

    // 6. Criar auditoria
    console.log('\n6. Criando auditoria...');
    const auditoria = await projectDomainService.createProjectAudit(
      {
        projetoId: PROJECT_ID,
        projectImportId: importacao.id,
        empresaId: EMPRESA_ID,
      },
      'Test Runner',
    );
    console.log('   ✓ Auditoria criada:', auditoria.id);

    // 7. Atualizar estado para aguardando auditoria
    await projectDomainService.updateProject(PROJECT_ID, {
      auditState: 'aguardando_auditoria',
    } as any);

    console.log('\n=== FLUXO DE IMPORTAÇÃO CONCLUÍDO ===');
    console.log('Projeto pronto para pré-auditoria.');
    console.log('Auditoria ID:', auditoria.id);
    console.log('\nPróximos passos:');
    console.log('1. Chamar POST /api/enterprise/projects/:id/audit/execute');
    console.log('2. Delegar para agentes da Agency via agency_agents_delegate');
    console.log('3. Salvar descobertas via POST /api/enterprise/projects/:id/findings');
    console.log('4. Consolidar e completar auditoria');

  } catch (err) {
    console.error('ERRO:', err instanceof Error ? err.message : String(err));
    if (err instanceof Error && err.stack) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

main();