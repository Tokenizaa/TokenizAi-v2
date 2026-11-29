# 24 — Estratégia de Testes para Incorporação Paperclip → TokenizAi V2

**Repositório:** TokenizAi-v2
**Caminho:** documentação institucional/24-ESTRATEGIA-TESTES-INCORPORACAO.md
**Versão:** 1.0
**Data:** 29 de novembro de 2026
**Responsável:** Hermes Agent (Test Automation Engineer)
**Status:** Planejado — aguardando execução
**Classificação:** Estratégia de testes com padrões do Test Automation Engineer

---

## 1. Objetivo e escopo

Definir a bateria de testes que valida a incorporação do núcleo funcional do Paperclip no TokenizAi V2 (módulos: organizações, agentes com lifecycle, equipes/departamentos, projetos, tarefas hierárquicas, execuções com heartbeat, aprovações, rotinas, conectores, orçamentos, auditoria, UI).

Escopo da estratégia:
- Testes unitários (vitest) — lógica pura, parsers, validadores, regras de negócio.
- Testes de integração — endpoints `/api/hermes/*`, `/api/enterprise/*`, `/api/empresas/*`, `/api/orcamentos`, `/api/connectores`, contra banco Supabase de staging.
- Testes E2E (Playwright) — jornadas críticas do usuário: login, criar empresa, contratar agente, criar projeto, criar tarefa, executar, aprovar, rotina, orçamento.
- Correção dos testes que travam (vitest não conclui por chamada ao CLI Hermes real sem timeout).
- Testes de contrato de API (Zod/OpenAPI).
- Testes de navegação e acessibilidade (WCAG 2.1 AA).
- Plano de execução para homologação.

---

## 2. Critérios de qualidade (Test Automation Engineer)

Aplicar as regras críticas do especialista:

1. **Nenhum `sleep`/hard wait.** Esperar condições: estado do elemento, resposta de rede, mudança de URL.
2. **Testes own their data.** Cada teste cria o que precisa via API (não via UI) e tolera irmãos paralelos.
3. **Selecionar como um usuário, não como crawler DOM.** `getByRole('button', { name: '...' })` primeiro; `data-testid` só como escape hatch; seletores CSS frágeis nunca.
4. **E2E é o topo da pirâmide.** Só no browser o que não dá para provar em unit/API.
5. **Setup via API, assert via UI.** Login via API, sessão armazenada, nunca logar via form em 200 testes.
6. **Quarentena rápida, raiz de causa sempre.** Teste flaky sai da suíte bloqueadora em 24h e entra em triage.
7. **Toda falha debugável por artefatos.** Trace, screenshot, vídeo, console, network log anexados a cada falha de CI.
8. **Retries são instrumentação, não tratamento.** Teste que precisa de retry não passa como pronto.

Suíte bloqueadora: pass rate ≥ 99.5%, retries ≤ 1, flake rate < 0.5%, duração total < 10 min via sharding, 100% de falhas de CI debugáveis por artefatos.

---

## 3. Arquitetura da pirâmide de testes

| Camada | Ferramenta | Escopo | Local | Critério |
|--------|-----------|--------|-------|----------|
| Unitários | vitest | parsers (`parseProfileList`, `parseCronList`, `HermesTaskDto`), validadores Zod, regras RBAC (`hasPermission`), cálculos orçamentários (`amount - spent`), transformações de DTO | `server/*.test.ts`, `src/*.test.ts` | 0 erros, execução em < 2 min |
| Integração | vitest + supertest | endpoints REST contra Supabase staging, persistência `SupabaseRepository`, migrations 002-011, RLS isolamento por empresa, `appendAuditFn` ativo | `server/integrations/*/*.test.ts` | contratos 200/201, RLS bloqueia cross-empresa |
| Contrato | vitest + zod | OpenAPI/Zod schemas de `/api/agents/hire`, `/api/empresas/*`, `/api/orcamentos`, `/api/connectores` | `server/contracts/*.test.ts` | request/response validam schema |
| E2E | Playwright | jornadas críticas (login → empresa → agente → projeto → tarefa → execução → aprovação → rotina → orçamento) | `e2e/*.spec.ts` | pass rate ≥ 99.5%, < 10 min shardado |
| Acessibilidade | axe-core / Playwright | WCAG 2.1 AA nas páginas críticas (TasksPage, AgentsPage, Dashboard, Approvals) | `e2e/a11y/*.spec.ts` | zero violações críticas |

---

## 4. Bloqueador conhecido: vitest trava com CLI Hermes real

**Evidência (RELATORIO_ESTADO_ATUAL_E_PLANO_PRODUCAO.md §3.3):** `npm run test` não conclui. Suspeita forte: testes de integração em `server/integrations/hermes/` (`cliRunner.test.ts`, `hermes.integration.test.ts`) invocam o CLI Hermes real (`/home/lg/.local/bin/hermes`) e travam sem saída. É o principal bloqueador de CI.

