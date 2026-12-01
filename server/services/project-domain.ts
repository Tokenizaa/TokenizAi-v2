// ============================================================================
// TokenizAi V2 — Serviço de Domínio de Projetos
// Fonte de verdade transacional: Supabase.
// ============================================================================
import type {
  ProjectRecord,
  ProjectStage,
  ProjectComponent,
  ProjectDatabase,
  ProjectInfrastructure,
  ProjectIntegration,
} from '../../src/types/platform.ts';
import { INITIAL_ENTERPRISE_DATA } from '../../src/data/enterpriseSeed.ts';
import { SupabaseRepository } from '../supabase/repository.ts';
import {
  getSupabaseAdmin,
  createSupabaseUserClient,
  type SupabaseUser,
} from '../supabase.ts';
import { appendAudit } from '../persistence.ts';

// ---------------------------------------------------------------------------
// Tipos de domínio
// ---------------------------------------------------------------------------

export type ProjectSourceProvider = 'github' | 'local' | 'manual';
export type ProjectSourceType = 'repository' | 'directory' | 'snapshot';
export type ProjectImportType = 'github' | 'local' | 'manual';
export type ProjectImportStatus = 'pendente' | 'em_andamento' | 'concluido' | 'falhou' | 'cancelado';
export type ProjectAuditStatus = 'pendente' | 'em_andamento' | 'consolidando' | 'concluido' | 'falhou' | 'bloqueado';
export type ProjectDomain = 'produto_jornada' | 'frontend_ux' | 'backend_regras' | 'dados_isolamento' | 'seguranca_auth' | 'inteligencia_dominio' | 'pagamentos_billing' | 'posicionamento_copy' | 'aquisicao_canais' | 'ip_licencas' | 'privacidade_conformidade' | 'infra_observabilidade' | 'qa_validacao';
export type FindingPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type ExecutionPlanStatus = 'rascunho' | 'aprovado' | 'em_execucao' | 'concluido' | 'bloqueado' | 'arquivado';
export type PlanStepStatus = 'pendente' | 'em_andamento' | 'concluido' | 'bloqueado' | 'cancelado';

export interface ProjectSourceInput {
  projetoId: string;
  empresaId?: string;
  provider: ProjectSourceProvider;
  sourceType: ProjectSourceType;
  repositoryUrl?: string;
  owner?: string;
  organization?: string;
  branch?: string;
  defaultBranch?: string;
  commitSha?: string;
  commitMessage?: string;
  commitAuthoredAt?: string;
  localPath?: string;
  detectedLanguages?: string[];
  detectedFrameworks?: string[];
  detectedTechnologies?: string[];
  structureSummary?: Record<string, any>;
  documentationFiles?: string[];
}

export interface ProjectImportInput {
  projetoId: string;
  projectSourceId?: string;
  empresaId?: string;
  importType: ProjectImportType;
  commitSha?: string;
  branch?: string;
}

export interface ProjectAuditInput {
  projetoId: string;
  projectImportId?: string;
  empresaId?: string;
  coordinatorAgentId?: string;
}

export interface ProjectAuditFindingInput {
  projetoId: string;
  projectAuditId?: string;
  empresaId?: string;
  domain: ProjectDomain;
  maturity?: number;
  evidence?: string[];
  strengths?: string[];
  problems?: string[];
  risks?: string[];
  pendencies?: string[];
  recommendations?: string[];
  priority?: FindingPriority;
  responsibleAgentId?: string;
  nextAction?: string;
  completionCriteria?: string;
}

export interface ProjectTeamAssignmentInput {
  projetoId: string;
  empresaId?: string;
  agenteEmpresarialId?: string;
  agenteRuntimeId?: string;
  papel: string;
  responsavel?: boolean;
}

export interface ProjectExecutionPlanInput {
  projetoId: string;
  empresaId?: string;
  projectAuditId?: string;
  title: string;
  description?: string;
  strategicObjective?: string;
  expectedOutcome?: string;
  priority?: FindingPriority;
}

