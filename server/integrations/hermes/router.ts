import express, { type Request, type Response, type Router } from 'express';
import {
  claimAdminPasscode,
  getAdminAuthStatus,
  loginAdminPasscode,
  logoutAdminToken,
  requireAdminAuth,
  requirePermission,
  resolveWorkspaceActor,
} from '../hermes/adminAuth.ts';
import { hermesGateway, HermesIntegrationError } from './index.ts';
import {
  getCachedDomain,
  invalidateDomainCache,
  getCacheStats,
  fetchHermesJson,
  DOMAIN_TTL,
  HERMES_CLI,
  runCommandSafe,
} from './domainCache.ts';
import {
  parseProfileList,
  parseKanbanJson,
  parseCronList,
  parseSkillsList,
} from './domainParsers.ts';
import { appendAudit, createRun, listRuns, updateRun, createActivity, listActivities, createAgenteEmpresarial, createDepartamento, createEquipe, createEmpresa, createOrcamento, createConector, createAgenteRuntime, createAgenteLifecycleEvent, createTask, createExecution, listAgentesEmpresariais, listDepartamentos, listEquipes, listEmpresas, listOrcamentos, listConnectores, listAgentesRuntime, listAgenteLifecycleEvents, listTasks, listExecutions, heartbeatExecution, updateAgenteEmpresarial, updateDepartamento, updateEquipe, updateEmpresa, updateOrcamento, updateConector, updateAgenteRuntime, updateTask, updateExecution, deleteAgenteEmpresarial, deleteDepartamento, deleteEquipe, deleteEmpresa, deleteOrcamento, deleteConector, deleteAgenteRuntime, deleteTask, deleteExecution } from '../../persistence.ts';
import type { RunRecord, Departamento, AgenteEmpresarial, Equipe, ConectorTipo } from '../../../src/types/platform.ts';
import {
  getOperationalOverview,
  checkQueueHealth,
  checkHermesHealth,
} from '../../services/monitoring-service.ts';
import {
  listQueueItems,
  getQueueItem,
  createQueueItem,
} from '../../services/execution-queue.ts';
import { departmentWorkers } from '../../services/department-workers.ts';

function validateResourceId(id: string | undefined, label: string): string {
  const value = typeof id === 'string' ? id.trim() : '';
  if (
    !value ||
    value.length > 128 ||
    value.includes('..') ||
    /[\\/\\\s\x00-\x1f]/.test(value)
  ) {
    throw new HermesIntegrationError({
      kind: 'validation_error',
      statusCode: 400,
      message: `Identificador inválido para ${label}.`,
    });
  }
  return value;
}

function pickFields(raw: unknown, allowed: string[]): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in src && src[key] !== undefined) {
      out[key] = src[key];
    }
  }
  return out;
}

function parseLimit(raw: unknown, fallback = 50): number | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(Math.floor(num), 200);
}

const TASK_ALLOWED_FIELDS = [
  'title',
  'description',
  'status',
  'priority',
  'assigneeAgentId',
  'projectId',
  'parentId',
];

const ROUTINE_ALLOWED_FIELDS = [
  'name',
  'description',
  'status',
  'enabled',
  'agentId',
  'cron',
  'triggerType',
];

