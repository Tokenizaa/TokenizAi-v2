export type NavSectionId =
  | 'executivo'
  | 'projetos'
  | 'clientes'
  | 'comercial'
  | 'produtos'
  | 'assinaturas'
  | 'financeiro'
  | 'relatorios'
  | 'ia-visao'
  | 'ia-inbox'
  | 'ia-chat'
  | 'ia-agentes'
  | 'ia-agente-detalhe'
  | 'ia-equipes'
  | 'ia-tarefas'
  | 'ia-tarefa-detalhe'
  | 'ia-execucoes'
  | 'ia-rotinas'
  | 'ia-aprovacoes'
  | 'ia-aprovacao-detalhe'
  | 'ia-custos'
  | 'ia-metas'
  | 'ia-skills'
  | 'ia-conectores'
  | 'ia-atividade'
  | 'ia-artefatos'
  | 'biblioteca'
  | 'admin';

export type NavGroup =
  | 'Empresa'
  | 'Portfólio'
  | 'Mercado'
  | 'Gestão'
  | 'Operações de IA'
  | 'Conhecimento'
  | 'Sistema';

export type ProjectStage = 'Descoberta' | 'Em Execução' | 'Revisão' | 'Entregue';

export interface ProjectDeliverable {
  id: string;
  title: string;
  owner: string;
  dueDate: string;
  done: boolean;
}

export interface ProjectActivity {
  id: string;
  author: string;
  date: string;
  summary: string;
}

export interface ProjectRecord {
  id: string;
  code: string;
  name: string;
  clientId: string;
  clientName: string;
  organizationId?: string;
  stage: ProjectStage;
  ownerName: string;
  ownerAvatar?: string;
  startDate: string;
  endDate: string;
  progress: number;
  budgetBRL: number;
  spentBRL: number;
  hermesProjectId?: string;
  deliverables: ProjectDeliverable[];
  activities: ProjectActivity[];
  // Modelo estratégico empresarial (TokenizAi V2)
  strategicObjective?: string;
  problemToSolve?: string;
  expectedOutcome?: string;
  successIndicators?: string[];
  priority?: 'Baixa' | 'Media' | 'Alta' | 'Critica';
  risksAndDependencies?: string[];
  managingAgentId?: string | null;
  teamAgentIds?: string[];
  strategicMilestones?: string[];
  linkedDocuments?: string[];
  decisionHistory?: string[];
  // Metadados de domínio técnico (migracao 012 — fontes, importação, auditoria)
  projectType?: 'software' | 'operacional' | 'estrategico' | 'concepcao' | 'outro';
  auditState?: 'nao_iniciado' | 'importando' | 'importado' | 'aguardando_auditoria' | 'em_auditoria' | 'consolidando' | 'aguardando_avaliacao_executiva' | 'em_planejamento' | 'aprovado_execucao' | 'em_execucao' | 'concluido' | 'bloqueado';
  importStatus?: 'pendente' | 'em_andamento' | 'concluido' | 'falhou';
  lastImportedAt?: string;
  executiveSummary?: string;
  maturityScore?: number;
  detectedTechnologies?: string[];
  documentationFound?: string[];
}

/**
 * Componente independente de um projeto (frontend, backend, API, extensão, worker, scraper, etc.).
 * Um projeto pode ter vários componentes, cada um com sua própria stack e estado operacional.
 */
export interface ProjectComponent {
  id: string;
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: 'frontend' | 'backend' | 'api' | 'extension' | 'worker' | 'scraper' | 'database' | 'mobile' | 'desktop' | 'outro';
  descricao?: string;
  responsabilidade?: string;
  tecnologias: string[];
  frameworks: string[];
  caminhoCodigo?: string;
  repositorioId?: string | null;
  enderecoPublico?: string | null;
  estadoOperacional: 'desconhecido' | 'nao_verificado' | 'implementado' | 'testado' | 'operacional' | 'depreciado';
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia: string[];
}

/**
 * Banco de dados ou fonte de persistência própria do projeto (separada do banco da TokenizAi).
 */
