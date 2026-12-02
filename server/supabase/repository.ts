import type {
  AgenteEmpresarial,
  ClientRecord,
  Departamento,
  DealRecord,
  Equipe,
  EnterpriseDataState,
  FinanceEntry,
  ProductRecord,
  ProjectRecord,
  SubscriptionRecord,
} from '../../src/types/platform.ts';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config({ override: true });

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseConfigured =
  Boolean(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) && Boolean(SUPABASE_SERVICE_ROLE_KEY);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'enterprise-state.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function persistToFile(state: EnterpriseDataState): void {
  try {
    ensureDataDir();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { encoding: 'utf8' });
  } catch (err) {
    console.warn('[SupabaseRepository] Falha ao persistir estado em arquivo:', err instanceof Error ? err.message : String(err));
  }
}

function loadFromFile(): EnterpriseDataState | null {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, { encoding: 'utf8' });
      return JSON.parse(raw) as EnterpriseDataState;
    }
  } catch (err) {
    console.warn('[SupabaseRepository] Falha ao carregar estado do arquivo:', err instanceof Error ? err.message : String(err));
  }
  return null;
}

const serviceRoleHeaders = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

async function supabaseFetch(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: any,
): Promise<any> {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const opts: any = {
    method,
    headers: { ...serviceRoleHeaders },
  };
  if (body && method !== 'GET') opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${method} ${path} failed: ${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function supabaseFetchSingle(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: any,
): Promise<any> {
  const headers = { ...serviceRoleHeaders, Accept: 'application/json' };
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const opts: any = { method, headers };
  if (body && method !== 'GET') opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${method} ${path} failed: ${res.status} ${text}`);
  }
  return res.json();
}

let supabaseAdmin: any = null;

/**
 * Query builder fluente que replica o encadeamento do cliente Supabase JS
 * (.from().select().order().eq().insert().update().delete().single())
 * delegando para as funcoes REST supabaseFetch / supabaseFetchSingle ja existentes.
 * Isso corrige o defeito em que getSupabaseAdmin() retornava um objeto sem metodo .from(),
 * causando TypeError em tempo de execucao quando Supabase estava configurado.
 */
class SupabaseQueryBuilder {
  private table: string;
  private method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET';
  private params: string[] = [];
  private body?: any;
  private single = false;

  constructor(table: string) {
    this.table = table;
  }

  private addParam(key: string, value: string): void {
    this.params.push(`${key}=${encodeURIComponent(value)}`);
  }

  select(cols = '*'): this {
    this.method = 'GET';
    this.addParam('select', cols);
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }): this {
    const dir = opts?.ascending !== false ? 'asc' : 'desc';
    this.addParam('order', `${col}.${dir}`);
    return this;
  }

  eq(col: string, value: string | number): this {
    this.addParam(`${col}`, `eq.${value}`);
    return this;
  }

  insert(body: any): this {
    this.method = 'POST';
    this.body = body;
    return this;
  }

  update(patch: any): this {
    this.method = 'PATCH';
    this.body = patch;
    return this;
  }

  delete(): this {
    this.method = 'DELETE';
    return this;
  }

  single(): this {
    this.single = true;
    return this;
  }

  then(resolve: (value: any) => void): void {
    const query = this.params.length > 0 ? `?${this.params.join('&')}` : '';
    const urlPath = this.single && this.method === 'GET' ? `${this.table}${query}&single=true` : `${this.table}${query}`;

    if (this.method === 'GET') {
      supabaseFetch('GET', urlPath)
        .then((data: any) => resolve({ data, error: null }))
        .catch((err: any) => resolve({ data: null, error: err }));
    } else if (this.method === 'POST') {
      supabaseFetchSingle('POST', urlPath, this.body)
        .then((data: any) => resolve({ data, error: null }))
        .catch((err: any) => resolve({ data: null, error: err }));
    } else if (this.method === 'PATCH') {
      supabaseFetchSingle('PATCH', urlPath, this.body)
        .then((data: any) => resolve({ data, error: null }))
        .catch((err: any) => resolve({ data: null, error: err }));
    } else if (this.method === 'DELETE') {
      supabaseFetch('DELETE', urlPath)
        .then(() => resolve({ data: null, error: null }))
        .catch((err: any) => resolve({ data: null, error: err }));
    }
  }

  catch(reject: (err: any) => void): void {
    // Para compatibilidade com encadeamento .catch() em algumas chamadas
    this.then(() => {}).then(undefined, reject);
  }
}

function getSupabaseAdmin(): any {
  return {
    supabaseFetch,
    supabaseFetchSingle,
    from: (table: string) => new SupabaseQueryBuilder(table),
  };
}

/**
 * SupabaseRepository - adaptador de persistencia empresarial.
 *
 * Usa Supabase como fonte de verdade quando configurado. Quando nao esta
 * configurado (ambiente de desenvolvimento sem credenciais), opera com
 * degradacao graciosa sobre o estado em memoria passado no construtor,
 * sem fingir que a persistencia ocorreu.
 */
export class SupabaseRepository {
  private mem: EnterpriseDataState;
  private useSupabase: boolean;

  constructor(initialState: EnterpriseDataState) {
    const persisted = loadFromFile();
    this.mem = structuredClone(persisted ?? initialState);
    // Garante que todos os campos de coleção existam, mesmo que ausentes
    // no estado inicial ou no arquivo persistido.
    this.mem.projects = this.mem.projects ?? [];
    this.mem.clients = this.mem.clients ?? [];
    this.mem.deals = this.mem.deals ?? [];
    this.mem.products = this.mem.products ?? [];
    this.mem.subscriptions = this.mem.subscriptions ?? [];
    this.mem.financeEntries = this.mem.financeEntries ?? [];
    this.mem.automations = this.mem.automations ?? [];
    this.mem.users = this.mem.users ?? [];
    this.mem.auditLogs = this.mem.auditLogs ?? [];
    this.mem.runs = this.mem.runs ?? [];
    this.mem.activities = this.mem.activities ?? [];
    this.mem.departamentos = this.mem.departamentos ?? [];
    this.mem.agentesEmpresariais = this.mem.agentesEmpresariais ?? [];
    this.mem.equipes = this.mem.equipes ?? [];
    this.mem.empresas = this.mem.empresas ?? [];
    this.mem.orcamentos = this.mem.orcamentos ?? [];
    this.mem.connectores = this.mem.connectores ?? [];
    this.mem.agentesRuntime = this.mem.agentesRuntime ?? [];
    this.mem.agenteLifecycleEvents = this.mem.agenteLifecycleEvents ?? [];
    this.mem.tasks = this.mem.tasks ?? [];
    this.mem.executions = this.mem.executions ?? [];
    // Novas coleções (migracao 014 - modelo de conhecimento)
    this.mem.projectSources = this.mem.projectSources ?? [];
    this.mem.projectImports = this.mem.projectImports ?? [];
    this.mem.projectAudits = this.mem.projectAudits ?? [];
    this.mem.projectAuditFindings = this.mem.projectAuditFindings ?? [];
    this.mem.projectTeamAssignments = this.mem.projectTeamAssignments ?? [];
    this.mem.projectExecutionPlans = this.mem.projectExecutionPlans ?? [];
    this.mem.projectExecutionPlanSteps = this.mem.projectExecutionPlanSteps ?? [];
    this.mem.projectComponents = this.mem.projectComponents ?? [];
    this.mem.projectDatabases = this.mem.projectDatabases ?? [];
    this.mem.projectInfrastructure = this.mem.projectInfrastructure ?? [];
    this.mem.projectIntegrations = this.mem.projectIntegrations ?? [];
    this.useSupabase = supabaseConfigured;
    if (persisted) {
      console.log('[SupabaseRepository] Estado restaurado do arquivo de persistência.');
    } else {
      console.log('[SupabaseRepository] Estado inicializado com dados fornecidos.');
    }
  }

  isSupabaseAvailable(): boolean {
    return this.useSupabase;
  }

  // ------------------------------------------------------------------
  // Projetos
  // ------------------------------------------------------------------
  async listProjects(): Promise<ProjectRecord[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('projetos').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToProject(row));
    }
    return this.mem.projects;
  }

  async createProject(project: ProjectRecord): Promise<ProjectRecord> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('projetos')
        .insert(this.projectToRow(project))
        .select()
        .single();
      if (error) throw error;
      return this.rowToProject(data);
    }
    this.mem.projects.unshift(project);
    persistToFile(this.mem);
    return project;
  }

  async updateProject(id: string, patch: Partial<ProjectRecord>): Promise<ProjectRecord | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('projetos')
        .update(this.projectToRow(patch as ProjectRecord))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToProject(data);
    }
    const idx = this.mem.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.mem.projects[idx] = { ...this.mem.projects[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projects[idx];
  }

  async deleteProject(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `projetos?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projects.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.mem.projects.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Entregas de projeto
  // ------------------------------------------------------------------
  async listDeliverables(projectId: string): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('entregas_de_projeto')
        .select('*')
        .eq('projeto_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    const project = this.mem.projects.find((p) => p.id === projectId);
    return project?.deliverables ?? [];
  }

  async createDeliverable(deliverable: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('entregas_de_projeto')
        .insert(deliverable)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const project = this.mem.projects.find((p) => p.id === deliverable.projeto_id);
    if (project) {
      project.deliverables = project.deliverables || [];
      project.deliverables.push(deliverable);
    }
    persistToFile(this.mem);
    return deliverable;
  }

  async updateDeliverable(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('entregas_de_projeto')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    for (const project of this.mem.projects) {
      const idx = project.deliverables?.findIndex((d) => d.id === id);
      if (idx !== -1) {
        project.deliverables[idx] = { ...project.deliverables[idx], ...patch };
        return project.deliverables[idx];
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // Atividades de projeto
  // ------------------------------------------------------------------
  async listProjectActivities(projectId: string): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('atividades_de_projeto')
        .select('*')
        .eq('projeto_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    const project = this.mem.projects.find((p) => p.id === projectId);
    return project?.activities ?? [];
  }

  async createProjectActivity(activity: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('atividades_de_projeto')
        .insert(activity)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const project = this.mem.projects.find((p) => p.id === activity.projeto_id);
    if (project) {
      project.activities = project.activities || [];
      project.activities.push(activity);
    }
    persistToFile(this.mem);
    return activity;
  }

  async updateProjectActivity(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('atividades_de_projeto')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    for (const project of this.mem.projects) {
      const idx = project.activities?.findIndex((a) => a.id === id);
      if (idx !== -1) {
        project.activities[idx] = { ...project.activities[idx], ...patch };
        return project.activities[idx];
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // Departamentos
  // ------------------------------------------------------------------
  async listDepartamentos(): Promise<Departamento[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('departamentos').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        nome: row.nome,
        codigo: row.codigo,
        descricao: row.descricao,
        departamentoPaiId: row.departamento_pai_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
    return this.mem.departamentos;
  }

  // ------------------------------------------------------------------
  // Agentes Empresariais
  // ------------------------------------------------------------------
  async listAgentesEmpresariais(): Promise<AgenteEmpresarial[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('agentes_empresariais').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        nome: row.nome,
        slug: row.slug,
        divisao: row.divisao,
        papel: row.papel,
        departamentoId: row.departamento_id,
        hermesAgentId: row.hermes_agent_id,
        hermesProfileId: row.hermes_profile_id,
        status: row.status,
        capabilities: row.capabilities,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
    return this.mem.agentesEmpresariais;
  }

  // ------------------------------------------------------------------
  // Equipes
  // ------------------------------------------------------------------
  async listEquipes(): Promise<Equipe[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('equipes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        nome: row.nome,
        descricao: row.descricao,
        departamentoId: row.departamento_id,
        liderId: row.lider_id,
        integrantes: row.integrantes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
    return this.mem.equipes;
  }

  // ------------------------------------------------------------------
  // Clientes
  // ------------------------------------------------------------------
  async listClients(): Promise<ClientRecord[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('clientes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToClient(row));
    }
    return this.mem.clients;
  }

  async createClient(client: ClientRecord): Promise<ClientRecord> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('clientes')
        .insert(this.clientToRow(client))
        .select()
        .single();
      if (error) throw error;
      return this.rowToClient(data);
    }
    this.mem.clients.unshift(client);
    return client;
  }

  async updateClient(id: string, patch: Partial<ClientRecord>): Promise<ClientRecord | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('clientes')
        .update(this.clientToRow(patch as ClientRecord))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToClient(data);
    }
    const idx = this.mem.clients.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    this.mem.clients[idx] = { ...this.mem.clients[idx], ...patch };
    return this.mem.clients[idx];
  }

  // ------------------------------------------------------------------
  // Negocios
  // ------------------------------------------------------------------
  async listDeals(): Promise<DealRecord[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('negocios').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToDeal(row));
    }
    return this.mem.deals;
  }

  async createDeal(deal: DealRecord): Promise<DealRecord> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('negocios')
        .insert(this.dealToRow(deal))
        .select()
        .single();
      if (error) throw error;
      return this.rowToDeal(data);
    }
    this.mem.deals.unshift(deal);
    return deal;
  }

  async updateDeal(id: string, patch: Partial<DealRecord>): Promise<DealRecord | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('negocios')
        .update(this.dealToRow(patch as DealRecord))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToDeal(data);
    }
    const idx = this.mem.deals.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    this.mem.deals[idx] = { ...this.mem.deals[idx], ...patch };
    return this.mem.deals[idx];
  }

  // ------------------------------------------------------------------
  // Produtos
  // ------------------------------------------------------------------
  async listProducts(): Promise<ProductRecord[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('produtos').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToProduct(row));
    }
    return this.mem.products;
  }

  async createProduct(product: ProductRecord): Promise<ProductRecord> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('produtos')
        .insert(this.productToRow(product))
        .select()
        .single();
      if (error) throw error;
      return this.rowToProduct(data);
    }
    this.mem.products.unshift(product);
    return product;
  }

  async updateProduct(id: string, patch: Partial<ProductRecord>): Promise<ProductRecord | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('produtos')
        .update(this.productToRow(patch as ProductRecord))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToProduct(data);
    }
    const idx = this.mem.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.mem.products[idx] = { ...this.mem.products[idx], ...patch };
    return this.mem.products[idx];
  }

  // ------------------------------------------------------------------
  // Assinaturas
  // ------------------------------------------------------------------
  async listSubscriptions(): Promise<SubscriptionRecord[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('assinaturas').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToSubscription(row));
    }
    return this.mem.subscriptions;
  }

  async createSubscription(sub: SubscriptionRecord): Promise<SubscriptionRecord> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('assinaturas')
        .insert(this.subscriptionToRow(sub))
        .select()
        .single();
      if (error) throw error;
      return this.rowToSubscription(data);
    }
    this.mem.subscriptions.unshift(sub);
    return sub;
  }

  async updateSubscription(id: string, patch: Partial<SubscriptionRecord>): Promise<SubscriptionRecord | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('assinaturas')
        .update(this.subscriptionToRow(patch as SubscriptionRecord))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToSubscription(data);
    }
    const idx = this.mem.subscriptions.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    this.mem.subscriptions[idx] = { ...this.mem.subscriptions[idx], ...patch };
    return this.mem.subscriptions[idx];
  }

  // ------------------------------------------------------------------
  // Lancamentos financeiros
  // ------------------------------------------------------------------
  async listFinanceEntries(): Promise<FinanceEntry[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('lancamentos_financeiros')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row: any) => this.rowToFinanceEntry(row));
    }
    return this.mem.financeEntries;
  }

  async createFinanceEntry(entry: FinanceEntry): Promise<FinanceEntry> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('lancamentos_financeiros')
        .insert(this.financeEntryToRow(entry))
        .select()
        .single();
      if (error) throw error;
      return this.rowToFinanceEntry(data);
    }
    this.mem.financeEntries.unshift(entry);
    return entry;
  }

  async updateFinanceEntry(id: string, patch: Partial<FinanceEntry>): Promise<FinanceEntry | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('lancamentos_financeiros')
        .update(this.financeEntryToRow(patch as FinanceEntry))
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return this.rowToFinanceEntry(data);
    }
    const idx = this.mem.financeEntries.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    this.mem.financeEntries[idx] = { ...this.mem.financeEntries[idx], ...patch };
    return this.mem.financeEntries[idx];
  }

  // ------------------------------------------------------------------
  // Automacoes
  // ------------------------------------------------------------------
  async listAutomations(): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('automacoes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    return this.mem.automations;
  }

  async createAutomation(flow: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('automacoes').insert(flow).select().single();
      if (error) throw error;
      return data;
    }
    this.mem.automations.unshift(flow);
    return flow;
  }

  async updateAutomation(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('automacoes').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const idx = this.mem.automations.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    this.mem.automations[idx] = { ...this.mem.automations[idx], ...patch };
    return this.mem.automations[idx];
  }

  // ------------------------------------------------------------------
  // Usuarios
  // ------------------------------------------------------------------
  async listUsers(): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('perfis_empresariais').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    return this.mem.users;
  }

  async createUser(user: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('perfis_empresariais')
        .insert({
          id: user.id,
          email: user.email,
          nome: user.name,
          role: user.role,
          departamento_id: user.department || null,
          status: user.status,
          avatar_url: user.avatar || null,
          ultimo_acesso: user.lastAccess || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    this.mem.users.unshift(user);
    return user;
  }

  async updateUser(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('perfis_empresariais')
        .update({
          nome: patch.name,
          email: patch.email,
          role: patch.role,
          departamento_id: patch.department || null,
          status: patch.status,
          avatar_url: patch.avatar || null,
          ultimo_acesso: patch.lastAccess || null,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const idx = this.mem.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.mem.users[idx] = { ...this.mem.users[idx], ...patch };
    return this.mem.users[idx];
  }

  // ------------------------------------------------------------------
  // Auditoria
  // ------------------------------------------------------------------
  async appendAudit(actor: string, action: string, target: string, origin: string): Promise<void> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { error } = await admin.from('auditoria').insert({
        actor,
        action,
        target,
        origin,
        metadata: {},
      });
      if (error) throw error;
      return;
    }
    this.mem.auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      action,
      target,
      origin: origin as any,
    });
  }

  async listAuditLogs(): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('auditoria')
        .select('*')
        .order('timestamp', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    return this.mem.auditLogs;
  }

  // ------------------------------------------------------------------
  // Runs
  // ------------------------------------------------------------------
  async listRuns(): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('runs').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    return this.mem.runs;
  }

  async createRun(run: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('runs').insert(run).select().single();
      if (error) throw error;
      return data;
    }
    this.mem.runs.unshift(run);
    return run;
  }

  async updateRun(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('runs').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const idx = this.mem.runs.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.mem.runs[idx] = { ...this.mem.runs[idx], ...patch };
    return this.mem.runs[idx];
  }

  // ------------------------------------------------------------------
  // Atividades
  // ------------------------------------------------------------------
  async listActivities(): Promise<any[]> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
    return this.mem.activities;
  }

  async createActivity(activity: any): Promise<any> {
    if (this.useSupabase) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.from('activities').insert(activity).select().single();
      if (error) throw error;
      return data;
    }
    this.mem.activities.unshift(activity);
    return activity;
  }

  // ------------------------------------------------------------------
  // Empresas (tabela: empresas)
  // ------------------------------------------------------------------
  async listEmpresas(): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      return supabaseFetch('GET', 'empresas?order=created_at.desc') ?? [];
    }
    return this.mem.empresas ?? [];
  }

  async createEmpresa(empresa: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'empresas', empresa);
    }
    this.mem.empresas = this.mem.empresas ?? [];
    this.mem.empresas.push(empresa);
    return empresa;
  }

  async updateEmpresa(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `empresas?id=eq.${id}`, patch);
    }
    const idx = this.mem.empresas?.findIndex((e: any) => e.id === id);
    if (idx === -1) return null;
    this.mem.empresas[idx] = { ...this.mem.empresas[idx], ...patch };
    return this.mem.empresas[idx];
  }

  async deleteEmpresa(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `empresas?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.empresas?.findIndex((e: any) => e.id === id);
    if (idx === -1) return false;
    this.mem.empresas.splice(idx, 1);
    return true;
  }

  // ------------------------------------------------------------------
  // Orcamentos (tabela: budgets)
  // ------------------------------------------------------------------
  async listOrcamentos(empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'budgets?order=created_at.desc';
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let orcs = this.mem.orcamentos ?? [];
    if (empresaId) orcs = orcs.filter((o: any) => o.empresa_id === empresaId);
    return orcs;
  }

  async createOrcamento(orcamento: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'budgets', orcamento);
    }
    this.mem.orcamentos = this.mem.orcamentos ?? [];
    this.mem.orcamentos.push(orcamento);
    return orcamento;
  }

  async updateOrcamento(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `budgets?id=eq.${id}`, patch);
    }
    const idx = this.mem.orcamentos?.findIndex((o: any) => o.id === id);
    if (idx === -1) return null;
    this.mem.orcamentos[idx] = { ...this.mem.orcamentos[idx], ...patch };
    return this.mem.orcamentos[idx];
  }

  // ------------------------------------------------------------------
  // Conectores (tabela: connectores — pode nao existir ainda)
  // ------------------------------------------------------------------
  async listConnectores(empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'connectores?order=created_at.desc';
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let cons = this.mem.connectores ?? [];
    if (empresaId) cons = cons.filter((c: any) => c.empresa_id === empresaId);
    return cons;
  }

  async createConector(conector: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'connectores', conector);
    }
    this.mem.connectores = this.mem.connectores ?? [];
    this.mem.connectores.push(conector);
    return conector;
  }

  // ------------------------------------------------------------------
  // Agentes Runtime (tabela: agentes_runtime)
  // ------------------------------------------------------------------
  async listAgentesRuntime(): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      return supabaseFetch('GET', 'agentes_runtime?order=created_at.desc') ?? [];
    }
    return this.mem.agentesRuntime ?? [];
  }

  async createAgenteRuntime(agente: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'agentes_runtime', agente);
    }
    this.mem.agentesRuntime = this.mem.agentesRuntime ?? [];
    this.mem.agentesRuntime.push(agente);
    return agente;
  }

  async updateAgenteRuntime(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `agentes_runtime?id=eq.${id}`, patch);
    }
    const idx = this.mem.agentesRuntime?.findIndex((a: any) => a.id === id);
    if (idx === -1) return null;
    this.mem.agentesRuntime[idx] = { ...this.mem.agentesRuntime[idx], ...patch };
    return this.mem.agentesRuntime[idx];
  }

  async deleteAgenteRuntime(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `agentes_runtime?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.agentesRuntime?.findIndex((a: any) => a.id === id);
    if (idx === -1) return false;
    this.mem.agentesRuntime.splice(idx, 1);
    return true;
  }

  // ------------------------------------------------------------------
  // Eventos de Ciclo de Vida (tabela: agente_lifecycle_events)
  // ------------------------------------------------------------------
  async createAgenteLifecycleEvent(evento: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'agent_lifecycle_events', evento);
    }
    this.mem.agenteLifecycleEvents = this.mem.agenteLifecycleEvents ?? [];
    this.mem.agenteLifecycleEvents.push(evento);
    return evento;
  }

  async listAgenteLifecycleEvents(agenteId: string): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      return supabaseFetch('GET', `agent_lifecycle_events?agente_id=eq.${agenteId}&order=created_at.desc`) ?? [];
    }
    return (this.mem.agenteLifecycleEvents ?? []).filter((e: any) => e.agente_id === agenteId);
  }

  // ------------------------------------------------------------------
  // Tarefas (tabela: tasks)
  // ------------------------------------------------------------------
  async listTasks(): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      return supabaseFetch('GET', 'tasks?order=created_at.desc') ?? [];
    }
    return this.mem.tasks ?? [];
  }

  async createTask(tarefa: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'tasks', tarefa);
    }
    this.mem.tasks = this.mem.tasks ?? [];
    this.mem.tasks.push(tarefa);
    return tarefa;
  }

  async updateTask(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `tasks?id=eq.${id}`, patch);
    }
    const idx = this.mem.tasks?.findIndex((t: any) => t.id === id);
    if (idx === -1) return null;
    this.mem.tasks[idx] = { ...this.mem.tasks[idx], ...patch };
    return this.mem.tasks[idx];
  }

  async deleteTask(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `tasks?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.tasks?.findIndex((t: any) => t.id === id);
    if (idx === -1) return false;
    this.mem.tasks.splice(idx, 1);
    return true;
  }

  // ------------------------------------------------------------------
  // Execucoes (tabela: executions)
  // ------------------------------------------------------------------
  async listExecutions(): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      return supabaseFetch('GET', 'executions?order=created_at.desc') ?? [];
    }
    return this.mem.executions ?? [];
  }

  async createExecution(execucao: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'executions', execucao);
    }
    this.mem.executions = this.mem.executions ?? [];
    this.mem.executions.push(execucao);
    return execucao;
  }

  async updateExecution(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `executions?id=eq.${id}`, patch);
    }
    const idx = this.mem.executions?.findIndex((e: any) => e.id === id);
    if (idx === -1) return null;
    this.mem.executions[idx] = { ...this.mem.executions[idx], ...patch };
    return this.mem.executions[idx];
  }

  async deleteExecution(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `executions?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.executions?.findIndex((e: any) => e.id === id);
    if (idx === -1) return false;
    this.mem.executions.splice(idx, 1);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Sources (tabela: project_sources)
  // ------------------------------------------------------------------
  async listProjectSources(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_sources?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let srcs = this.mem.projectSources ?? [];
    if (projetoId) srcs = srcs.filter((s: any) => s.projeto_id === projetoId);
    if (empresaId) srcs = srcs.filter((s: any) => s.empresa_id === empresaId);
    return srcs;
  }

  async createProjectSource(source: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_sources', source);
    }
    this.mem.projectSources = this.mem.projectSources ?? [];
    this.mem.projectSources.push(source);
    persistToFile(this.mem);
    return source;
  }

  async updateProjectSource(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_sources?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectSources?.findIndex((s: any) => s.id === id);
    if (idx === -1) return null;
    this.mem.projectSources[idx] = { ...this.mem.projectSources[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectSources[idx];
  }

  async deleteProjectSource(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_sources?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectSources?.findIndex((s: any) => s.id === id);
    if (idx === -1) return false;
    this.mem.projectSources.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Imports (tabela: project_imports)
  // ------------------------------------------------------------------
  async listProjectImports(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_imports?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let imps = this.mem.projectImports ?? [];
    if (projetoId) imps = imps.filter((i: any) => i.projeto_id === projetoId);
    if (empresaId) imps = imps.filter((i: any) => i.empresa_id === empresaId);
    return imps;
  }

  async createProjectImport(importacao: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_imports', importacao);
    }
    this.mem.projectImports = this.mem.projectImports ?? [];
    this.mem.projectImports.push(importacao);
    persistToFile(this.mem);
    return importacao;
  }

  async updateProjectImport(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_imports?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectImports?.findIndex((i: any) => i.id === id);
    if (idx === -1) return null;
    this.mem.projectImports[idx] = { ...this.mem.projectImports[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectImports[idx];
  }

  async deleteProjectImport(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_imports?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectImports?.findIndex((i: any) => i.id === id);
    if (idx === -1) return false;
    this.mem.projectImports.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Audits (tabela: project_audits)
  // ------------------------------------------------------------------
  async listProjectAudits(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_audits?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let auds = this.mem.projectAudits ?? [];
    if (projetoId) auds = auds.filter((a: any) => a.projeto_id === projetoId);
    if (empresaId) auds = auds.filter((a: any) => a.empresa_id === empresaId);
    return auds;
  }

  async createProjectAudit(auditoria: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_audits', auditoria);
    }
    this.mem.projectAudits = this.mem.projectAudits ?? [];
    this.mem.projectAudits.push(auditoria);
    persistToFile(this.mem);
    return auditoria;
  }

  async updateProjectAudit(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_audits?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectAudits?.findIndex((a: any) => a.id === id);
    if (idx === -1) return null;
    this.mem.projectAudits[idx] = { ...this.mem.projectAudits[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectAudits[idx];
  }

  async deleteProjectAudit(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_audits?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectAudits?.findIndex((a: any) => a.id === id);
    if (idx === -1) return false;
    this.mem.projectAudits.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Audit Findings (tabela: project_audit_findings)
  // ------------------------------------------------------------------
  async listProjectAuditFindings(projetoId?: string | null, projectAuditId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_audit_findings?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (projectAuditId) path += `&project_audit_id=eq.${projectAuditId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let finds = this.mem.projectAuditFindings ?? [];
    if (projetoId) finds = finds.filter((f: any) => f.projeto_id === projetoId);
    if (projectAuditId) finds = finds.filter((f: any) => f.project_audit_id === projectAuditId);
    if (empresaId) finds = finds.filter((f: any) => f.empresa_id === empresaId);
    return finds;
  }

  async createProjectAuditFinding(finding: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_audit_findings', finding);
    }
    this.mem.projectAuditFindings = this.mem.projectAuditFindings ?? [];
    this.mem.projectAuditFindings.push(finding);
    persistToFile(this.mem);
    return finding;
  }

  async updateProjectAuditFinding(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_audit_findings?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectAuditFindings?.findIndex((f: any) => f.id === id);
    if (idx === -1) return null;
    this.mem.projectAuditFindings[idx] = { ...this.mem.projectAuditFindings[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectAuditFindings[idx];
  }

  async deleteProjectAuditFinding(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_audit_findings?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectAuditFindings?.findIndex((f: any) => f.id === id);
    if (idx === -1) return false;
    this.mem.projectAuditFindings.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Team Assignments (tabela: project_team_assignments)
  // ------------------------------------------------------------------
  async listProjectTeamAssignments(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_team_assignments?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let teams = this.mem.projectTeamAssignments ?? [];
    if (projetoId) teams = teams.filter((t: any) => t.projeto_id === projetoId);
    if (empresaId) teams = teams.filter((t: any) => t.empresa_id === empresaId);
    return teams;
  }

  async createProjectTeamAssignment(assignment: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_team_assignments', assignment);
    }
    this.mem.projectTeamAssignments = this.mem.projectTeamAssignments ?? [];
    this.mem.projectTeamAssignments.push(assignment);
    persistToFile(this.mem);
    return assignment;
  }

  async updateProjectTeamAssignment(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_team_assignments?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectTeamAssignments?.findIndex((t: any) => t.id === id);
    if (idx === -1) return null;
    this.mem.projectTeamAssignments[idx] = { ...this.mem.projectTeamAssignments[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectTeamAssignments[idx];
  }

  async deleteProjectTeamAssignment(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_team_assignments?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectTeamAssignments?.findIndex((t: any) => t.id === id);
    if (idx === -1) return false;
    this.mem.projectTeamAssignments.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Execution Plans (tabela: project_execution_plans)
  // ------------------------------------------------------------------
  async listProjectExecutionPlans(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_execution_plans?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let plans = this.mem.projectExecutionPlans ?? [];
    if (projetoId) plans = plans.filter((p: any) => p.projeto_id === projetoId);
    if (empresaId) plans = plans.filter((p: any) => p.empresa_id === empresaId);
    return plans;
  }

  async createProjectExecutionPlan(plan: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_execution_plans', plan);
    }
    this.mem.projectExecutionPlans = this.mem.projectExecutionPlans ?? [];
    this.mem.projectExecutionPlans.push(plan);
    persistToFile(this.mem);
    return plan;
  }

  async updateProjectExecutionPlan(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_execution_plans?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectExecutionPlans?.findIndex((p: any) => p.id === id);
    if (idx === -1) return null;
    this.mem.projectExecutionPlans[idx] = { ...this.mem.projectExecutionPlans[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectExecutionPlans[idx];
  }

  async deleteProjectExecutionPlan(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_execution_plans?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectExecutionPlans?.findIndex((p: any) => p.id === id);
    if (idx === -1) return false;
    this.mem.projectExecutionPlans.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Execution Plan Steps (tabela: project_execution_plan_steps)
  // ------------------------------------------------------------------
  async listProjectExecutionPlanSteps(planId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_execution_plan_steps?order=created_at.desc';
      if (planId) path += `&plan_id=eq.${planId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let steps = this.mem.projectExecutionPlanSteps ?? [];
    if (planId) steps = steps.filter((s: any) => s.plan_id === planId);
    return steps;
  }

  async createProjectExecutionPlanStep(step: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_execution_plan_steps', step);
    }
    this.mem.projectExecutionPlanSteps = this.mem.projectExecutionPlanSteps ?? [];
    this.mem.projectExecutionPlanSteps.push(step);
    persistToFile(this.mem);
    return step;
  }

  async updateProjectExecutionPlanStep(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_execution_plan_steps?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectExecutionPlanSteps?.findIndex((s: any) => s.id === id);
    if (idx === -1) return null;
    this.mem.projectExecutionPlanSteps[idx] = { ...this.mem.projectExecutionPlanSteps[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectExecutionPlanSteps[idx];
  }

  async deleteProjectExecutionPlanStep(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_execution_plan_steps?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectExecutionPlanSteps?.findIndex((s: any) => s.id === id);
    if (idx === -1) return false;
    this.mem.projectExecutionPlanSteps.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Snapshot completo (compatibilidade com estado em memoria)
  // ------------------------------------------------------------------
  getSnapshot(): EnterpriseDataState {
    return this.mem;
  }

  // ------------------------------------------------------------------
  // Mapeadores linha <-> DTO
  // ------------------------------------------------------------------
  private projectToRow(p: ProjectRecord): any {
    return {
      id: p.id,
      codigo: p.code,
      nome: p.name,
      cliente_id: p.clientId,
      cliente_nome: p.clientName,
      stage: p.stage,
      owner_name: p.ownerName,
      start_date: p.startDate,
      end_date: p.endDate,
      progress: p.progress,
      budget_brl: p.budgetBRL,
      spent_brl: p.spentBRL,
      hermes_project_id: p.hermesProjectId || null,
      // Modelo estratégico empresarial
      strategic_objective: p.strategicObjective || null,
      problem_to_solve: p.problemToSolve || null,
      expected_outcome: p.expectedOutcome || null,
      success_indicators: p.successIndicators || [],
      priority: p.priority || null,
      risks_and_dependencies: p.risksAndDependencies || [],
      managing_agent_id: p.managingAgentId || null,
      team_agent_ids: p.teamAgentIds || [],
      strategic_milestones: p.strategicMilestones || [],
      linked_documents: p.linkedDocuments || [],
      decision_history: p.decisionHistory || [],
      // Metadados de domínio técnico (migracao 012)
      project_type: p.projectType || null,
      audit_state: p.auditState || 'nao_iniciado',
      import_status: p.importStatus || 'pendente',
      last_imported_at: p.lastImportedAt || null,
      executive_summary: p.executiveSummary || null,
      maturity_score: p.maturityScore || null,
      detected_technologies: p.detectedTechnologies || [],
      documentation_found: p.documentationFound || [],
    };
  }

  private rowToProject(row: any): ProjectRecord {
    return {
      id: row.id,
      code: row.codigo,
      name: row.nome,
      clientId: row.cliente_id,
      clientName: row.cliente_nome,
      stage: row.stage,
      ownerName: row.owner_name,
      startDate: row.start_date,
      endDate: row.end_date,
      progress: row.progress,
      budgetBRL: Number(row.budget_brl || 0),
      spentBRL: Number(row.spent_brl || 0),
      hermesProjectId: row.hermes_project_id || undefined,
      // Modelo estratégico empresarial
      strategicObjective: row.strategic_objective || undefined,
      problemToSolve: row.problem_to_solve || undefined,
      expectedOutcome: row.expected_outcome || undefined,
      successIndicators: row.success_indicators || [],
      priority: row.priority || undefined,
      risksAndDependencies: row.risks_and_dependencies || [],
      managingAgentId: row.managing_agent_id || undefined,
      teamAgentIds: row.team_agent_ids || [],
      strategicMilestones: row.strategic_milestones || [],
      linkedDocuments: row.linked_documents || [],
      decisionHistory: row.decision_history || [],
      // Metadados de domínio técnico (migracao 012)
      projectType: row.project_type || undefined,
      auditState: row.audit_state || 'nao_iniciado',
      importStatus: row.import_status || 'pendente',
      lastImportedAt: row.last_imported_at || undefined,
      executiveSummary: row.executive_summary || undefined,
      maturityScore: row.maturity_score || undefined,
      detectedTechnologies: row.detected_technologies || [],
      documentationFound: row.documentation_found || [],
      deliverables: [],
      activities: [],
    } as ProjectRecord;
  }

  private clientToRow(c: ClientRecord): any {
    return {
      id: c.id,
      nome: c.name,
      segmento: c.segment,
      cnpj: c.cnpj,
      contato_principal: c.primaryContact,
      email: c.email,
      telefone: c.phone,
      gerente_conta: c.accountManager,
      status: c.status,
      mrr_brl: c.mrrBRL,
      ltv_brl: c.ltvBRL,
      since: c.since,
      produtos: c.products,
    };
  }

  private rowToClient(row: any): ClientRecord {
    return {
      id: row.id,
      name: row.nome,
      segment: row.segmento,
      cnpj: row.cnpj,
      primaryContact: row.contato_principal,
      email: row.email,
      phone: row.telefone,
      accountManager: row.gerente_conta,
      status: row.status,
      mrrBRL: Number(row.mrr_brl || 0),
      ltvBRL: Number(row.ltv_brl || 0),
      since: row.since,
      products: row.produtos || [],
      interactions: [],
    } as ClientRecord;
  }

  private dealToRow(d: DealRecord): any {
    return {
      id: d.id,
      titulo: d.title,
      cliente_id: d.clientId,
      cliente_nome: d.clientName,
      stage: d.stage,
      valor_brl: d.valueBRL,
      probabilidade: d.probability,
      owner_name: d.ownerName,
      expected_close: d.expectedClose,
      next_step: d.nextStep,
      notas: d.notes,
    };
  }

  private rowToDeal(row: any): DealRecord {
    return {
      id: row.id,
      title: row.titulo,
      clientId: row.cliente_id,
      clientName: row.cliente_nome,
      stage: row.stage,
      valueBRL: Number(row.valor_brl || 0),
      probability: row.probabilidade,
      ownerName: row.owner_name,
      expectedClose: row.expected_close,
      nextStep: row.next_step,
      notes: row.notas || [],
    } as DealRecord;
  }

  private productToRow(p: ProductRecord): any {
    return {
      id: p.id,
      sku: p.sku,
      nome: p.name,
      categoria: p.category,
      billing_model: p.billingModel,
      price_brl: p.priceBRL,
      margin_percent: p.marginPercent,
      active_clients: p.activeClients,
      status: p.status,
      descricao: p.description,
    };
  }

  private rowToProduct(row: any): ProductRecord {
    return {
      id: row.id,
      sku: row.sku,
      name: row.nome,
      category: row.categoria as any,
      billingModel: row.billing_model as any,
      priceBRL: Number(row.price_brl || 0),
      marginPercent: Number(row.margin_percent || 0),
      activeClients: row.active_clients,
      status: row.status as any,
      description: row.descricao,
    } as ProductRecord;
  }

  private subscriptionToRow(s: SubscriptionRecord): any {
    return {
      id: s.id,
      cliente_id: s.clientId,
      cliente_nome: s.clientName,
      plano: s.planName,
      ciclo: s.cycle,
      mrr_brl: s.mrrBRL,
      status: s.status,
      next_billing_date: s.nextBillingDate,
      overdue_days: s.overdueDays,
    };
  }

  private rowToSubscription(row: any): SubscriptionRecord {
    return {
      id: row.id,
      clientId: row.cliente_id,
      clientName: row.cliente_nome,
      planName: row.plano,
      cycle: row.ciclo as any,
      mrrBRL: Number(row.mrr_brl || 0),
      status: row.status as any,
      nextBillingDate: row.next_billing_date,
      overdueDays: row.overdue_days,
      payments: [],
    } as SubscriptionRecord;
  }

  private financeEntryToRow(e: FinanceEntry): any {
    return {
      id: e.id,
      data: e.date,
      descricao: e.description,
      contraparte: e.counterparty,
      categoria: e.category,
      tipo: e.type,
      status: e.status,
      amount_brl: e.amountBRL,
    };
  }

  private rowToFinanceEntry(row: any): FinanceEntry {
    return {
      id: row.id,
      date: row.data,
      description: row.descricao,
      counterparty: row.contraparte,
      category: row.categoria as any,
      type: row.tipo as any,
      status: row.status as any,
      amountBRL: Number(row.amount_brl || 0),
    } as FinanceEntry;
  }

  // ------------------------------------------------------------------
  // Project Components (tabela: project_components)
  // ------------------------------------------------------------------
  async listProjectComponents(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_components?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let comps = this.mem.projectComponents ?? [];
    if (projetoId) comps = comps.filter((c: any) => c.projeto_id === projetoId);
    if (empresaId) comps = comps.filter((c: any) => c.empresa_id === empresaId);
    return comps;
  }

  async createProjectComponent(component: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_components', component);
    }
    this.mem.projectComponents = this.mem.projectComponents ?? [];
    this.mem.projectComponents.push(component);
    persistToFile(this.mem);
    return component;
  }

  async updateProjectComponent(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_components?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectComponents?.findIndex((c: any) => c.id === id);
    if (idx === -1) return null;
    this.mem.projectComponents[idx] = { ...this.mem.projectComponents[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectComponents[idx];
  }

  async deleteProjectComponent(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_components?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectComponents?.findIndex((c: any) => c.id === id);
    if (idx === -1) return false;
    this.mem.projectComponents.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Databases (tabela: project_databases)
  // ------------------------------------------------------------------
  async listProjectDatabases(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_databases?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let dbs = this.mem.projectDatabases ?? [];
    if (projetoId) dbs = dbs.filter((d: any) => d.projeto_id === projetoId);
    if (empresaId) dbs = dbs.filter((d: any) => d.empresa_id === empresaId);
    return dbs;
  }

  async createProjectDatabase(database: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_databases', database);
    }
    this.mem.projectDatabases = this.mem.projectDatabases ?? [];
    this.mem.projectDatabases.push(database);
    persistToFile(this.mem);
    return database;
  }

  async updateProjectDatabase(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_databases?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectDatabases?.findIndex((d: any) => d.id === id);
    if (idx === -1) return null;
    this.mem.projectDatabases[idx] = { ...this.mem.projectDatabases[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectDatabases[idx];
  }

  async deleteProjectDatabase(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_databases?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectDatabases?.findIndex((d: any) => d.id === id);
    if (idx === -1) return false;
    this.mem.projectDatabases.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Infrastructure (tabela: project_infrastructure)
  // ------------------------------------------------------------------
  async listProjectInfrastructure(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_infrastructure?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let infra = this.mem.projectInfrastructure ?? [];
    if (projetoId) infra = infra.filter((i: any) => i.projeto_id === projetoId);
    if (empresaId) infra = infra.filter((i: any) => i.empresa_id === empresaId);
    return infra;
  }

  async createProjectInfrastructure(infrastructure: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_infrastructure', infrastructure);
    }
    this.mem.projectInfrastructure = this.mem.projectInfrastructure ?? [];
    this.mem.projectInfrastructure.push(infrastructure);
    persistToFile(this.mem);
    return infrastructure;
  }

  async updateProjectInfrastructure(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_infrastructure?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectInfrastructure?.findIndex((i: any) => i.id === id);
    if (idx === -1) return null;
    this.mem.projectInfrastructure[idx] = { ...this.mem.projectInfrastructure[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectInfrastructure[idx];
  }

  async deleteProjectInfrastructure(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_infrastructure?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectInfrastructure?.findIndex((i: any) => i.id === id);
    if (idx === -1) return false;
    this.mem.projectInfrastructure.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }

  // ------------------------------------------------------------------
  // Project Integrations (tabela: project_integrations)
  // ------------------------------------------------------------------
  async listProjectIntegrations(projetoId?: string | null, empresaId?: string | null): Promise<any[]> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      let path = 'project_integrations?order=created_at.desc';
      if (projetoId) path += `&projeto_id=eq.${projetoId}`;
      if (empresaId) path += `&empresa_id=eq.${empresaId}`;
      return supabaseFetch('GET', path) ?? [];
    }
    let ints = this.mem.projectIntegrations ?? [];
    if (projetoId) ints = ints.filter((i: any) => i.projeto_id === projetoId);
    if (empresaId) ints = ints.filter((i: any) => i.empresa_id === empresaId);
    return ints;
  }

  async createProjectIntegration(integration: any): Promise<any> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('POST', 'project_integrations', integration);
    }
    this.mem.projectIntegrations = this.mem.projectIntegrations ?? [];
    this.mem.projectIntegrations.push(integration);
    persistToFile(this.mem);
    return integration;
  }

  async updateProjectIntegration(id: string, patch: any): Promise<any | null> {
    if (this.useSupabase) {
      const { supabaseFetchSingle } = getSupabaseAdmin();
      return supabaseFetchSingle('PATCH', `project_integrations?id=eq.${id}`, patch);
    }
    const idx = this.mem.projectIntegrations?.findIndex((i: any) => i.id === id);
    if (idx === -1) return null;
    this.mem.projectIntegrations[idx] = { ...this.mem.projectIntegrations[idx], ...patch };
    persistToFile(this.mem);
    return this.mem.projectIntegrations[idx];
  }

  async deleteProjectIntegration(id: string): Promise<boolean> {
    if (this.useSupabase) {
      const { supabaseFetch } = getSupabaseAdmin();
      await supabaseFetch('DELETE', `project_integrations?id=eq.${id}`);
      return true;
    }
    const idx = this.mem.projectIntegrations?.findIndex((i: any) => i.id === id);
    if (idx === -1) return false;
    this.mem.projectIntegrations.splice(idx, 1);
    persistToFile(this.mem);
    return true;
  }
}