export interface ProjectExecutionPlanStepInput {
  planId: string;
  title: string;
  description?: string;
  priority?: FindingPriority;
  assigneeAgentId?: string;
  dueDate?: string;
  acceptanceCriteria?: string[];
  dependsOnStepId?: string;
}

// ---------------------------------------------------------------------------
// Novos tipos de domínio (migracao 014 — modelo de conhecimento)
// ---------------------------------------------------------------------------

export interface ProjectComponentInput {
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: string;
  descricao?: string;
  responsabilidade?: string;
  tecnologias?: string[];
  frameworks?: string[];
  caminhoCodigo?: string;
  repositorioId?: string | null;
  enderecoPublico?: string | null;
  estadoOperacional?: string;
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia?: string[];
}

export interface ProjectDatabaseInput {
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: string;
  provedor?: string | null;
  url?: string | null;
  ambiente?: string;
  schemaNome?: string | null;
  tabelas?: any[];
  migrations?: any[];
  rlsHabilitada?: boolean;
  acessoRestrito?: boolean;
  contemDadosSensiveis?: boolean;
  dadosSinteticosApenas?: boolean;
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia?: string[];
}

export interface ProjectInfrastructureInput {
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: string;
  provedor?: string | null;
  ambiente?: string;
  urlPublica?: string | null;
  configuracaoArquivo?: string | null;
  variaveisAmbiente?: string[];
  secretsConfigurados?: string[];
  ciCd?: string[];
  ultimoDeploy?: string | null;
  versaoAtual?: string | null;
  estadoOperacional?: string;
  analisadoPor?: string | null;
  evidencia?: string[];
}

export interface ProjectIntegrationInput {
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: string;
  provedor?: string | null;
  descricao?: string | null;
  endpointUrl?: string | null;
  autenticacao?: string;
  credencialExpostaCliente?: boolean;
  dadosSensiveis?: boolean;
  webhookConfigurado?: boolean;
  webhookAssinado?: boolean;
  estadoOperacional?: string;
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia?: string[];
}

// ---------------------------------------------------------------------------
// Serviço de domínio
// ---------------------------------------------------------------------------

export class ProjectDomainService {
  private repo: SupabaseRepository;

  constructor() {
    this.repo = new SupabaseRepository(INITIAL_ENTERPRISE_DATA);
  }

  // ------------------------------------------------------------------
  // Projetos (estendendo o registro empresarial com metadados técnicos)
  // ------------------------------------------------------------------

  async listProjects(empresaId?: string | null): Promise<ProjectRecord[]> {
    const projects = await this.repo.listProjects();
    if (empresaId) {
      // Filtro por empresa seria feito via project_sources/team_assignments;
      // aqui retornamos todos e deixamos o caller filtrar se necessário.
    }
    return projects as ProjectRecord[];
  }

  async getProject(id: string): Promise<ProjectRecord | null> {
    const projects = await this.repo.listProjects();
    const found = (projects as any[]).find((p) => p.id === id);
    if (!found) return null;
    // Carrega fontes vinculadas
    const sources = await this.repo.listProjectSources(id);
    // Carrega última importação
    const imports = await this.repo.listProjectImports(id);
    // Carrega auditorias
    const audits = await this.repo.listProjectAudits(id);
    // Carrega equipes
    const teams = await this.repo.listProjectTeamAssignments(id);
    // Carrega planos de execução
    const plans = await this.repo.listProjectExecutionPlans(id);
    // Carrega componentes, bancos, infraestrutura, integrações
    const components = await this.repo.listProjectComponents(id);
    const databases = await this.repo.listProjectDatabases(id);
    const infrastructure = await this.repo.listProjectInfrastructure(id);
    const integrations = await this.repo.listProjectIntegrations(id);

    return {
      ...found,
      projectSources: sources,
      projectImports: imports,
      projectAudits: audits,
      projectTeams: teams,
      executionPlans: plans,
      projectComponents: components,
      projectDatabases: databases,
      projectInfrastructure: infrastructure,
      projectIntegrations: integrations,
    } as ProjectRecord & {
      projectSources?: any[];
      projectImports?: any[];
      projectAudits?: any[];
      projectTeams?: any[];
      executionPlans?: any[];
      projectComponents?: any[];
      projectDatabases?: any[];
      projectInfrastructure?: any[];
      projectIntegrations?: any[];
    };
  }

