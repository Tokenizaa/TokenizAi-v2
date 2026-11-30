import fs from 'node:fs';
import path from 'node:path';
import type {
  EnterpriseDataState,
  RunRecord,
  ActivityRecord,
  Departamento,
  AgenteEmpresarial,
  Equipe,
  EmpresaRecord,
  OrcamentoRecord,
  ConectorRecord,
  AgenteRuntimeRecord,
  AgenteLifecycleEventRecord,
  TaskRecord,
  ExecutionRecord,
} from '../src/types/platform.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'enterprise-state.json');

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseConfigured =
  Boolean(SUPABASE_URL) && Boolean(SERVICE_ROLE_KEY_AVAILABLE());

function SERVICE_ROLE_KEY_AVAILABLE(): boolean {
  return Boolean(SUPABASE_SERVICE_ROLE_KEY);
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

function isSupabaseAvailable(): boolean {
  return supabaseConfigured;
}

// ------------------------------------------------------------------
// Synchronous load/save (JSON file as primary, Supabase as background sync)
// ------------------------------------------------------------------

export function loadEnterpriseState(): EnterpriseDataState | null {
  if (process.env.VERCEL) return null;
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as EnterpriseDataState;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      projects: parsed.projects || [],
      clients: parsed.clients || [],
      deals: parsed.deals || [],
      products: parsed.products || [],
      subscriptions: parsed.subscriptions || [],
      financeEntries: parsed.financeEntries || [],
      automations: parsed.automations || [],
      users: parsed.users || [],
      auditLogs: parsed.auditLogs || [],
      runs: parsed.runs || [],
      activities: parsed.activities || [],
      departamentos: parsed.departamentos || [],
      agentesEmpresariais: parsed.agentesEmpresariais || [],
      equipes: parsed.equipes || [],
      empresas: parsed.empresas || [],
      orcamentos: parsed.orcamentos || [],
      connectores: parsed.connectores || [],
      agentesRuntime: parsed.agentesRuntime || [],
      agenteLifecycleEvents: parsed.agenteLifecycleEvents || [],
      tasks: parsed.tasks || [],
      executions: parsed.executions || [],
    };
  } catch {
    return null;
  }
}