export interface ProjectDatabase {
  id: string;
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: 'supabase' | 'postgresql' | 'mysql' | 'mongodb' | 'd1' | 'kv' | 'durable_objects' | 'outro' | 'nao_informado';
  provedor?: string | null;
  url?: string | null;
  ambiente: 'desenvolvimento' | 'homologacao' | 'producao' | 'nao_informado';
  schemaNome?: string | null;
  tabelas: any[];
  migrations: any[];
  rlsHabilitada: boolean;
  acessoRestrito: boolean;
  contemDadosSensiveis: boolean;
  dadosSinteticosApenas: boolean;
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia: string[];
}

/**
 * Infraestrutura e deploy do projeto (Vercel, Cloudflare Workers, AWS, etc.).
 */
export interface ProjectInfrastructure {
  id: string;
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: 'vercel' | 'cloudflare_workers' | 'aws' | 'azure' | 'gcp' | 'docker' | 'kubernetes' | 'local' | 'outro' | 'nao_informado';
  provedor?: string | null;
  ambiente: 'desenvolvimento' | 'homologacao' | 'producao' | 'nao_informado';
  urlPublica?: string | null;
  configuracaoArquivo?: string | null;
  variaveisAmbiente: string[];
  secretsConfigurados: string[];
  ciCd: string[];
  ultimoDeploy?: string | null;
  versaoAtual?: string | null;
  estadoOperacional: 'desconhecido' | 'nao_verificado' | 'implementado' | 'testado' | 'operacional' | 'indisponível';
  analisadoPor?: string | null;
  evidencia: string[];
}

/**
 * Integração com API, provedor ou serviço externo usado pelo projeto.
 */
export interface ProjectIntegration {
  id: string;
  projetoId: string;
  empresaId?: string;
  nome: string;
  tipo: 'pagamento' | 'autenticacao' | 'scraping' | 'armazenamento' | 'notificacao' | 'analise' | 'outro' | 'nao_informado';
  provedor?: string | null;
  descricao?: string | null;
  endpointUrl?: string | null;
  autenticacao: 'chave_api' | 'jwt' | 'oauth' | 'nenhuma' | 'nao_informado';
  credencialExpostaCliente: boolean;
  dadosSensiveis: boolean;
  webhookConfigurado: boolean;
  webhookAssinado: boolean;
  estadoOperacional: 'desconhecido' | 'nao_verificado' | 'implementado' | 'testado' | 'operacional' | 'falha';
  ultimaAnaliseEm?: string | null;
  analisadoPor?: string | null;
  evidencia: string[];
}

export type ClientStatus = 'Ativo' | 'Em Implantação' | 'Em Risco' | 'Inativo';

export interface ClientInteraction {
  id: string;
  date: string;
  channel: 'Reunião' | 'E-mail' | 'Proposta' | 'Suporte';
  author: string;
  note: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  segment: string;
  cnpj: string;
  primaryContact: string;
  email: string;
  phone: string;
  accountManager: string;
  status: ClientStatus;
  mrrBRL: number;
  ltvBRL: number;
  since: string;
  products: string[];
  interactions: ClientInteraction[];
}

export type DealStage = 'Prospecção' | 'Qualificação' | 'Proposta' | 'Negociação' | 'Ganho' | 'Perdido';

export interface DealRecord {
  id: string;
  title: string;
  clientId: string;
  clientName: string;
  stage: DealStage;
  valueBRL: number;
  probability: number;
  ownerName: string;
  expectedClose: string;
  nextStep: string;
  notes: string[];
}

export type ProductCategory = 'Software SaaS' | 'Automação IA' | 'Consultoria' | 'Suporte Gerenciado';

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  billingModel: 'Recorrente Mensal' | 'Recorrente Anual' | 'Projeto Fechado' | 'Hora Técnica';
  priceBRL: number;
  marginPercent: number;
  activeClients: number;
  status: 'Ativo' | 'Em Revisão' | 'Inativo';
  description: string;
}

export type SubscriptionStatus = 'Ativa' | 'Inadimplente' | 'Em Teste' | 'Cancelada';

export interface SubscriptionPayment {
  id: string;
  date: string;
  amountBRL: number;
  method: 'Pix' | 'Boleto' | 'Cartão Corporativo';
  status: 'Pago' | 'Pendente' | 'Falhou';
}

export interface SubscriptionRecord {
  id: string;
  clientId: string;
  clientName: string;
  planName: string;
  cycle: 'Mensal' | 'Anual';
  mrrBRL: number;
  status: SubscriptionStatus;
  nextBillingDate: string;
  overdueDays: number;
  payments: SubscriptionPayment[];
}