**Plano de correção:**
1. Identificar exatamente qual teste chama o CLI sem timeout de processo (`lifecycle.wait(handle, timeout_seconds=330)` não protege contra spawn pendente).
2. Substituir chamadas reais ao CLI por mock/spy quando o binário não estiver disponível (`existsSync(HERMES_CLI)` falso → skip).
3. Adicionar `timeout` explícito a cada spawn de processo filho.
4. Separar testes que exigem Hermes CLI em suíte não-bloqueadora (executar só quando `HERMES_CLI` presente).
5. Re-executar `npm run test` até concluir com saída limpa.

Critério de conclusão: `npm run test` encerra com código 0 (ou todos os testes não-Hermes passam; testes Hermes são skipped quando CLI ausente).

---

## 5. Testes unitários (vitest)

### 5.1 Parsers Hermes
- `parseProfileList`: retorna campos completos (`id`, `name`, `description`, `status` + `key`, `slug`, `version`, `folderPath`, `source`) quando o backend os envia; graceful quando ausentes.
- `parseCronList`: retorna dados reais da tabela `routines`, nunca `[]` stub.
- `HermesTaskDto` / `HermesSkillDto` / `HermesRunDto`: mapeiam campos do backend sem perder dados.

### 5.2 Validadores Zod
- `HireAgentInputSchema`: slug obrigatório, `divisionOverride` opcional, `runtimeEngine` enum válido.
- `NettoscorpFrontmatterSchema`: defesa contra prompt injection (campos externos só entram após validação).
- `HireRequest` (OpenAPI): contrato de contratação de agente.

### 5.3 Regras de negócio
- `hasPermission`/`requirePermission`: Diretoria Executiva = tudo; Gestor Operacional = projects + hermes ops; outros = restrito.
- Cálculo orçamentário: `restante_cents = amount_cents - spent_cents`; `uso_pct` arredondado 2 casas; `alert_threshold_pct` dispara notificação.
- RLS isolamento por `empresa_id`: consulta de empresa A não retorna linhas de empresa B.

### 5.4 Transformações de DTO
- `rowToProject`: não descarta `deliverables`/`activities`.
- `rowToClient`: não descarta `interactions`.
- `rowToSubscription`: não descarta `payments`.

---

## 6. Testes de integração

### 6.1 Endpoints organizações/empresas
- `GET /api/empresas`: lista empresas; isolamento por `empresa_id` do actor.
- `POST /api/empresas`: cria empresa; `codigo` único.
- `PATCH /api/empresas/:id`: atualiza campos permitidos.
- RLS: usuário de empresa A não consegue ler/escrever empresa B (tentativa retorna 403 ou vazio).

### 6.2 Endpoints agentes/runtime
- `POST /api/agentes-runtime` com `trigger_hermes: true`: dispara CLI `profile create <slug> --no-skills`; registra sucesso/erro em `agent_lifecycle_events`.
- `PATCH /api/agentes-runtime/:id` com `trigger_hermes`: altera `life_cycle_state` (CREATED/ACTIVE/PAUSED/TERMINATED/ERROR).
- Sem CLI Hermes: operação graceful, estado interno consistente, `hermes.configured` reflete realidade.

### 6.3 Endpoints tarefas e execuções
- `POST /api/tarefas`: cria tarefa com `parent_task_id` opcional (hierarquia).
- `GET /api/tarefas/:id`: retorna tarefa com `child_tasks` populados.
- `POST /api/execucoes`: cria execução `QUEUED`; `hermes_execution_id` gerado localmente.
- `POST /api/execucoes/:id/heartbeat`: atualiza `heartbeat_at`.
- `POST /api/execucoes/:id/cancel`: altera status para `CANCELLED` (não é mais no-op).

### 6.4 Endpoints orçamentos, conectores, rotinas
- `GET /api/orcamentos`: lista orçamentos por empresa; `amount_cents - spent_cents = restante`.
- `GET /api/connectores`: lista conectores registrados.
- `GET/POST /api/hermes/routines`: dados reais (não `[]`); `parseCronList` corrigido.

### 6.5 Auditoria
- `appendAuditFn` registra mutações em `audit_log` (não mais unused).
- `old_values`/`new_values` preenchidos; `ip` e `session_token` correlacionam operação.
- Persistência JSON com write atômico (temp-file rename); sem races perdidas.

---

## 7. Testes de contrato de API

Validar request/response contra Zod/OpenAPI para:
- `/api/agents/hire` (contrato `@nettoscorp/agent-hire`: `HireRequest` → `HireResponse`/`AgentConfig`).
- `/api/empresas/*`, `/api/orcamentos`, `/api/connectores`.
- `/api/hermes/agents`, `/api/hermes/tasks`, `/api/hermes/runs`, `/api/hermes/routines`, `/api/hermes/approvals`.

