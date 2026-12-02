import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../../server.ts';

/**
 * Testes de integracao das rotas Hermes novas (LIM-001, LIM-002, LIM-004).
 *
 * Comprovam que os endpoints estao montados no router e protegidos por
 * autenticacao (requirePermission). Requisicoes anonimas devem retornar 403.
 */
describe('Rotas Hermes novas — montagem e protecao (LIM-001 a LIM-004)', () => {
  const AGENT_ID = 'agente-teste-01';
  const RUN_ID = 'run-teste-01';

  describe('LIM-001 — Conectores / integracoes', () => {
    it('GET /api/hermes/connectors exige autenticacao (anonimo rejeitado)', async () => {
      const res = await request(app).get('/api/hermes/connectors');
      expect(res.status).toBe(403);
    });

    it('POST /api/hermes/connectors exige autenticacao (anonimo rejeitado)', async () => {
      const res = await request(app)
        .post('/api/hermes/connectors')
        .send({ nome: 'Conector Teste', tipo: 'api' });
      expect(res.status).toBe(403);
    });
  });

  describe('LIM-002 — Abas granulares do AgentDetailPage', () => {
    it('GET /api/hermes/agents/:agentId/tasks exige autenticacao', async () => {
      const res = await request(app).get(`/api/hermes/agents/${AGENT_ID}/tasks`);
      expect(res.status).toBe(403);
    });

    it('GET /api/hermes/agents/:agentId/runs exige autenticacao', async () => {
      const res = await request(app).get(`/api/hermes/agents/${AGENT_ID}/runs`);
      expect(res.status).toBe(403);
    });

    it('GET /api/hermes/agents/:agentId/permissions exige autenticacao', async () => {
      const res = await request(app).get(`/api/hermes/agents/${AGENT_ID}/permissions`);
      expect(res.status).toBe(403);
    });
  });

  describe('LIM-004 — Cancelamento de execucao', () => {
    it('POST /api/hermes/runs/:runId/cancel exige autenticacao', async () => {
      const res = await request(app).post(`/api/hermes/runs/${RUN_ID}/cancel`);
      expect(res.status).toBe(403);
    });
  });
});