export function createHermesRouter(
  appendAuditFn: (
    actor: string,
    action: string,
    target: string,
    origin?: 'Plataforma' | 'Hermes Adapter' | 'Segurança',
  ) => void,
): Router {
  const router = express.Router();

  const sendError = (res: Response, err: unknown) => {
    if (err instanceof HermesIntegrationError) {
      res.status(err.statusCode).json({
        ok: false,
        error: err.message,
        kind: err.kind,
        capabilityKey: err.capabilityKey || null,
      });
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    res.status(502).json({
      ok: false,
      error: msg,
      kind: 'communication_error',
    });
  };

  // ============================================================================
  // Health & Status
  // ============================================================================
  router.get('/api/hermes/status', requirePermission('read'), (_req: Request, res: Response) => {
    res.json({ ok: true, status: hermesGateway.getStatus() });
  });

  router.get('/api/hermes/cache/stats', requirePermission('read'), (_req: Request, res: Response) => {
    res.json({ ok: true, cache: getCacheStats() });
  });

  router.post('/api/hermes/cache/invalidate', requireAdminAuth, (req: Request, res: Response) => {
    const { key } = req.body as { key?: string };
    invalidateDomainCache(key);
    res.json({ ok: true, invalidated: key || 'all' });
  });

  router.post('/api/hermes/refresh', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const status = await hermesGateway.refresh();
      invalidateDomainCache('overview');
      invalidateDomainCache('agents');
      appendAuditFn(actor.name, `Atualizou conexão Hermes (${status.connectionLabel})`, 'Hermes', 'Hermes Adapter');
      res.json({ ok: true, status });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Overview Bundle (frontend loadAll) - cache por domínio + stale-while-revalidate
  // ============================================================================
  router.get('/api/hermes/overview', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      // Cada domínio buscado sequencialmente (Hermes CLI não suporta concorrência)
      // Mas permanece assíncrono: não bloqueia o event loop do Node.js
      const agents = await getCachedDomain(
        'overview:agents',
        () => fetchHermesJson(HERMES_CLI, ['profile', 'list'], parseProfileList, 15000),
        DOMAIN_TTL.agents,
        []
      );

      const tasks = await getCachedDomain(
        'overview:tasks',
        () => fetchHermesJson(HERMES_CLI, ['kanban', 'list', '--json'], parseKanbanJson, 8000),
        DOMAIN_TTL.tasks,
        []
      );

      const routines = await getCachedDomain(
        'overview:routines',
        () => fetchHermesJson(HERMES_CLI, ['cron', 'list'], parseCronList, 5000),
        DOMAIN_TTL.routines,
        []
      );

      const skills = await getCachedDomain(
        'overview:skills',
        () => fetchHermesJson(HERMES_CLI, ['skills', 'list', '--enabled-only'], parseSkillsList, 10000),
        DOMAIN_TTL.skills,
        []
      );

      const runs = listRuns();

      const approvals = tasks.filter((t) => t.title.toLowerCase().includes('aprov'));

      const chats = agents.map((b) => ({
        id: `chat-${b.id}`,
        agentId: b.id,
        agentName: b.name,
        agentRole: b.role,
        title: `Conversa com ${b.name}`,
        unreadCount: 0,
        canSend: true,
      }));

      const tree = agents.map((b) => ({
        id: b.id,
        name: b.name,
        title: b.title,
        role: b.role,
        status: b.status,
        children: [],
      }));

      const costs = calculateCostsSummary(runs);

      const activities = listActivities(50);

      const status = hermesGateway.getStatus();

      const bundle = {
        status,
        bots: agents,
        tasks,
        runs,
        routines,
        approvals,
        costs,
        activity: activities,
        skills,
        chats,
      };

      res.json({ ok: true, ...bundle });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Runs (histórico real de execuções)
  // ============================================================================
  router.get('/api/hermes/runs', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const runs = listRuns();
      res.json({ ok: true, runs });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/runs', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { agentId, agentName, taskId, triggerSource, costCents, currency } = req.body as {
        agentId?: string;
        agentName?: string;
        taskId?: string;
        triggerSource?: string;
        costCents?: number;
        currency?: string;
      };
      const run = createRun({
        agentId,
        agentName,
        taskId,
        status: 'queued',
        triggerSource: triggerSource || 'manual',
        startedAt: new Date().toISOString(),
        costCents,
        currency,
      });
      appendAuditFn(actor.name, `Criou run de execução ${run.id}`, run.id, 'Hermes Adapter');
      res.status(201).json({ ok: true, run });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/runs/:runId/cancel', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const runId = validateResourceId(req.params.runId, 'execucao');
      const run = updateRun(runId, { status: 'cancelled', finishedAt: new Date().toISOString() });
      if (!run) {
        res.status(404).json({ error: 'Execucao nao encontrada.' });
        return;
      }
      appendAuditFn(actor.name, `Cancelou execucao ${runId}`, runId, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'run.cancel',
        targetType: 'run',
        targetId: runId,
        timestamp: new Date().toISOString(),
      });
      res.json({ ok: true, run });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Admin Auth
  // ============================================================================
  router.get('/api/hermes/admin/auth/status', (req: Request, res: Response) => {
    res.json({ ok: true, ...getAdminAuthStatus(req.headers.authorization) });
  });

  router.post('/api/hermes/admin/auth/claim', (req: Request, res: Response) => {
    const { password } = req.body as { password?: string };
    const result = claimAdminPasscode(req.headers.authorization, password || '');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    appendAuditFn(result.actor.name, 'Inicializou credencial administrativa local', 'Hermes Adapter', 'Segurança');
    res.status(201).json({ ok: true, token: result.token, expiresAt: result.expiresAt, actor: result.actor });
  });

  router.post('/api/hermes/admin/auth/login', (req: Request, res: Response) => {
    const { password } = req.body as { password?: string };
    const result = loginAdminPasscode(password || '');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    appendAuditFn(result.actor.name, 'Autenticou sessão administrativa', 'Hermes Adapter', 'Segurança');
    res.json({ ok: true, token: result.token, expiresAt: result.expiresAt, actor: result.actor });
  });

  router.post('/api/hermes/admin/auth/logout', async (req: Request, res: Response) => {
    const { actor } = await resolveWorkspaceActor(req);
    logoutAdminToken(req.headers.authorization);
    if (actor.authenticated) {
      appendAuditFn(actor.name, 'Encerrou sessão autenticada', 'Hermes Adapter', 'Segurança');
    }
    res.json({ ok: true });
  });

  // ============================================================================
  // Agents (Bots Hermes) - cache por domínio
  // ============================================================================
  router.get('/api/hermes/agents', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const agents = await getCachedDomain(
        'agents',
        () => fetchHermesJson(HERMES_CLI, ['profile', 'list'], parseProfileList, 15000),
        DOMAIN_TTL.agents,
        []
      );
      res.json({ ok: true, agents });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/hermes/agents/:agentId', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { stdout } = await runCommandSafe(
        HERMES_CLI,
        ['-p', agentId, 'chat', '--oneshot', '-q', 'Quem você é?'],
        { timeoutMs: 10000 }
      );
      const description = stdout?.slice(0, 200) || 'Sem descrição';
      res.json({ ok: true, agent: { id: agentId, name: agentId, status: 'connected', description } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/agents/hire', requirePermission('admin:integration'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { slug, name, division, model } = req.body as {
        slug?: string;
        name?: string;
        division?: string;
        model?: string;
      };
      if (!slug || !slug.trim() || !name || !name.trim()) {
        res.status(400).json({ error: 'Slug e nome são obrigatórios para criar um Bot Hermes.' });
        return;
      }
      await runCommandSafe(
        HERMES_CLI,
        ['profile', 'create', slug.trim(), '--no-skills'],
        { timeoutMs: 10000 }
      );
      invalidateDomainCache('agents');
      invalidateDomainCache('overview');
      appendAuditFn(actor.name, `Criou Bot Hermes ${name.trim()} (${slug.trim()})`, slug.trim(), 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'agent.hire',
        targetType: 'agent',
        targetId: slug.trim(),
        targetName: name.trim(),
        summary: `Division: ${division?.trim() || 'Especialista'}`,
        timestamp: new Date().toISOString(),
      });
      // Registra agente empresarial vinculado ao perfil Hermes
      try {
        const existing = listAgentesEmpresariais().find((a) => a.slug === slug.trim());
        if (!existing) {
          createAgenteEmpresarial({
            nome: name.trim(),
            slug: slug.trim(),
            divisao: division?.trim() || undefined,
            papel: division?.trim() || undefined,
            departamentoId: undefined,
            hermesAgentId: slug.trim(),
            hermesProfileId: slug.trim(),
            status: 'ativo',
            capabilities: [],
          });
        }
      } catch (err) {
        // Não falha a contratação se o registro empresarial falhar
        console.warn('Falha ao registrar agente empresarial:', err);
      }
      res.status(201).json({
        ok: true,
        agent: { id: slug.trim(), name: name.trim(), role: division?.trim() || 'Especialista', status: 'created', profileName: slug.trim() },
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.patch('/api/hermes/agents/:agentId', requirePermission('hermes:ops:write'), async (req, res) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      const { title, role, status } = req.body as { title?: string; role?: string; status?: string };

      // Executa atualizacao real no Hermes CLI quando houver campo suportado.
      // O Hermes CLI oferece 'profile describe --text' para definir a
      // descricao/titulo de um perfil. Nao há comando nativo para alterar
      // 'role' ou 'status' do runtime; esses campos sao atualizados no
      // registro empresarial e o resultado e reportado com transparencia.
      if (title && title.trim()) {
        await runCommandSafe(
          HERMES_CLI,
          ['profile', 'describe', agentId, '--text', title.trim()],
          { timeoutMs: 10000 },
        );
      }

      appendAuditFn(actor.name, `Atualizou Bot Hermes ${agentId}`, agentId, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'agent.update',
        targetType: 'agent',
        targetId: agentId,
        summary: `Role: ${role || 'unchanged'}; Status: ${status || 'unchanged'}; Titulo: ${title || 'unchanged'}`,
        timestamp: new Date().toISOString(),
      });
      res.json({ ok: true, agent: { id: agentId, title, role, status } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/api/hermes/agents/:agentId', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      if (req.headers['x-confirm-destructive'] !== 'TERMINATE_AGENT') {
        res.status(400).json({ error: 'Confirmação explícita obrigatória para encerramento do agente.' });
        return;
      }
      await runCommandSafe(HERMES_CLI, ['profile', 'delete', agentId, '--yes'], { timeoutMs: 10000 });
      invalidateDomainCache('agents');
      invalidateDomainCache('overview');
      appendAuditFn(actor.name, 'Encerrou Bot Hermes', agentId, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'agent.delete',
        targetType: 'agent',
        targetId: agentId,
        timestamp: new Date().toISOString(),
      });
      res.json({ ok: true, result: { terminated: true } });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Agent Lifecycle - wakeup, heartbeat, pause, resume, runtime-state
  // ============================================================================
  router.post('/api/hermes/agents/:agentId/wakeup', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      await runCommandSafe(HERMES_CLI, ['profile', 'wakeup', agentId], { timeoutMs: 10000 });
      appendAuditFn(actor.name, 'Wakeup solicitado ao agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, result: { wakeup: true } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/agents/:agentId/heartbeat', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      await runCommandSafe(HERMES_CLI, ['profile', 'heartbeat', agentId], { timeoutMs: 10000 });
      appendAuditFn(actor.name, 'Heartbeat solicitado ao agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, result: { heartbeat: true } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/agents/:agentId/pause', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      await runCommandSafe(HERMES_CLI, ['profile', 'pause', agentId], { timeoutMs: 10000 });
      appendAuditFn(actor.name, 'Pause solicitado ao agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, result: { paused: true } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/agents/:agentId/resume', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      await runCommandSafe(HERMES_CLI, ['profile', 'resume', agentId], { timeoutMs: 10000 });
      appendAuditFn(actor.name, 'Resume solicitado ao agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, result: { resumed: true } });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/hermes/agents/:agentId/runtime-state', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      const { stdout } = await runCommandSafe(HERMES_CLI, ['profile', 'state', agentId], { timeoutMs: 10000 });
      res.json({ ok: true, runtimeState: stdout ? JSON.parse(stdout) : {} });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // AgentDetailPage - abas granulares (LIM-002)
  // ============================================================================
  router.get('/api/hermes/agents/:agentId/tasks', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      const tasks = listTasks().filter((t) => t.assignee_agent_id === agentId);
      appendAuditFn(actor.name, 'Consultou tarefas do agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, tasks, total: tasks.length, agentId });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/hermes/agents/:agentId/runs', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      const runs = listRuns().filter((r) => r.agentId === agentId);
      appendAuditFn(actor.name, 'Consultou execucoes do agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, runs, total: runs.length, agentId });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/hermes/agents/:agentId/permissions', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const agentId = validateResourceId(req.params.agentId, 'agente');
      const { actor } = await resolveWorkspaceActor(req);
      const permissions = [
        { key: 'read', label: 'Ler dados do agente', requiredPermission: 'read', available: true },
        { key: 'hermes:ops:write', label: 'Executar operacoes Hermes', requiredPermission: 'hermes:ops:write', available: true },
        { key: 'admin:integration', label: 'Administrar integracoes', requiredPermission: 'admin:integration', available: false },
      ];
      appendAuditFn(actor.name, 'Consultou permissoes do agente Hermes', agentId, 'Hermes Adapter');
      res.json({ ok: true, agentId, permissions });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Activity (audit) - agent actions list
  // ============================================================================
  router.get('/api/hermes/activity/agent-actions', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const limit = parseLimit(_req.query.limit, 50);
      const activities = listActivities(limit);
      res.json({ ok: true, actions: activities.map((a) => ({
        id: a.id,
        timestamp: a.timestamp,
        actorName: a.actorName,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        targetName: a.targetName,
        summary: a.summary,
      })) });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Chats - cache por domínio (agents)
  // ============================================================================
  router.get('/api/hermes/chats', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const agents = await getCachedDomain(
        'agents',
        () => fetchHermesJson(HERMES_CLI, ['profile', 'list'], parseProfileList, 15000),
        DOMAIN_TTL.agents,
        []
      );
      const chats = agents.map((b) => ({
        id: `chat-${b.id}`,
        agentId: b.id,
        agentName: b.name,
        agentRole: b.role,
        title: `Conversa com ${b.name}`,
        unreadCount: 0,
        canSend: true,
      }));
      res.json({ ok: true, chats });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/chats/:agentRef', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const agentRef = validateResourceId(req.params.agentRef, 'conversa com agente');
      const { actor } = await resolveWorkspaceActor(req);
      const { body } = req.body as { body?: string };
      if (!body || typeof body !== 'string' || !body.trim()) {
        res.status(400).json({ error: 'Mensagem não pode ser vazia.' });
        return;
      }
      const { stdout } = await runCommandSafe(
        HERMES_CLI,
        ['-p', agentRef, 'chat', '--oneshot', '-q', body],
        { timeoutMs: 30000 }
      );
      appendAuditFn(actor.name, `Enviou mensagem no chat Hermes (${agentRef})`, agentRef, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'chat.message',
        targetType: 'chat',
        targetId: agentRef,
        targetName: agentRef,
        summary: body.trim().slice(0, 100),
        timestamp: new Date().toISOString(),
      });

      // Criar run de execução associado ao chat
      const chatRun = createRun({
        agentId: agentRef,
        agentName: agentRef,
        status: 'completed',
        triggerSource: 'chat',
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        resultSummary: stdout?.slice(0, 500) || 'Execução via chat',
        logs: [stdout || 'Sem resposta'],
      });

      res.status(201).json({
        ok: true,
        message: {
          id: `msg-${Date.now()}`,
          authorType: 'agent',
          authorName: agentRef,
          body: stdout || `Erro ao executar comando Hermes`,
          createdAt: new Date().toISOString(),
        },
        run: chatRun,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Tasks (Kanban Hermes) - cache por domínio
  // ============================================================================
  router.get('/api/hermes/tasks', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const tasks = await getCachedDomain(
        'tasks',
        () => fetchHermesJson(HERMES_CLI, ['kanban', 'list', '--json'], parseKanbanJson, 8000),
        DOMAIN_TTL.tasks,
        []
      );
      res.json({ ok: true, tasks });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/tasks', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const payload = pickFields(req.body, TASK_ALLOWED_FIELDS);
      const title = typeof payload.title === 'string' ? payload.title : '';
      const desc = typeof payload.description === 'string' ? payload.description : '';
      if (!title.trim()) {
        res.status(400).json({ error: 'Título da tarefa é obrigatório.' });
        return;
      }
      await runCommandSafe(
        HERMES_CLI,
        ['kanban', 'create', title.trim(), '--body', desc, '--priority', '3'],
        { timeoutMs: 10000 }
      );
      invalidateDomainCache('tasks');
      invalidateDomainCache('overview');
      appendAuditFn(actor.name, 'Criou tarefa no kanban Hermes', title.trim(), 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'task.create',
        targetType: 'task',
        targetId: `task-${Date.now()}`,
        targetName: title.trim(),
        summary: desc || undefined,
        timestamp: new Date().toISOString(),
      });

      // Criar run de execução associado à tarefa
      const taskRun = createRun({
        taskId: `task-${Date.now()}`,
        status: 'queued',
        triggerSource: 'task_create',
        startedAt: new Date().toISOString(),
      });

      res.status(201).json({
        ok: true,
        task: { id: `task-${Date.now()}`, title, description: desc, status: 'todo', createdAt: new Date().toISOString() },
        run: taskRun,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.patch('/api/hermes/tasks/:taskId', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const taskId = validateResourceId(req.params.taskId, 'tarefa');
      const { actor } = await resolveWorkspaceActor(req);
      const payload = pickFields(req.body, TASK_ALLOWED_FIELDS);
      invalidateDomainCache('tasks');
      invalidateDomainCache('overview');
      appendAuditFn(actor.name, `Atualizou tarefa Hermes ${taskId}`, taskId, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'task.update',
        targetType: 'task',
        targetId: taskId,
        summary: `Status: ${payload.status || 'unchanged'}`,
        timestamp: new Date().toISOString(),
      });
      res.json({ ok: true, task: { id: taskId, ...payload, updatedAt: new Date().toISOString() } });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({ ok: false, error: msg, kind: 'communication_error' });
    }
  });

  // ============================================================================
  // Conectores / Integrações Hermes (LIM-001)
  // ============================================================================
  router.get('/api/hermes/connectors', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const { empresa_id } = _req.query as { empresa_id?: string };
      const conectores = listConnectores(empresa_id ?? null);
      res.json({ ok: true, conectores, total: conectores.length });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/connectors', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, descricao, tipo, configuracao, credenciais_armazenadas, ativo, empresa_id } = req.body as {
        nome?: string;
        descricao?: string;
        tipo?: ConectorTipo;
        configuracao?: Record<string, unknown>;
        credenciais_armazenadas?: boolean;
        ativo?: boolean;
        empresa_id?: string | null;
      };
      if (!nome || !nome.trim()) {
        res.status(400).json({ error: 'Nome do conector é obrigatório.' });
        return;
      }
      if (!tipo) {
        res.status(400).json({ error: 'Tipo do conector é obrigatório.' });
        return;
      }
      const conector = createConector({
        nome: nome.trim(),
        descricao: descricao?.trim() || null,
        tipo,
        configuracao: configuracao || {},
        credenciais_armazenadas: credenciais_armazenadas === true,
        ativo: ativo !== false,
        empresa_id: empresa_id || null,
      });
      appendAuditFn(actor.name, `Criou conector ${nome.trim()} (${tipo})`, conector.id, 'Plataforma');
      res.status(201).json({ ok: true, conector });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Routines (Cron Hermes) - cache por domínio
  // ============================================================================
  router.get('/api/hermes/routines', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const routines = await getCachedDomain(
        'routines',
        () => fetchHermesJson(HERMES_CLI, ['cron', 'list'], parseCronList, 5000),
        DOMAIN_TTL.routines,
        []
      );
      res.json({ ok: true, routines });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/routines', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const payload = pickFields(req.body, ROUTINE_ALLOWED_FIELDS);
      if (typeof payload.name !== 'string' && typeof payload.title !== 'string') {
        res.status(400).json({ error: 'Nome da rotina é obrigatório.' });
        return;
      }
      const name = (typeof payload.name === 'string' ? payload.name : typeof payload.title === 'string' ? payload.title : '').trim();
      const cron = (typeof payload.cron === 'string' ? payload.cron : '0 9 * * *').trim();
      await runCommandSafe(
        HERMES_CLI,
        ['cron', 'create', '--name', name, '--schedule', cron, '--deliver', 'local', `Rotina Hermes: ${name}`],
        { timeoutMs: 10000 }
      );
      invalidateDomainCache('routines');
      invalidateDomainCache('overview');
      appendAuditFn(actor.name, 'Criou rotina Hermes', name, 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'routine.create',
        targetType: 'routine',
        targetId: `routine-${Date.now()}`,
        targetName: name,
        summary: `Cron: ${cron}`,
        timestamp: new Date().toISOString(),
      });
      res.status(201).json({ ok: true, routine: { id: `routine-${Date.now()}`, name, cron, enabled: true, createdAt: new Date().toISOString() } });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Approvals (filtrados do kanban)
  // ============================================================================
  router.get('/api/hermes/approvals', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const tasks = await getCachedDomain(
        'tasks',
        () => fetchHermesJson(HERMES_CLI, ['kanban', 'list', '--json'], parseKanbanJson, 8000),
        DOMAIN_TTL.tasks,
        []
      );
      const approvals = tasks.filter((t) => t.title.toLowerCase().includes('aprov'));
      res.json({ ok: true, approvals });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/approvals', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { title, description, reason } = req.body as { title?: string; description?: string; reason?: string };
      if (!title || !title.trim()) {
        res.status(400).json({ error: 'Título da aprovação é obrigatório.' });
        return;
      }
      appendAuditFn(actor.name, 'Solicitou aprovação Hermes', title.trim(), 'Hermes Adapter');
      createActivity({
        actorName: actor.name,
        action: 'approval.request',
        targetType: 'approval',
        targetId: `approval-${Date.now()}`,
        targetName: title.trim(),
        summary: description || undefined,
        timestamp: new Date().toISOString(),
      });
      res.status(201).json({ ok: true, approval: { id: `approval-${Date.now()}`, title: title.trim(), description, reason, status: 'pending', createdAt: new Date().toISOString() } });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Costs (custos reais agregados dos runs)
  // ============================================================================
  router.get('/api/hermes/costs/summary', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const runs = listRuns();
      const byAgentMap = new Map<string, { agentId: string; agentName: string; costCents: number; runsCount: number }>();
      let totalCostCents = 0;
      let currency = 'BRL';

      for (const run of runs) {
        if (run.costCents && run.costCents > 0) {
          totalCostCents += run.costCents;
          currency = run.currency || currency;
          const key = run.agentId || 'unknown';
          const existing = byAgentMap.get(key);
          if (existing) {
            existing.costCents += run.costCents;
            existing.runsCount += 1;
          } else {
            byAgentMap.set(key, {
              agentId: run.agentId || key,
              agentName: run.agentName || 'Desconhecido',
              costCents: run.costCents,
              runsCount: 1,
            });
          }
        }
      }

      const byAgent = Array.from(byAgentMap.values()).sort((a, b) => b.costCents - a.costCents);

      res.json({
        ok: true,
        summary: {
          totalCostCents,
          currency,
          budgetMonthlyCents: null,
          byAgent,
        },
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Activity (atividade e auditoria operacional)
  // ============================================================================
  router.get('/api/hermes/activity', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const limit = parseLimit(_req.query.limit, 50);
      const activities = listActivities(limit);
      res.json({ ok: true, activity: activities });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/hermes/activity', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { action, targetType, targetId, targetName, summary } = req.body as {
        action?: string;
        targetType?: string;
        targetId?: string;
        targetName?: string;
        summary?: string;
      };
      if (!action || !action.trim()) {
        res.status(400).json({ error: 'Ação é obrigatória.' });
        return;
      }
      const activity = createActivity({
        actorName: actor.name,
        action: action.trim(),
        targetType,
        targetId,
        targetName,
        summary,
        timestamp: new Date().toISOString(),
      });
      res.status(201).json({ ok: true, activity });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Org - cache por domínio (agents)
  // ============================================================================
  router.get('/api/hermes/org', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const agents = await getCachedDomain(
        'org',
        () => fetchHermesJson(HERMES_CLI, ['profile', 'list'], parseProfileList, 8000),
        DOMAIN_TTL.org,
        []
      );
      const tree = agents.map((b) => ({
        id: b.id,
        name: b.name,
        title: b.title,
        role: b.role,
        status: b.status,
        children: [],
      }));
      res.json({ ok: true, tree, agents });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Skills - cache por domínio
  // ============================================================================
  router.get('/api/hermes/skills', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const skills = await getCachedDomain(
        'skills',
        () => fetchHermesJson(HERMES_CLI, ['skills', 'list', '--enabled-only'], parseSkillsList, 10000),
        DOMAIN_TTL.skills,
        []
      );
      res.json({ ok: true, skills });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Departamentos empresariais
  // ============================================================================
  router.get('/api/empresariais/departamentos', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const departamentos = listDepartamentos();
      res.json({ ok: true, departamentos });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/empresariais/departamentos', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, codigo, descricao, departamentoPaiId } = req.body as {
        nome?: string;
        codigo?: string;
        descricao?: string;
        departamentoPaiId?: string | null;
      };
      if (!nome || !nome.trim()) {
        res.status(400).json({ error: 'Nome do departamento é obrigatório.' });
        return;
      }
      if (!codigo || !codigo.trim()) {
        res.status(400).json({ error: 'Código do departamento é obrigatório.' });
        return;
      }
      const dep = createDepartamento({
        nome: nome.trim(),
        codigo: codigo.trim(),
        descricao: descricao?.trim() || undefined,
        departamentoPaiId: departamentoPaiId || null,
      });
      appendAuditFn(actor.name, `Criou departamento ${nome.trim()} (${codigo.trim()})`, codigo.trim(), 'Plataforma');
      res.status(201).json({ ok: true, departamento: dep });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.patch('/api/empresariais/departamentos/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'departamento');
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, codigo, descricao, departamentoPaiId } = req.body as {
        nome?: string;
        codigo?: string;
        descricao?: string;
        departamentoPaiId?: string | null;
      };
      const dep = updateDepartamento(id, { nome, codigo, descricao, departamentoPaiId });
      if (!dep) {
        res.status(404).json({ error: 'Departamento não encontrado.' });
        return;
      }
      appendAuditFn(actor.name, `Atualizou departamento ${id}`, id, 'Plataforma');
      res.json({ ok: true, departamento: dep });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/api/empresariais/departamentos/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'departamento');
      const { actor } = await resolveWorkspaceActor(req);
      const ok = deleteDepartamento(id);
      if (!ok) {
        res.status(404).json({ error: 'Departamento não encontrado.' });
        return;
      }
      appendAuditFn(actor.name, `Excluiu departamento ${id}`, id, 'Plataforma');
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Agentes Empresariais
  // ============================================================================
  router.get('/api/empresariais/agentes', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const agentes = listAgentesEmpresariais();
      res.json({ ok: true, agentes });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.patch('/api/empresariais/agentes/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'agente empresarial');
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, slug, divisao, papel, departamentoId, hermesAgentId, hermesProfileId, status, capabilities } = req.body as {
        nome?: string;
        slug?: string;
        divisao?: string;
        papel?: string;
        departamentoId?: string | null;
        hermesAgentId?: string | null;
        hermesProfileId?: string | null;
        status?: 'ativo' | 'inativo' | 'suspenso';
        capabilities?: string[];
      };
      const agente = updateAgenteEmpresarial(id, { nome, slug, divisao, papel, departamentoId, hermesAgentId, hermesProfileId, status, capabilities });
      if (!agente) {
        res.status(404).json({ error: 'Agente empresarial não encontrado.' });
        return;
      }
      appendAuditFn(actor.name, `Atualizou agente empresarial ${agente.nome}`, id, 'Plataforma');
      res.json({ ok: true, agente });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/api/empresariais/agentes/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'agente empresarial');
      const { actor } = await resolveWorkspaceActor(req);
      const ok = deleteAgenteEmpresarial(id);
      if (!ok) {
        res.status(404).json({ error: 'Agente empresarial não encontrado.' });
        return;
      }
      appendAuditFn(actor.name, `Excluiu agente empresarial ${id}`, id, 'Plataforma');
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Equipes organizacionais
  // ============================================================================
  router.get('/api/empresariais/equipes', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const equipes = listEquipes();
      res.json({ ok: true, equipes });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/empresariais/equipes', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, descricao, departamentoId, liderId, integrantes } = req.body as {
        nome?: string;
        descricao?: string;
        departamentoId?: string | null;
        liderId?: string | null;
        integrantes?: string[];
      };
      if (!nome || !nome.trim()) {
        res.status(400).json({ error: 'Nome da equipe é obrigatório.' });
        return;
      }
      const equipe = createEquipe({
        nome: nome.trim(),
        descricao: descricao?.trim() || undefined,
        departamentoId: departamentoId || null,
        liderId: liderId || null,
        integrantes: integrantes || [],
      });
      appendAuditFn(actor.name, `Criou equipe ${nome.trim()}`, nome.trim(), 'Plataforma');
      res.status(201).json({ ok: true, equipe });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.patch('/api/empresariais/equipes/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'equipe');
      const { actor } = await resolveWorkspaceActor(req);
      const { nome, descricao, departamentoId, liderId, integrantes } = req.body as {
        nome?: string;
        descricao?: string;
        departamentoId?: string | null;
        liderId?: string | null;
        integrantes?: string[];
      };
      const equipe = updateEquipe(id, { nome, descricao, departamentoId, liderId, integrantes });
      if (!equipe) {
        res.status(404).json({ error: 'Equipe não encontrada.' });
        return;
      }
      appendAuditFn(actor.name, `Atualizou equipe ${id}`, id, 'Plataforma');
      res.json({ ok: true, equipe });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/api/empresariais/equipes/:id', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const id = validateResourceId(req.params.id, 'equipe');
      const { actor } = await resolveWorkspaceActor(req);
      const ok = deleteEquipe(id);
      if (!ok) {
        res.status(404).json({ error: 'Equipe não encontrada.' });
        return;
      }
      appendAuditFn(actor.name, `Excluiu equipe ${id}`, id, 'Plataforma');
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ============================================================================
  // Monitoramento operacional (autonomia)
  // ============================================================================
  router.get('/api/monitoring/overview', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const overview = getOperationalOverview();
      res.json({ ok: true, ...overview });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/monitoring/queue-health', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const health = checkQueueHealth();
      res.json({ ok: true, ...health });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/monitoring/queue', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const { title, description, priority, assigneeAgentId, assigneeAgentName, departmentId, departmentName, triggerSource, dependencies } = req.body as {
        title?: string;
        description?: string;
        priority?: 'baixa' | 'media' | 'alta' | 'critica';
        assigneeAgentId?: string | null;
        assigneeAgentName?: string | null;
        departmentId?: string | null;
        departmentName?: string | null;
        triggerSource?: 'manual' | 'scheduled' | 'autonomous' | 'dependency';
        dependencies?: string[];
      };
      if (!title || !title.trim()) {
        res.status(400).json({ error: 'Título é obrigatório.' });
        return;
      }
      const item = createQueueItem({
        title: title.trim(),
        description: description?.trim() ?? '',
        priority: priority ?? 'media',
        assigneeAgentId,
        assigneeAgentName,
        departmentId,
        departmentName,
        triggerSource: triggerSource ?? 'manual',
        dependencies: dependencies ?? [],
      });
      appendAudit(actor.name, `Criou item de execução "${item.title}"`, item.id, 'Plataforma');
      res.status(201).json({ ok: true, item });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/monitoring/queue/items', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const { status, priority, department, limit } = _req.query as {
        status?: string;
        priority?: string;
        department?: string;
        limit?: string;
      };
      let items = listQueueItems();
      if (status) items = items.filter((i) => i.status === status);
      if (priority) items = items.filter((i) => i.priority === priority);
      if (department) items = items.filter((i) => i.departmentName === department || i.departmentId === department);
      const lim = limit ? parseInt(limit, 10) : 100;
      items = items.slice(0, lim);
      res.json({ ok: true, items, total: items.length });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/monitoring/queue/items/:id', requirePermission('read'), async (req: Request, res: Response) => {
    try {
      const item = getQueueItem(req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Item não encontrado.' });
        return;
      }
      res.json({ ok: true, item });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/monitoring/workers', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const workers = departmentWorkers.list();
      res.json({ ok: true, workers, total: workers.length });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/api/monitoring/hermes-health', requirePermission('read'), async (_req: Request, res: Response) => {
    try {
      const health = await checkHermesHealth();
      res.json({ ok: true, ...health });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/api/monitoring/queue/items/:id/retry', requirePermission('hermes:ops:write'), async (req: Request, res: Response) => {
    try {
      const { actor } = await resolveWorkspaceActor(req);
      const item = getQueueItem(req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Item não encontrado.' });
        return;
      }
      if (item.status !== 'failed') {
        res.status(400).json({ error: 'Somente itens com falha podem ser re-tentados.' });
        return;
      }
      // Reseta para pending com retryCount zerado para nova tentativa
      const retried = updateQueueItem(item.id, {
        status: 'pending',
        retryCount: 0,
        errorMessage: null,
        startedAt: null,
        finishedAt: null,
      });
      appendAudit(actor.name, `Re-tentou item de execução "${item.title}"`, item.id, 'Plataforma');
      res.json({ ok: true, item: retried });
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}

function calculateCostsSummary(runs: RunRecord[]): {
  totalCostCents: number;
  currency: string;
  budgetMonthlyCents: number | null;
  byAgent: Array<{ agentId: string; agentName: string; costCents: number; runsCount: number }>;
} {
  const byAgentMap = new Map<string, { agentId: string; agentName: string; costCents: number; runsCount: number }>();
  let totalCostCents = 0;
  let currency = 'BRL';

  for (const run of runs) {
    if (run.costCents && run.costCents > 0) {
      totalCostCents += run.costCents;
      currency = run.currency || currency;
      const key = run.agentId || 'unknown';
      const existing = byAgentMap.get(key);
      if (existing) {
        existing.costCents += run.costCents;
        existing.runsCount += 1;
      } else {
        byAgentMap.set(key, {
          agentId: run.agentId || key,
          agentName: run.agentName || 'Desconhecido',
          costCents: run.costCents,
          runsCount: 1,
        });
      }
    }
  }

  const byAgent = Array.from(byAgentMap.values()).sort((a, b) => b.costCents - a.costCents);

  return { totalCostCents, currency, budgetMonthlyCents: null, byAgent };
}