Critério: todo endpoint retorna schema válido; campos ausentes no contrato antigo (`key`, `slug`, `version`, `folderPath`, `source` das skills) são preenchidos ou removidos do frontend.

---

## 8. Testes E2E (Playwright)

### 8.1 Fixtures determinísticas
- `workerStorageState`: autenticação uma vez por worker via API (não via form de login).
- `data-testid` como escape hatch apenas quando semântica não alcança.
- Cada teste cria seus dados via API antes de navegar.

### 8.2 Jornadas críticas (merge-blocking)
1. **Login e dashboard:** usuário autentica, vê dashboard com dados da própria empresa (isolamento).
2. **Criar empresa:** navega `/empresas`, cria empresa, aparece na lista.
3. **Contratar agente:** seleciona slug do corpus Agency, contrata, agente aparece em `agentes_runtime` com `life_cycle_state`.
4. **Criar projeto e tarefa:** cria projeto, cria tarefa hierárquica (com subtarefa), atribui agente.
5. **Executar tarefa:** inicia execução, heartbeat atualiza, execução chega a `COMPLETED` ou `FAILED`.
6. **Aprovar execução:** solicita aprovação, aprovador aprova/rejeita, trilha imutável em `audit_log`.
7. **Orçamento:** visualiza orçamento da empresa, `restante_cents` correto, alerta quando `uso_pct ≥ alert_threshold_pct`.

### 8.3 Caminhos de erro e degradação graciosa
- Sem CLI Hermes: criação de agente persiste em `agentes_runtime` mesmo sem instância Hermes; erro exibido honestamente.
- Sem Supabase: fallback para `enterpriseState` JSON local; erro não mascarado como sucesso.

### 8.4 Acessibilidade (WCAG 2.1 AA)
- `axe` nas páginas críticas (TasksPage, AgentsPage, Dashboard, ApprovalsPage): zero violações críticas.
- Contraste 4.5:1 texto normal, 3:1 texto grande.
- Navegação por teclado completa (Tab/Shift+Tab), focus visível, focus-trap em drawers/modais.
- Ícones interativos com `aria-label` descritivo.
- `prefers-reduced-motion` respeitado.

---

## 9. Execução e homologação

### 9.1 Comandos
```bash
# Unitários (sem Hermes CLI)
npm run test  # vitest run — deve concluir com exit 0

# Lint/typecheck
npm run lint  # tsc --noEmit — 0 erros no código próprio TokenizAi

# Build
npm run build  # vite build — exit 0

# E2E (quando Hermes CLI e Supabase staging disponíveis)
npx playwright test --shard=1/4  # por shard
```

### 9.2 Critérios de conclusão da homologação
| Item | Critério |
|------|----------|
| `npm run lint` | 0 erros no código próprio TokenizAi (4 erros em `Projetos/` são externos, ignorar) |
| `npm run build` | exit 0, `dist/` gerado |
| `npm run test` | conclui com exit 0; testes Hermes skipped quando CLI ausente |
| E2E | jornadas críticas passam; pass rate ≥ 99.5% |
| Acessibilidade | axe zero violações críticas nas páginas críticas |
| RLS | teste de acesso cross-empresa retorna vazio/403 |
| Contratos | todos os endpoints validam contra Zod/OpenAPI |

### 9.3 Flake triage
- Teste que passa local e falha no CI → condição de tempo: substituir waits por condições.
- Teste que falha só em paralelo → estado compartilhado: dados por teste/worker via API.
- Teste flaky → quarentena em 24h, raiz de causa documentada, nunca deletar sem diagnóstico.

---

## 10. Pendências / dependências externas

- `SUPABASE_SERVICE_ROLE_KEY` configurada no ambiente de staging para testes de integração contra Supabase real.
- Hermes CLI (`/home/lg/.local/bin/hermes`) disponível para testes que exigem runtime; quando ausente, suíte não-bloqueadora skipa esses testes.
- Porta 3000 livre para iniciar servidor local durante testes de integração (`ss -tlnp | grep :3000`).

---

## 11. Evidências de referência

- `RELATORIO_ESTADO_ATUAL_E_PLANO_PRODUCAO.md` §3.3 — vitest trava (bloqueador de CI).
- `LIMITACOES-CONHECIDAS.md` — LIM-001 a LIM-007 (endpoints ausentes).
- `16-MAPEAMENTO-ARQUITETURA-PAPERCLIP-TOKENIZAI.md` — gaps de parser e DTO achatado.
- `17-PLANO-BACKEND-PAPERCLIP-TOKENIZAI.md` — contratos de API e DTOs a incorporar.
- `19-PLANO-MIGRACOES-002-011.md` — ordem e verificação das migrations 002-011.
- `25-ROADMAP-INCORPORACAO-MODULOS.md` — fases e critérios de conclusão por módulo.

---

> **Status:** Estratégia definida. Próximo passo: executar testes unitários de parsers e validadores, corrigir o travamento do vitest, depois integrar e E2E conforme as fases do roadmap (documento 25).