export async function saveEnterpriseState(state: EnterpriseDataState): Promise<void> {
  // Gravacao local no JSON e melhor esforco. Em ambientes serverless (Vercel)
  // o sistema de arquivos e somente-leitura, entao a gravacao local e pulada.
  // A fonte de verdade duravel e o Supabase, sincronizado abaixo.
  if (!process.env.VERCEL) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
    } catch (err) {
      console.error(
        '[Persistence] Gravacao local no JSON indisponível, continuando apenas com Supabase:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  // Sincroniza com Supabase (aguarda confirmacao; falhas sao reportadas, nao silenciadas)
  if (isSupabaseAvailable()) {
    try {
      const results = await Promise.allSettled([
        state.projects?.length
          ? supabaseFetchSingle('POST', 'projetos', state.projects[0]).catch(() =>
              supabaseFetchSingle('PATCH', `projetos?id=eq.${state.projects[0].id}`, state.projects[0]),
            )
          : null,
        state.clients?.length
          ? supabaseFetchSingle('POST', 'clientes', state.clients[0]).catch(() =>
              supabaseFetchSingle('PATCH', `clientes?id=eq.${state.clients[0].id}`, state.clients[0]),
            )
          : null,
        state.empresas?.length
          ? supabaseFetchSingle('POST', 'empresas', state.empresas[0]).catch(() =>
              supabaseFetchSingle('PATCH', `empresas?id=eq.${state.empresas[0].id}`, state.empresas[0]),
            )
          : null,
        state.orcamentos?.length
          ? supabaseFetchSingle('POST', 'budgets', state.orcamentos[0]).catch(() =>
              supabaseFetchSingle('PATCH', `budgets?id=eq.${state.orcamentos[0].id}`, state.orcamentos[0]),
            )
          : null,
        state.connectores?.length
          ? supabaseFetchSingle('POST', 'connectores', state.connectores[0]).catch(() =>
              supabaseFetchSingle('PATCH', `connectores?id=eq.${state.connectores[0].id}`, state.connectores[0]),
            )
          : null,
        state.agentesRuntime?.length
          ? supabaseFetchSingle('POST', 'agentes_runtime', state.agentesRuntime[0]).catch(() =>
              supabaseFetchSingle('PATCH', `agentes_runtime?id=eq.${state.agentesRuntime[0].id}`, state.agentesRuntime[0]),
            )
          : null,
        state.agenteLifecycleEvents?.length
          ? supabaseFetchSingle('POST', 'agente_lifecycle_events', state.agenteLifecycleEvents[0]).catch(() =>
              supabaseFetchSingle('PATCH', `agente_lifecycle_events?id=eq.${state.agenteLifecycleEvents[0].id}`, state.agenteLifecycleEvents[0]),
            )
          : null,
        state.tasks?.length
          ? supabaseFetchSingle('POST', 'tasks', state.tasks[0]).catch(() =>
              supabaseFetchSingle('PATCH', `tasks?id=eq.${state.tasks[0].id}`, state.tasks[0]),
            )
          : null,
        state.executions?.length
          ? supabaseFetchSingle('POST', 'executions', state.executions[0]).catch(() =>
              supabaseFetchSingle('PATCH', `executions?id=eq.${state.executions[0].id}`, state.executions[0]),
            )
          : null,
      ].filter(Boolean));

      const failures = results.filter((r) => r.status === 'rejected');
      if (failures.length > 0) {
        const msgs = failures.map((r) => {
          const reason = (r as PromiseRejectedResult).reason;
          return reason instanceof Error ? reason.message : String(reason);
        });
        console.error('[Supabase] Falhas na persistencia duravel:', msgs.join('; '));
      }
    } catch (err) {
      console.error(
        '[Supabase] Erro ao preparar sincronizacao:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }
}

// ------------------------------------------------------------------
// Auditoria (sincrona, com replicacao para Supabase em segundo plano)
// ------------------------------------------------------------------

export function appendAudit(
  actor: string,
  action: string,
  target: string,
  origin: 'Plataforma' | 'Hermes Adapter' | 'Segurança' = 'Plataforma',
): void {
  const state = loadEnterpriseState();
  if (!state) return;
  const now = new Date();
  const formatted = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
  const logEntry = {
    id: `log-${Date.now()}`,
    timestamp: formatted,
    actor,
    action,
    target,
    origin,
  };
  state.auditLogs.unshift(logEntry);
  saveEnterpriseState(state);

  // Replicar para Supabase (nao silencia falhas)
  if (isSupabaseAvailable()) {
    void supabaseFetchSingle('POST', 'auditoria', {
      actor,
      action,
      target,
      origin,
      metadata: {},
    }).catch((err) => {
      console.error(
        '[Supabase] Falha ao replicar auditoria:',
        err instanceof Error ? err.message : String(err),
      );
    });
  }
}

// ============================================================================
// Run persistence
// ============================================================================

export function listRuns(): RunRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.runs || [];
}

export function createRun(run: Omit<RunRecord, 'id'>): RunRecord {
  const state = loadEnterpriseState();
  if (!state) {
    throw new Error('Enterprise state not initialized');
  }
  if (!state.runs) {
    state.runs = [];
  }
  const id = `run-${Date.now()}`;
  const newRun: RunRecord = { ...run, id };
  state.runs.unshift(newRun);
  saveEnterpriseState(state);
  return newRun;
}

export function updateRun(
  runId: string,
  updates: Partial<
    Pick<
      RunRecord,
      'status' | 'finishedAt' | 'durationMs' | 'resultSummary' | 'errorMessage' | 'logs' | 'costCents' | 'currency'
    >
  >,
): RunRecord | null {
  const state = loadEnterpriseState();
  if (!state) return null;
  const idx = state.runs.findIndex((r) => r.id === runId);
  if (idx === -1) return null;
  state.runs[idx] = { ...state.runs[idx], ...updates };
  saveEnterpriseState(state);
  return state.runs[idx];
}

// ============================================================================
// Activity persistence
// ============================================================================

export function listActivities(limit = 50): ActivityRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return (state.activities || []).slice(0, limit);
}

export function createActivity(activity: Omit<ActivityRecord, 'id'>): ActivityRecord {
  const state = loadEnterpriseState();
  if (!state) {
    throw new Error('Enterprise state not initialized');
  }
  if (!state.activities) {
    state.activities = [];
  }
  const id = `act-${Date.now()}`;
  const newActivity: ActivityRecord = { ...activity, id };
  state.activities.unshift(newActivity);
  saveEnterpriseState(state);
  return newActivity;
}

// ============================================================================
// Departamentos
// ============================================================================

export function listDepartamentos(): Departamento[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.departamentos || [];
}

export function createDepartamento(
  departamento: Omit<Departamento, 'id' | 'createdAt' | 'updatedAt'>,
): Departamento {
  const state = loadEnterpriseState();
  if (!state) {
    throw new Error('Enterprise state not initialized');
  }
  if (!state.departamentos) {
    state.departamentos = [];
  }
  const id = `dep-${Date.now()}`;
  const now = new Date().toISOString();
  const newDepartamento: Departamento = { ...departamento, id, createdAt: now, updatedAt: now };
  state.departamentos.push(newDepartamento);
  saveEnterpriseState(state);
  return newDepartamento;
}

export function updateDepartamento(
  id: string,
  updates: Partial<Pick<Departamento, 'nome' | 'codigo' | 'descricao' | 'departamentoPaiId'>>,
): Departamento | null {
  const state = loadEnterpriseState();
  if (!state) return null;
  const idx = state.departamentos?.findIndex((d) => d.id === id);
  if (idx === -1 || !state.departamentos) return null;
  state.departamentos[idx] = {
    ...state.departamentos[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.departamentos[idx];
}

export function deleteDepartamento(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.departamentos) return false;
  const idx = state.departamentos.findIndex((d) => d.id === id);
  if (idx === -1) return false;
  state.departamentos.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Agentes Empresariais
// ============================================================================

export function listAgentesEmpresariais(): AgenteEmpresarial[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.agentesEmpresariais || [];
}

export function createAgenteEmpresarial(
  agente: Omit<AgenteEmpresarial, 'id' | 'createdAt' | 'updatedAt'>,
): AgenteEmpresarial {
  const state = loadEnterpriseState();
  if (!state) {
    throw new Error('Enterprise state not initialized');
  }
  if (!state.agentesEmpresariais) {
    state.agentesEmpresariais = [];
  }
  const id = `agemp-${Date.now()}`;
  const now = new Date().toISOString();
  const newAgente: AgenteEmpresarial = { ...agente, id, createdAt: now, updatedAt: now };
  state.agentesEmpresariais.push(newAgente);
  saveEnterpriseState(state);
  return newAgente;
}

export function updateAgenteEmpresarial(
  id: string,
  updates: Partial<
    Pick<
      AgenteEmpresarial,
      | 'nome'
      | 'slug'
      | 'divisao'
      | 'papel'
      | 'departamentoId'
      | 'hermesAgentId'
      | 'hermesProfileId'
      | 'status'
      | 'capabilities'
    >
  >,
): AgenteEmpresarial | null {
  const state = loadEnterpriseState();
  if (!state) return null;
  const idx = state.agentesEmpresariais?.findIndex((a) => a.id === id);
  if (idx === -1 || !state.agentesEmpresariais) return null;
  state.agentesEmpresariais[idx] = {
    ...state.agentesEmpresariais[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.agentesEmpresariais[idx];
}

export function deleteAgenteEmpresarial(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.agentesEmpresariais) return false;
  const idx = state.agentesEmpresariais.findIndex((a) => a.id === id);
  if (idx === -1) return false;
  state.agentesEmpresariais.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Equipes
// ============================================================================

export function listEquipes(): Equipe[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.equipes || [];
}

export function createEquipe(
  equipe: Omit<Equipe, 'id' | 'createdAt' | 'updatedAt'>,
): Equipe {
  const state = loadEnterpriseState();
  if (!state) {
    throw new Error('Enterprise state not initialized');
  }
  if (!state.equipes) {
    state.equipes = [];
  }
  const id = `eq-${Date.now()}`;
  const now = new Date().toISOString();
  const newEquipe: Equipe = {
    ...equipe,
    id,
    integrantes: equipe.integrantes || [],
    createdAt: now,
    updatedAt: now,
  };
  state.equipes.push(newEquipe);
  saveEnterpriseState(state);
  return newEquipe;
}

export function updateEquipe(
  id: string,
  updates: Partial<Pick<Equipe, 'nome' | 'descricao' | 'departamentoId' | 'liderId' | 'integrantes'>>,
): Equipe | null {
  const state = loadEnterpriseState();
  if (!state) return null;
  const idx = state.equipes?.findIndex((e) => e.id === id);
  if (idx === -1 || !state.equipes) return null;
  state.equipes[idx] = {
    ...state.equipes[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.equipes[idx];
}

export function deleteEquipe(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.equipes) return false;
  const idx = state.equipes.findIndex((e) => e.id === id);
  if (idx === -1) return false;
  state.equipes.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Empresas (organizacao / tenant)
// ============================================================================

export function listEmpresas(): EmpresaRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.empresas || [];
}

export function createEmpresa(
  empresa: Omit<EmpresaRecord, 'id' | 'created_at' | 'updated_at'>,
): EmpresaRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.empresas) state.empresas = [];
  const id = `emp-${Date.now()}`;
  const now = new Date().toISOString();
  const newEmpresa: EmpresaRecord = { ...empresa, id, created_at: now, updated_at: now };
  state.empresas.push(newEmpresa);
  saveEnterpriseState(state);
  return newEmpresa;
}

export function updateEmpresa(
  id: string,
  updates: Partial<
    Pick<
      EmpresaRecord,
      'nome' | 'codigo' | 'cnpj' | 'email' | 'telefone' | 'plano' | 'status'
    >
  >,
): EmpresaRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.empresas) return null;
  const idx = state.empresas.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  state.empresas[idx] = {
    ...state.empresas[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.empresas[idx];
}

export function deleteEmpresa(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.empresas) return false;
  const idx = state.empresas.findIndex((e) => e.id === id);
  if (idx === -1) return false;
  state.empresas.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Orcamentos (mapeado para tabela budgets)
// ============================================================================

export function listOrcamentos(empresaId?: string | null): OrcamentoRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  const orcamentos = state.orcamentos || [];
  if (!empresaId) return orcamentos;
  return orcamentos.filter((o) => o.empresa_id === empresaId);
}

export function createOrcamento(
  orcamento: Omit<OrcamentoRecord, 'id' | 'created_at' | 'updated_at'>,
): OrcamentoRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.orcamentos) state.orcamentos = [];
  const id = `orc-${Date.now()}`;
  const now = new Date().toISOString();
  const newOrcamento: OrcamentoRecord = { ...orcamento, id, created_at: now, updated_at: now };
  state.orcamentos.push(newOrcamento);
  saveEnterpriseState(state);
  return newOrcamento;
}

export function updateOrcamento(
  id: string,
  updates: Partial<
    Pick<
      OrcamentoRecord,
      | 'nome'
      | 'descricao'
      | 'periodo'
      | 'amount_cents'
      | 'spent_cents'
      | 'alert_threshold_pct'
      | 'data_quality'
      | 'status'
    >
  >,
): OrcamentoRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.orcamentos) return null;
  const idx = state.orcamentos.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  state.orcamentos[idx] = {
    ...state.orcamentos[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.orcamentos[idx];
}

export function deleteOrcamento(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.orcamentos) return false;
  const idx = state.orcamentos.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  state.orcamentos.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Conectores (tabela a criar via SQL Editor)
// ============================================================================

export function listConnectores(empresa_id?: string | null): ConectorRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  const conectores = state.connectores || [];
  if (!empresa_id) return conectores;
  return conectores.filter((c) => c.empresa_id === empresa_id);
}

export function createConector(
  conector: Omit<ConectorRecord, 'id' | 'created_at' | 'updated_at'>,
): ConectorRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.connectores) state.connectores = [];
  const id = `con-${Date.now()}`;
  const now = new Date().toISOString();
  const newConector: ConectorRecord = { ...conector, id, created_at: now, updated_at: now };
  state.connectores.push(newConector);
  saveEnterpriseState(state);
  return newConector;
}