  async createProject(input: {
    name: string;
    clientId: string;
    clientName: string;
    ownerName: string;
    endDate?: string;
    budgetBRL?: number;
    stage?: ProjectStage;
    projectType?: ProjectRecord['projectType'];
    strategicObjective?: string;
    problemToSolve?: string;
    expectedOutcome?: string;
    priority?: 'Baixa' | 'Media' | 'Alta' | 'Critica';
    managingAgentId?: string | null;
    teamAgentIds?: string[];
    empresaId?: string;
    actor: string;
  }): Promise<ProjectRecord> {
    const nextNum = 220 + (await this.repo.listProjects()).length;
    const project: ProjectRecord = {
      id: `proj-${Date.now()}`,
      code: `PRJ-${nextNum}`,
      name: input.name.trim(),
      clientId: input.clientId,
      clientName: input.clientName,
      stage: input.stage || 'Descoberta',
      ownerName: input.ownerName.trim(),
      startDate: new Date().toISOString().slice(0, 10),
      endDate: input.endDate || '2027-01-30',
      progress: 10,
      budgetBRL: input.budgetBRL > 0 ? input.budgetBRL : 65000,
      spentBRL: 0,
      deliverables: [],
      activities: [],
      projectType: input.projectType,
      auditState: 'nao_iniciado',
      importStatus: 'pendente',
      strategicObjective: input.strategicObjective,
      problemToSolve: input.problemToSolve,
      expectedOutcome: input.expectedOutcome,
      priority: input.priority,
      managingAgentId: input.managingAgentId || null,
      teamAgentIds: input.teamAgentIds || [],
    };

    const created = await this.repo.createProject(project);
    if (!created) {
      throw new Error('Falha ao criar projeto no Supabase.');
    }

    // Auditoria
    appendAudit(
      input.actor,
      `Criou projeto ${created.code} (${created.name})`,
      created.code,
      'Plataforma',
    );

    return created as ProjectRecord;
  }

  async updateProject(
    id: string,
    patch: Partial<ProjectRecord>,
    actor?: string,
  ): Promise<ProjectRecord | null> {
    const updated = await this.repo.updateProject(id, patch);
    if (!updated) return null;
    if (actor) {
      appendAudit(actor, `Atualizou projeto ${id}`, id, 'Plataforma');
    }
    return updated as ProjectRecord;
  }

  async deleteProject(id: string, actor?: string): Promise<boolean> {
    const ok = await this.repo.deleteProject(id);
    if (ok && actor) {
      appendAudit(actor, `Excluiu projeto ${id}`, id, 'Segurança');
    }
    return ok;
  }

  // ------------------------------------------------------------------
  // Project Sources
  // ------------------------------------------------------------------