export type FinanceEntryType = 'Receber' | 'Pagar';
export type FinanceEntryStatus = 'Liquidado' | 'Agendado' | 'Em Atraso';

export interface FinanceEntry {
  id: string;
  date: string;
  description: string;
  counterparty: string;
  category: 'Assinaturas' | 'Projetos' | 'Infraestrutura Cloud' | 'Operação IA' | 'Folha & Parceiros' | 'Impostos';
  type: FinanceEntryType;
  status: FinanceEntryStatus;
  amountBRL: number;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  trigger: string;
  action: string;
  targetAgentName: string;
  active: boolean;
  runsLast30d: number;
  lastRunAt: string;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'Diretoria Executiva' | 'Gestor Operacional' | 'Comercial & CRM' | 'Financeiro' | 'Auditor';
  department: string;
  status: 'Ativo' | 'Convidado';
  lastAccess: string;
  avatar?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  origin: 'Plataforma' | 'Hermes Adapter' | 'Segurança';
}

export interface Departamento {
  id: string;
  nome: string;
  codigo: string;
  descricao?: string;
  departamentoPaiId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgenteEmpresarial {
  id: string;
  nome: string;
  slug: string;
  divisao?: string;
  papel?: string;
  departamentoId?: string | null;
  hermesAgentId?: string | null;
  hermesProfileId?: string | null;
  status: 'ativo' | 'inativo' | 'suspenso';
  capabilities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Equipe {
  id: string;
  nome: string;
  descricao?: string;
  departamentoId?: string | null;
  liderId?: string | null;
  integrantes: string[]; // IDs de agentes_empresariais
  createdAt: string;
  updatedAt: string;
}

/* Modelo organizacional (migrations 002, 011) — esquema real do Supabase */
export type EmpresaPlano = 'basico' | 'profissional' | 'empresarial';
export type EmpresaStatus = 'ativa' | 'suspensa' | 'cancelada';

export interface EmpresaRecord {
  id: string;
  nome: string;
  codigo: string;
  cnpj?: string | null;
  email?: string | null;
  telefone?: string | null;
  plano: EmpresaPlano;
  status: EmpresaStatus;
  created_at: string;
  updated_at: string;
}

/* Agentes runtime (migration 003) — esquema real do Supabase */
export type AgenteRuntimeStatus = 'ativo' | 'inativo' | 'suspenso';
export type LifeCycleState = 'CREATED' | 'ACTIVE' | 'PAUSED' | 'TERMINATED' | 'ERROR';

export interface AgenteRuntimeRecord {
  id: string;
  nome: string;
  slug: string;
  divisao?: string | null;
  papel?: string | null;
  departamento_id?: string | null;
  status: AgenteRuntimeStatus;
  capabilities: string[];
  hermes_agent_id?: string | null;
  hermes_profile_id?: string | null;
  last_heartbeat_at?: string | null;
  life_cycle_state?: LifeCycleState | null;
  createdAt: string;
  updatedAt: string;
}

/* Eventos de ciclo de vida do agente — tabela a criar via SQL Editor */
export type AgenteLifecycleEventType =
  | 'criado'
  | 'ativado'
  | 'pausado'
  | 'retomado'
  | 'terminado'
  | 'erro'
  | 'heartbeat';

export interface AgenteLifecycleEventRecord {
  id: string;
  agente_id: string;
  tipo: AgenteLifecycleEventType;
  descricao?: string | null;
  detalhes?: Record<string, unknown> | null;
  created_at: string;
}

/* Tarefas hierarquicas (migration 005) — esquema real do Supabase */
export type TaskStatus = 'planejada' | 'em_execucao' | 'concluida' | 'cancelada' | 'bloqueada';
export type TaskPriority = 'baixa' | 'media' | 'alta' | 'critica';
export type TaskAssigneeKind = 'humano' | 'agente';

export interface TaskRecord {
  id: string;
  projeto_id?: string | null;
  parent_id?: string | null;
  titulo: string;
  descricao?: string | null;
  status: TaskStatus;
  prioridade?: TaskPriority | null;
  assignee_agent_id?: string | null;
  assignee_agent_name?: string | null;
  projeto_nome?: string | null;
  empresa_id?: string | null;
  created_at: string;
  updated_at: string;
}

/* Execuções com heartbeat (migration 006) — esquema real do Supabase */
export type ExecutionStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface ExecutionRecord {
  id: string;
  execution_id: string;
  company_id: string;
  session_id?: string | null;
  actor?: string | null;
  origin_trigger?: string | null;
  task_or_goal_id?: string | null;
  status: ExecutionStatus;
  started_at?: string | null;
  completed_at?: string | null;
  result_summary?: string | null;
  errors?: unknown;
  artifacts?: unknown[];
  costs?: Record<string, unknown>;
  next_action?: string | null;
  created_at: string;
  updated_at: string;
}

/* Orcamento — mapeado para tabela budgets (já existente no Supabase) */
export type OrcamentoPeriodo = 'Mensal' | 'Anual';
export type OrcamentoStatus = 'ativo' | 'pausado' | 'arquivado';
export type OrcamentoDataQuality = 'confirmado' | 'estimado' | 'nao_apurado' | 'indisponivel';

export interface OrcamentoRecord {
  id: string;
  empresa_id: string;
  nome: string;
  descricao?: string | null;
  periodo: OrcamentoPeriodo;
  amount_cents: number;
  spent_cents: number;
  alert_threshold_pct: number;
  data_quality?: OrcamentoDataQuality | null;
  status: OrcamentoStatus;
  created_at: string;
  updated_at: string;
}

/* Conector — tabela a criar via SQL Editor */
export type ConectorTipo = 'saas' | 'api' | 'webhook' | 'banco_dados' | 'email' | 'telefone';

export interface ConectorRecord {
  id: string;
  nome: string;
  descricao?: string | null;
  tipo: ConectorTipo;
  configuracao?: Record<string, unknown>;
  credenciais_armazenadas: boolean;
  ativo: boolean;
  empresa_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnterpriseDataState {
  projects: ProjectRecord[];
  clients: ClientRecord[];
  deals: DealRecord[];
  products: ProductRecord[];
  subscriptions: SubscriptionRecord[];
  financeEntries: FinanceEntry[];
  automations: AutomationWorkflow[];
  users: AdminUserRecord[];
  auditLogs: AuditLogEntry[];
  runs: RunRecord[];
  activities: ActivityRecord[];
  departamentos: Departamento[];
  agentesEmpresariais: AgenteEmpresarial[];
  equipes: Equipe[];
  empresas: EmpresaRecord[];
  orcamentos: OrcamentoRecord[];
  connectores: ConectorRecord[];
  agentesRuntime: AgenteRuntimeRecord[];
  agenteLifecycleEvents: AgenteLifecycleEventRecord[];
  tasks: TaskRecord[];
  executions: ExecutionRecord[];
}

export interface RunRecord {
  id: string;
  agentId?: string;
  agentName?: string;
  taskId?: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  triggerSource?: string;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number | null;
  resultSummary?: string;
  errorMessage?: string | null;
  logs?: string[];
  costCents?: number | null;
  currency?: string;
}

export interface ActivityRecord {
  id: string;
  timestamp: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  targetName?: string;
  summary?: string;
}

/* Organizational Governance Types */
export type DirectorateCode = 'CEO' | 'CCO' | 'CFO' | 'CMO' | 'COO' | 'CPO' | 'CTO';



/* Agency Agents catalog types */
export type SpecialistDivision =
  | 'Engenharia de Software'
  | 'Inteligência Artificial & ML'
  | 'Arquitetura & Cloud'
  | 'Segurança & AppSec'
  | 'Dados & Analytics'
  | 'Produto & Estratégia'
  | 'Design & UX'
  | 'Qualidade & QA'
  | 'Operações & SRE'
  | 'Finanças & Controladoria'
  | 'Comercial & Revenue Ops'
  | 'Governança & Jurídico';

export interface AgencySpecialist {
  id: string;
  slug: string;
  code: string;
  name: string;
  division: SpecialistDivision;
  archetype: string;
  summary: string;
  competencies: string[];
  knowledgeAreas: string[];
  skills: string[];
  tools: string[];
  runbook: string[];
  limitations: string[];
  recommendedAdapter: string;
}

/* Hermes Native Integration Types */
export type HermesConnectionStatus =
  | 'not_configured'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export interface HermesCapability {
  key: string;
  label: string;
  domain: string;
  route: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  available: boolean;
  requiredPermission: string;
  errorMessage: string | null;
  availableInVersion?: string;
  authState?: string;
  implementationState?: string;
}

export interface HermesIntegrationStatus {
  configured: boolean;
  connected: boolean;
  availableCapabilities: HermesCapability[];
  lastError: string | null;
  connectionStatus: HermesConnectionStatus;
  connectionLabel: string;
}

export interface HermesBotDto {
  id: string;
  name: string;
  title?: string;
  role?: string;
  profileName?: string;
  model?: string;
  division?: string;
  description?: string;
  capabilities?: string[];
  status: string;
  createdAt?: string;
  lastActivityAt?: string | null;
  avatarUrl?: string;
  team?: string;
  children?: HermesBotDto[];
  lifecycleState?: string;
  adapterType?: string;
  budgetMonthlyCents?: number | null;
  spentMonthlyCents?: number | null;
  lastHeartbeatAt?: string;
  updatedAt?: string;
  lifecycleVersion?: string | number | null;
  lifecycleError?: string | null;
  reportsTo?: string | null;
  chainOfCommand?: Array<Record<string, unknown>>;
  runtimeConfig?: Record<string, unknown>;
  permissions?: Record<string, unknown> | string[];
  access?: Record<string, unknown>;
  runtimeState?: Record<string, unknown> | null;
}

export interface HermesChatThreadDto {
  id: string;
  agentId: string;
  agentRef?: string;
  agentName: string;
  agentRole?: string;
  title?: string;
  unreadCount?: number;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  canSend?: boolean;
  conversationAgentId?: string;
  conversationState?: string;
  status?: string;
}

export interface HermesChatMessageDto {
  id: string;
  threadId: string;
  authorType: 'user' | 'agent';
  authorName: string;
  body: string;
  createdAt: string;
}

export interface HermesTaskDto {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  assigneeAgentId?: string | null;
  assigneeAgentName?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  parentId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface HermesRunDto {
  id: string;
  agentId?: string;
  agentName?: string;
  model?: string;
  provider?: string;
  taskId?: string;
  status: string;
  startedAt?: string;
  finishedAt?: string;
  resultSummary?: string;
  errorMessage?: string | null;
  costCents?: number | null;
  currency?: string;
  durationMs?: number | null;
  triggerSource?: string | null;
  issueIdentifier?: string | null;
  totalTokens?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  logs?: string[];
  events?: Array<Record<string, unknown>>;
}

export interface HermesRoutineDto {
  id: string;
  name: string;
  description?: string;
  enabled?: boolean;
  agentId?: string | null;
  agentName?: string;
  cron?: string;
  triggers?: Array<Record<string, unknown>>;
  lastRunAt?: string | null;
  lastRunStatus?: string | null;
  projectId?: string | null;
}

export interface HermesCostSummaryDto {
  totalCostCents: number;
  currency: string;
  budgetMonthlyCents?: number | null;
  dataQuality?: {
    coveragePercent?: number;
    unpricedRunsCount?: number;
  };
  byAgent?: Array<{ agentId: string; agentName: string; model?: string; costCents: number; runsCount?: number }>;
  byProject?: Array<{ projectId: string; projectName: string; costCents: number; issuesCount?: number }>;
  eventCount?: number;
}

export interface HermesActivityDto {
  id: string;
  timestamp: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  targetName?: string;
  summary?: string;
  issueId?: string | null;
  actorType?: string;
  totalCount?: number;
  deskBadgeCount?: number;
  title?: string;
  source?: string;
  status?: string;
  assigneeAgentName?: string;
  description?: string;
  countsBySourceKind?: Record<string, number>;
}

export interface HermesProjectDto {
  id: string;
  name: string;
  description?: string;
  status?: string;
  leadAgentId?: string | null;
  goalIds?: string[];
  targetDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface HermesGoalDto {
  id: string;
  title: string;
  description?: string;
  status?: string;
  level?: string;
  progressPercent?: number | null;
  ownerAgentId?: string | null;
  parentGoalId?: string | null;
}

export interface HermesApprovalDto {
  id: string;
  title: string;
  description?: string;
  status: 'pendente' | 'aprovada' | 'rejeitada' | 'revisao';
  requestedBy?: string;
  approverId?: string;
  decidedAt?: string | null;
  resourceType?: string;
  resourceId?: string;
  votes?: number;
  createdAt: string;
}

export interface HermesSkillDto {
  id: string;
  name: string;
  key?: string;
  slug?: string;
  title?: string;
  description?: string;
  version?: string;
  status?: string;
  installedAt?: string | null;
  source?: string;
  mediaKind?: string;
  authorName?: string;
  previewText?: string | null;
  issueId?: string | null;
  sizeBytes?: number | null;
  url?: string | null;
  folderPath?: string | null;
}

export interface HermesOverviewBundle {
  status: HermesIntegrationStatus;
  bots: HermesBotDto[];
  agents?: HermesBotDto[];
  tasks: HermesTaskDto[];
  runs: HermesRunDto[];
  projects?: HermesProjectDto[];
  goals?: HermesGoalDto[];
  routines: HermesRoutineDto[];
  costs: HermesCostSummaryDto | null;
  activity: HermesActivityDto[];
  chats: HermesChatThreadDto[];
  skills: HermesSkillDto[];
};

// ============================================================================
export interface HermesAttachmentDto {
  id: string;
  filename: string;
  contentType?: string;
  sizeBytes?: number;
  url?: string | null;
}

/* -------------------------------------------------------------
 * Tipos de Comunicação — DeskcommCRM (subsistema de canais)
 * Vinculados a projetos via conversations.metadata.tokenizai_projeto_id
 * ------------------------------------------------------------- */

export type CommunicationChannel = 'whatsapp' | 'meta_cloud' | 'zernio' | 'telegram' | 'webchat' | 'email';

export type MessageDirection = 'inbound' | 'outbound';

export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'sticker'
  | 'location'
  | 'contact'
  | 'reaction'
  | 'system';

export type MessageStatus = 'queued' | 'received' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'claimed' | 'ai_handling' | 'closed' | 'archived';

export type ChannelSessionStatus = 'STARTING' | 'SCAN_QR_CODE' | 'WORKING' | 'STOPPED' | 'FAILED';

export interface CommunicationContact {
  id: string;
  organizationId: string;
  name?: string | null;
  displayName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  waIdentity?: string | null; // 'phone:+E164' | 'lid:<digits>'
  waLid?: string | null;
  isBlocked: boolean;
  isAnonymized: boolean;
  tags: string[];
  source: string;
  lastActivityAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommunicationConversation {
  id: string;
  organizationId: string;
  contactId: string;
  channelSessionId: string;
  channel: CommunicationChannel;
  status: ConversationStatus;
  statusChangedAt: string;
  assignedToUserId?: string | null;
  lastInboundAt?: string | null;
  lastOutboundAt?: string | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  unreadCountForAssignee: number;
  isGroup: boolean;
  groupChatId?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  /** Id do projeto TokenizAi vinculado (via metadata.tokenizai_projeto_id) */
  tokenizaiProjectId?: string | null;
  /** Resumo do contato para exibição */
  contactName?: string | null;
  contactPhone?: string | null;
}

export interface CommunicationMessage {
  id: string;
  organizationId: string;
  conversationId: string;
  channelSessionId: string;
  contactId: string;
  externalId?: string | null;
  type: MessageType;
  direction: MessageDirection;
  status: MessageStatus;
  ack?: number | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  body?: string | null;
  mediaUrl?: string | null;
  mediaMime?: string | null;
  mediaStoragePath?: string | null;
  sentVia: 'crm' | 'external_device' | 'automation' | 'ai' | 'user' | 'system';
  sentByUserId?: string | null;
  sentAt: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CommunicationChannelSession {
  id: string;
  organizationId: string;
  provider: CommunicationChannel;
  sessionName?: string | null; // baileys_session_name ou waha_session_name
  engine?: string | null;
  status: ChannelSessionStatus;
  statusReason?: string | null;
  phoneNumber?: string | null;
  displayName?: string | null;
  lastHealthCheckAt?: string | null;
  lastStatusChangeAt: string;
  dailyMessageLimit: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface CommunicationStats {
  totalConversations: number;
  openConversations: number;
  unreadMessages: number;
  messagesToday: number;
  activeSessions: number;
}