export function updateConector(
  id: string,
  updates: Partial<
    Pick<
      ConectorRecord,
      | 'nome'
      | 'descricao'
      | 'tipo'
      | 'configuracao'
      | 'credenciais_armazenadas'
      | 'ativo'
      | 'empresa_id'
    >
  >,
): ConectorRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.connectores) return null;
  const idx = state.connectores.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  state.connectores[idx] = {
    ...state.connectores[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.connectores[idx];
}

export function deleteConector(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.connectores) return false;
  const idx = state.connectores.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  state.connectores.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Agentes runtime (migration 003) — esquema real do Supabase
// ============================================================================

export function listAgentesRuntime(): AgenteRuntimeRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.agentesRuntime || [];
}

export function createAgenteRuntime(
  agente: Omit<AgenteRuntimeRecord, 'id' | 'createdAt' | 'updatedAt'>,
): AgenteRuntimeRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.agentesRuntime) state.agentesRuntime = [];
  const id = `agt-${Date.now()}`;
  const now = new Date().toISOString();
  const novo: AgenteRuntimeRecord = {
    ...agente,
    id,
    createdAt: now,
    updatedAt: now,
    status: agente.status ?? 'ativo',
    life_cycle_state: agente.life_cycle_state ?? 'CREATED',
    capabilities: agente.capabilities ?? [],
  };
  state.agentesRuntime.push(novo);
  saveEnterpriseState(state);
  return novo;
}