  async createProjectSource(input: ProjectSourceInput, actor: string): Promise<any> {
    const source = await this.repo.createProjectSource({
      id: `src-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      provider: input.provider,
      source_type: input.sourceType,
      repository_url: input.repositoryUrl || null,
      owner: input.owner || null,
      organization: input.organization || null,
      branch: input.branch || null,
      default_branch: input.defaultBranch || null,
      commit_sha: input.commitSha || null,
      commit_message: input.commitMessage || null,
      commit_authored_at: input.commitAuthoredAt || null,
      local_path: input.localPath || null,
      detected_languages: input.detectedLanguages || [],
      detected_frameworks: input.detectedFrameworks || [],
      detected_technologies: input.detectedTechnologies || [],
      structure_summary: input.structureSummary || {},
      documentation_files: input.documentationFiles || [],
      import_status: 'pendente',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(actor, `Vinculou fonte ao projeto ${input.projetoId} (${input.provider})`, input.projetoId, 'Plataforma');

    // Atualiza estado de importação do projeto
    await this.repo.updateProject(input.projetoId, {
      auditState: 'importando',
      importStatus: 'em_andamento',
    } as any);

    return source;
  }

  async updateProjectSource(
    id: string,
    patch: any,
    actor?: string,
  ): Promise<any | null> {
    const updated = await this.repo.updateProjectSource(id, patch);
    if (actor) {
      appendAudit(actor, `Atualizou fonte de projeto ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  // ------------------------------------------------------------------
  // Project Imports
  // ------------------------------------------------------------------

  async createProjectImport(input: ProjectImportInput, actor: string): Promise<any> {
    const importacao = await this.repo.createProjectImport({
      id: `imp-${Date.now()}`,
      projeto_id: input.projetoId,
      project_source_id: input.projectSourceId || null,
      empresa_id: input.empresaId || null,
      import_type: input.importType,
      status: 'pendente',
      started_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(actor, `Iniciou importação ${input.importType} para projeto ${input.projetoId}`, input.projetoId, 'Plataforma');

    return importacao;
  }

  async updateProjectImport(
    id: string,
    patch: any,
    actor?: string,
  ): Promise<any | null> {
    const updated = await this.repo.updateProjectImport(id, patch);
    if (actor) {
      appendAudit(actor, `Atualizou importação ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async completeProjectImport(
    importId: string,
    projetoId: string,
    result: {
      status: ProjectImportStatus;
      commitSha?: string;
      branch?: string;
      filesScanned?: number;
      filesRelevant?: number;
      secretsBlocked?: number;
      errorMessage?: string;
      durationMs?: number;
    },
    actor: string,
  ): Promise<any> {
    const update: any = {
      status: result.status,
      finished_at: new Date().toISOString(),
      commit_sha: result.commitSha || null,
      branch: result.branch || null,
      files_scanned: result.filesScanned || 0,
      files_relevant: result.filesRelevant || 0,
      secrets_blocked: result.secretsBlocked || 0,
      error_message: result.errorMessage || null,
      duration_ms: result.durationMs || null,
      updated_at: new Date().toISOString(),
    };

    if (result.durationMs !== undefined) {
      update.duration_ms = result.durationMs;
    }

    const updated = await this.repo.updateProjectImport(importId, update);

    // Atualiza o projeto com o estado de importação
    const newAuditState = result.status === 'concluido' ? 'importado' : 'nao_iniciado';
    const newImportStatus = result.status === 'concluido' ? 'concluido' : 'falhou';
    await this.repo.updateProject(projetoId, {
      auditState: newAuditState,
      importStatus: newImportStatus,
      lastImportedAt: new Date().toISOString(),
    } as any);

    appendAudit(
      actor,
      `Importação ${result.status} para projeto ${projetoId}`,
      projetoId,
      'Plataforma',
    );

    // Se concluiu com sucesso, dispara pré-auditoria automaticamente
    if (result.status === 'concluido') {
      // O caller deve chamar startProjectAudit separadamente
    }

    return updated;
  }

  // ------------------------------------------------------------------
  // Project Audits
  // ------------------------------------------------------------------

  async createProjectAudit(input: ProjectAuditInput, actor: string): Promise<any> {
    const auditoria = await this.repo.createProjectAudit({
      id: `aud-${Date.now()}`,
      projeto_id: input.projetoId,
      project_import_id: input.projectImportId || null,
      empresa_id: input.empresaId || null,
      status: 'pendente',
      coordinator_agent_id: input.coordinatorAgentId || null,
      overall_maturity: null,
      executive_report: null,
      findings_summary: {},
      unresolved_questions: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    // Atualiza estado do projeto
    await this.repo.updateProject(input.projetoId, {
      auditState: 'aguardando_auditoria',
    } as any);

    appendAudit(actor, `Criou auditoria para projeto ${input.projetoId}`, input.projetoId, 'Plataforma');

    return auditoria;
  }

  async updateProjectAudit(
    id: string,
    patch: any,
    actor?: string,
  ): Promise<any | null> {
    const updated = await this.repo.updateProjectAudit(id, patch);
    if (actor) {
      appendAudit(actor, `Atualizou auditoria ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async completeProjectAudit(
    auditId: string,
    projetoId: string,
    result: {
      status: ProjectAuditStatus;
      overallMaturity?: number;
      executiveReport?: string;
      findingsSummary?: Record<string, any>;
      unresolvedQuestions?: string[];
    },
    actor: string,
  ): Promise<any> {
    const update: any = {
      status: result.status,
      finished_at: new Date().toISOString(),
      overall_maturity: result.overallMaturity ?? null,
      executive_report: result.executiveReport || null,
      findings_summary: result.findingsSummary || {},
      unresolved_questions: result.unresolvedQuestions || [],
      updated_at: new Date().toISOString(),
    };

    if (result.startedAt) {
      update.started_at = result.startedAt;
    }

    const updated = await this.repo.updateProjectAudit(auditId, update);

    // Atualiza estado do projeto
    const newState =
      result.status === 'concluido'
        ? 'consolidando'
        : result.status === 'falhou'
          ? 'bloqueado'
          : 'em_auditoria';
    await this.repo.updateProject(projetoId, {
      auditState: newState,
    } as any);

    appendAudit(
      actor,
      `Auditoria ${result.status} para projeto ${projetoId}`,
      projetoId,
      'Plataforma',
    );

    return updated;
  }

  // ------------------------------------------------------------------
  // Project Audit Findings
  // ------------------------------------------------------------------

  async createProjectAuditFinding(input: ProjectAuditFindingInput, actor: string): Promise<any> {
    const finding = await this.repo.createProjectAuditFinding({
      id: `fnd-${Date.now()}`,
      projeto_id: input.projetoId,
      project_audit_id: input.projectAuditId || null,
      empresa_id: input.empresaId || null,
      domain: input.domain,
      maturity: input.maturity ?? 0,
      evidence: input.evidence || [],
      strengths: input.strengths || [],
      problems: input.problems || [],
      risks: input.risks || [],
      pendencies: input.pendencies || [],
      recommendations: input.recommendations || [],
      priority: input.priority || 'P3',
      responsible_agent_id: input.responsibleAgentId || null,
      next_action: input.nextAction || null,
      completion_criteria: input.completionCriteria || null,
      verified: false,
      verified_by: null,
      verified_at: null,
      verificado_operacionalmente: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(
      actor,
      `Descoberta de auditoria (${input.domain}) para projeto ${input.projetoId}`,
      input.projetoId,
      'Plataforma',
    );

    return finding;
  }

  async verifyProjectAuditFinding(
    findingId: string,
    verifiedBy: string,
    verified: boolean,
  ): Promise<any | null> {
    return this.repo.updateProjectAuditFinding(findingId, {
      verified,
      verified_by: verifiedBy,
      verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  // ------------------------------------------------------------------
  // Project Team Assignments
  // ------------------------------------------------------------------

  async createProjectTeamAssignment(input: ProjectTeamAssignmentInput, actor: string): Promise<any> {
    const assignment = await this.repo.createProjectTeamAssignment({
      id: `tma-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      agente_empresarial_id: input.agenteEmpresarialId || null,
      agente_runtime_id: input.agenteRuntimeId || null,
      papel: input.papel,
      responsavel: input.responsavel ?? false,
      alocado_em: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(
      actor,
      `Atribuiu ${input.papel} ao projeto ${input.projetoId}`,
      input.projetoId,
      'Plataforma',
    );

    return assignment;
  }

  async listProjectTeamAssignments(projetoId: string, empresaId?: string | null): Promise<any[]> {
    return this.repo.listProjectTeamAssignments(projetoId, empresaId);
  }

  // ------------------------------------------------------------------
  // Project Execution Plans
  // ------------------------------------------------------------------

  async createProjectExecutionPlan(input: ProjectExecutionPlanInput, actor: string): Promise<any> {
    const plan = await this.repo.createProjectExecutionPlan({
      id: `pln-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      project_audit_id: input.projectAuditId || null,
      status: 'rascunho',
      title: input.title,
      description: input.description || null,
      strategic_objective: input.strategicObjective || null,
      expected_outcome: input.expectedOutcome || null,
      priority: input.priority || 'P2',
      approver_user_id: null,
      approved_at: null,
      decision_note: null,
      started_at: null,
      finished_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(
      actor,
      `Criou plano de execução "${input.title}" para projeto ${input.projetoId}`,
      input.projetoId,
      'Plataforma',
    );

    return plan;
  }

  async approveProjectExecutionPlan(
    planId: string,
    approverUserId: string,
    decisionNote?: string,
  ): Promise<any | null> {
    return this.repo.updateProjectExecutionPlan(planId, {
      status: 'aprovado',
      approver_user_id: approverUserId,
      approved_at: new Date().toISOString(),
      decision_note: decisionNote || null,
      updated_at: new Date().toISOString(),
    });
  }

  // ------------------------------------------------------------------
  // Project Execution Plan Steps
  // ------------------------------------------------------------------

  async createProjectExecutionPlanStep(input: ProjectExecutionPlanStepInput, actor: string): Promise<any> {
    const step = await this.repo.createProjectExecutionPlanStep({
      id: `stp-${Date.now()}`,
      plan_id: input.planId,
      title: input.title,
      description: input.description || null,
      status: 'pendente',
      priority: input.priority || 'P3',
      assignee_agent_id: input.assigneeAgentId || null,
      due_date: input.dueDate || null,
      progress: 0,
      acceptance_criteria: input.acceptanceCriteria || [],
      depends_on_step_id: input.dependsOnStepId || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    appendAudit(actor, `Criou etapa de plano ${input.title}`, input.planId, 'Plataforma');

    return step;
  }

  // ------------------------------------------------------------------
  // Project Components (migracao 014)
  // ------------------------------------------------------------------

  async createProjectComponent(input: ProjectComponentInput, actor: string): Promise<any> {
    const component = await this.repo.createProjectComponent({
      id: `cmp-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      nome: input.nome,
      tipo: input.tipo,
      descricao: input.descricao || null,
      responsabilidade: input.responsabilidade || null,
      tecnologias: input.tecnologias || [],
      frameworks: input.frameworks || [],
      caminho_codigo: input.caminhoCodigo || null,
      repositorio_id: input.repositorioId || null,
      endereco_publico: input.enderecoPublico || null,
      estado_operacional: input.estadoOperacional || 'desconhecido',
      ultima_analise_em: input.ultimaAnaliseEm || null,
      analisado_por: input.analisadoPor || null,
      evidencia: input.evidencia || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    appendAudit(actor, `Criou componente "${input.nome}" ao projeto ${input.projetoId}`, input.projetoId, 'Plataforma');
    return component;
  }

  async listProjectComponents(projetoId: string, empresaId?: string | null): Promise<any[]> {
    return this.repo.listProjectComponents(projetoId, empresaId);
  }

  async updateProjectComponent(id: string, patch: any, actor?: string): Promise<any | null> {
    const updated = await this.repo.updateProjectComponent(id, patch);
    if (actor && updated) {
      appendAudit(actor, `Atualizou componente ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async deleteProjectComponent(id: string, actor?: string): Promise<boolean> {
    const ok = await this.repo.deleteProjectComponent(id);
    if (ok && actor) {
      appendAudit(actor, `Excluiu componente ${id}`, id, 'Plataforma');
    }
    return ok;
  }

  // ------------------------------------------------------------------
  // Project Databases (migracao 014)
  // ------------------------------------------------------------------

  async createProjectDatabase(input: ProjectDatabaseInput, actor: string): Promise<any> {
    const database = await this.repo.createProjectDatabase({
      id: `db-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      nome: input.nome,
      tipo: input.tipo,
      provedor: input.provedor || null,
      url: input.url || null,
      ambiente: input.ambiente || 'nao_informado',
      schema_nome: input.schemaNome || null,
      tabelas: input.tabelas || [],
      migrations: input.migrations || [],
      rls_habilitada: input.rlsHabilitada ?? false,
      acesso_restrito: input.acessoRestrito ?? true,
      contem_dados_sensiveis: input.contemDadosSensiveis ?? false,
      dados_sinteticos_apenas: input.dadosSinteticosApenas ?? true,
      ultima_analise_em: input.ultimaAnaliseEm || null,
      analisado_por: input.analisadoPor || null,
      evidencia: input.evidencia || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    appendAudit(actor, `Criou banco de dados "${input.nome}" ao projeto ${input.projetoId}`, input.projetoId, 'Plataforma');
    return database;
  }

  async listProjectDatabases(projetoId: string, empresaId?: string | null): Promise<any[]> {
    return this.repo.listProjectDatabases(projetoId, empresaId);
  }

  async updateProjectDatabase(id: string, patch: any, actor?: string): Promise<any | null> {
    const updated = await this.repo.updateProjectDatabase(id, patch);
    if (actor && updated) {
      appendAudit(actor, `Atualizou banco de dados ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async deleteProjectDatabase(id: string, actor?: string): Promise<boolean> {
    const ok = await this.repo.deleteProjectDatabase(id);
    if (ok && actor) {
      appendAudit(actor, `Excluiu banco de dados ${id}`, id, 'Plataforma');
    }
    return ok;
  }

  // ------------------------------------------------------------------
  // Project Infrastructure (migracao 014)
  // ------------------------------------------------------------------

  async createProjectInfrastructure(input: ProjectInfrastructureInput, actor: string): Promise<any> {
    const infrastructure = await this.repo.createProjectInfrastructure({
      id: `infra-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      nome: input.nome,
      tipo: input.tipo,
      provedor: input.provedor || null,
      ambiente: input.ambiente || 'nao_informado',
      url_publica: input.urlPublica || null,
      configuracao_arquivo: input.configuracaoArquivo || null,
      variaveis_ambiente: input.variaveisAmbiente || [],
      secrets_configurados: input.secretsConfigurados || [],
      ci_cd: input.ciCd || [],
      ultimo_deploy: input.ultimoDeploy || null,
      versao_atual: input.versaoAtual || null,
      estado_operacional: input.estadoOperacional || 'desconhecido',
      analisado_por: input.analisadoPor || null,
      evidencia: input.evidencia || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    appendAudit(actor, `Criou infraestrutura "${input.nome}" ao projeto ${input.projetoId}`, input.projetoId, 'Plataforma');
    return infrastructure;
  }

  async listProjectInfrastructure(projetoId: string, empresaId?: string | null): Promise<any[]> {
    return this.repo.listProjectInfrastructure(projetoId, empresaId);
  }

  async updateProjectInfrastructure(id: string, patch: any, actor?: string): Promise<any | null> {
    const updated = await this.repo.updateProjectInfrastructure(id, patch);
    if (actor && updated) {
      appendAudit(actor, `Atualizou infraestrutura ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async deleteProjectInfrastructure(id: string, actor?: string): Promise<boolean> {
    const ok = await this.repo.deleteProjectInfrastructure(id);
    if (ok && actor) {
      appendAudit(actor, `Excluiu infraestrutura ${id}`, id, 'Plataforma');
    }
    return ok;
  }

  // ------------------------------------------------------------------
  // Project Integrations (migracao 014)
  // ------------------------------------------------------------------

  async createProjectIntegration(input: ProjectIntegrationInput, actor: string): Promise<any> {
    const integration = await this.repo.createProjectIntegration({
      id: `int-${Date.now()}`,
      projeto_id: input.projetoId,
      empresa_id: input.empresaId || null,
      nome: input.nome,
      tipo: input.tipo,
      provedor: input.provedor || null,
      descricao: input.descricao || null,
      endpoint_url: input.endpointUrl || null,
      autenticacao: input.autenticacao || 'nao_informado',
      credencial_exposta_cliente: input.credencialExpostaCliente ?? false,
      dados_sensiveis: input.dadosSensiveis ?? false,
      webhook_configurado: input.webhookConfigurado ?? false,
      webhook_assinado: input.webhookAssinado ?? false,
      estado_operacional: input.estadoOperacional || 'desconhecido',
      ultima_analise_em: input.ultimaAnaliseEm || null,
      analisado_por: input.analisadoPor || null,
      evidencia: input.evidencia || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    appendAudit(actor, `Criou integração "${input.nome}" ao projeto ${input.projetoId}`, input.projetoId, 'Plataforma');
    return integration;
  }

  async listProjectIntegrations(projetoId: string, empresaId?: string | null): Promise<any[]> {
    return this.repo.listProjectIntegrations(projetoId, empresaId);
  }

  async updateProjectIntegration(id: string, patch: any, actor?: string): Promise<any | null> {
    const updated = await this.repo.updateProjectIntegration(id, patch);
    if (actor && updated) {
      appendAudit(actor, `Atualizou integração ${id}`, id, 'Plataforma');
    }
    return updated;
  }

  async deleteProjectIntegration(id: string, actor?: string): Promise<boolean> {
    const ok = await this.repo.deleteProjectIntegration(id);
    if (ok && actor) {
      appendAudit(actor, `Excluiu integração ${id}`, id, 'Plataforma');
    }
    return ok;
  }

  // ------------------------------------------------------------------
  // Consulta consolidada do projeto com todas as entidades relacionadas
  // ------------------------------------------------------------------

  async getProjectFull(id: string): Promise<any> {
    const project = await this.getProject(id);
    if (!project) return null;

    const sources = await this.repo.listProjectSources(id);
    const imports = await this.repo.listProjectImports(id);
    const audits = await this.repo.listProjectAudits(id);
    const teams = await this.repo.listProjectTeamAssignments(id);
    const plans = await this.repo.listProjectExecutionPlans(id);
    const components = await this.repo.listProjectComponents(id);
    const databases = await this.repo.listProjectDatabases(id);
    const infrastructure = await this.repo.listProjectInfrastructure(id);
    const integrations = await this.repo.listProjectIntegrations(id);

    // Para cada plano, carregar etapas
    const plansWithSteps = await Promise.all(
      (plans as any[]).map(async (plan) => {
        const steps = await this.repo.listProjectExecutionPlanSteps(plan.id);
        return { ...plan, steps };
      }),
    );

    // Para cada auditoria, carregar descobertas
    const auditsWithFindings = await Promise.all(
      (audits as any[]).map(async (audit) => {
        const findings = await this.repo.listProjectAuditFindings(id, audit.id);
        return { ...audit, findings };
      }),
    );

    return {
      project,
      sources,
      imports,
      audits: auditsWithFindings,
      teams,
      plans: plansWithSteps,
      components,
      databases,
      infrastructure,
      integrations,
    };
  }
}

export const projectDomainService = new ProjectDomainService();