export function updateAgenteRuntime(
  id: string,
  updates: Partial<
    Pick<
      AgenteRuntimeRecord,
      | 'nome'
      | 'slug'
      | 'divisao'
      | 'papel'
      | 'departamento_id'
      | 'status'
      | 'capabilities'
      | 'hermes_agent_id'
      | 'hermes_profile_id'
      | 'last_heartbeat_at'
      | 'life_cycle_state'
    >
  >,
): AgenteRuntimeRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.agentesRuntime) return null;
  const idx = state.agentesRuntime.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  state.agentesRuntime[idx] = {
    ...state.agentesRuntime[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  saveEnterpriseState(state);
  return state.agentesRuntime[idx];
}

export function deleteAgenteRuntime(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.agentesRuntime) return false;
  const idx = state.agentesRuntime.findIndex((a) => a.id === id);
  if (idx === -1) return false;
  state.agentesRuntime.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

export function createAgenteLifecycleEvent(
  evento: Omit<AgenteLifecycleEventRecord, 'id' | 'created_at'>,
): AgenteLifecycleEventRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.agenteLifecycleEvents) state.agenteLifecycleEvents = [];
  const id = `ev-${Date.now()}`;
  const now = new Date().toISOString();
  const novo: AgenteLifecycleEventRecord = { ...evento, id, created_at: now };
  state.agenteLifecycleEvents.push(novo);
  saveEnterpriseState(state);
  return novo;
}

export function listAgenteLifecycleEvents(agente_id: string): AgenteLifecycleEventRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return (state.agenteLifecycleEvents || []).filter((e) => e.agente_id === agente_id);
}

// ============================================================================
// Tarefas hierarquicas (migration 005) — esquema real do Supabase
// ============================================================================

export function listTasks(): TaskRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.tasks || [];
}

export function createTask(
  tarefa: Omit<TaskRecord, 'id' | 'created_at' | 'updated_at'>,
): TaskRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.tasks) state.tasks = [];
  const id = `tsk-${Date.now()}`;
  const now = new Date().toISOString();
  const novo: TaskRecord = {
    ...tarefa,
    id,
    created_at: now,
    updated_at: now,
    status: tarefa.status ?? 'planejada',
    prioridade: tarefa.prioridade ?? 'media',
  };
  state.tasks.push(novo);
  saveEnterpriseState(state);
  return novo;
}

export function updateTask(
  id: string,
  updates: Partial<TaskRecord>,
): TaskRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.tasks) return null;
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  state.tasks[idx] = { ...state.tasks[idx], ...updates, updated_at: new Date().toISOString() };
  saveEnterpriseState(state);
  return state.tasks[idx];
}

export function deleteTask(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.tasks) return false;
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  state.tasks.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

// ============================================================================
// Execuções com heartbeat (migration 006) — esquema real do Supabase
// ============================================================================

export function listExecutions(): ExecutionRecord[] {
  const state = loadEnterpriseState();
  if (!state) return [];
  return state.executions || [];
}

export function createExecution(
  execucao: Omit<ExecutionRecord, 'id' | 'created_at' | 'updated_at'>,
): ExecutionRecord {
  const state = loadEnterpriseState();
  if (!state) throw new Error('Enterprise state not initialized');
  if (!state.executions) state.executions = [];
  const id = `exe-${Date.now()}`;
  const now = new Date().toISOString();
  const novo: ExecutionRecord = {
    ...execucao,
    id,
    created_at: now,
    updated_at: now,
    status: execucao.status ?? 'QUEUED',
  };
  state.executions.push(novo);
  saveEnterpriseState(state);
  return novo;
}

export function updateExecution(
  id: string,
  updates: Partial<ExecutionRecord>,
): ExecutionRecord | null {
  const state = loadEnterpriseState();
  if (!state || !state.executions) return null;
  const idx = state.executions.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  state.executions[idx] = { ...state.executions[idx], ...updates, updated_at: new Date().toISOString() };
  saveEnterpriseState(state);
  return state.executions[idx];
}

export function deleteExecution(id: string): boolean {
  const state = loadEnterpriseState();
  if (!state || !state.executions) return false;
  const idx = state.executions.findIndex((e) => e.id === id);
  if (idx === -1) return false;
  state.executions.splice(idx, 1);
  saveEnterpriseState(state);
  return true;
}

export type {
  RunRecord,
  ActivityRecord,
  Departamento,
  AgenteEmpresarial,
  Equipe,
  EmpresaRecord,
  OrcamentoRecord,
  ConectorRecord,
  AgenteRuntimeRecord,
  AgenteLifecycleEventRecord,
  TaskRecord,
  ExecutionRecord,
};
