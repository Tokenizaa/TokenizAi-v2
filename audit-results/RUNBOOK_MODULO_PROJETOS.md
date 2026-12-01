# RUNBOOK — Módulo Projetos TokenizAi V2

**Objetivo:** Operar e manter o módulo Projetos da TokenizAi V2 em produção.

**Versão:** 1.0  
**Data:** 2026-11-30  
**Responsável:** Chefe de Gabinete Executivo (Hermes)

---

## 1. VISÃO GERAL

O módulo Projetos é a unidade central de inteligência, organização, gestão e execução do portfólio empresarial da TokenizAi. Permite cadastrar projetos, vincular múltiplos repositórios, identificar componentes, bancos de dados, infraestrutura e integrações externas, e executar pré-auditorias multidisciplinares com agentes especializados da Agency.

### Entidades gerenciadas

| Entidade | Tabela | Descrição |
|----------|--------|-----------|
| Projeto | `projetos` | Identidade empresarial e estratégica |
| Fonte de código | `project_sources` | Repositórios vinculados (GitHub, local, manual) |
| Importação | `project_imports` | Histórico de importações e snapshots |
| Auditoria | `project_audits` | Pré-auditorias multidisciplinares |
| Finding | `project_audit_findings` | Descobertas por domínio (13 domínios) |
| Equipe | `project_team_assignments` | Agentes e responsáveis por projeto |
| Plano de execução | `project_execution_plans` | Planos vinculados a auditorias |
| Etapa do plano | `project_execution_plan_steps` | Etapas dos planos de execução |
| Componente | `project_components` | Frontend, backend, API, extensão, worker, etc. |
| Banco de dados | `project_databases` | Bancos próprios do projeto (não o da TokenizAi) |
| Infraestrutura | `project_infrastructure` | Hospedagem e deploy (Vercel, Cloudflare, etc.) |
| Integração | `project_integrations` | APIs, provedores e serviços externos |

---

## 2. ARQUITETURA

### Camadas

```
Frontend (React/Vite)  →  API Express (server.ts)  →  SupabaseRepository  →  Supabase / arquivo
                                                    →  ProjectDomainService  →  Regras de negócio
```

### Endpoints da API

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/enterprise/projects` | Listar projetos |
| POST | `/api/enterprise/projects` | Criar projeto |
| PATCH | `/api/enterprise/projects/:id` | Atualizar projeto |
| DELETE | `/api/enterprise/projects/:id` | Excluir projeto |
| GET | `/api/enterprise/projects/:id/sources` | Listar fontes |
| POST | `/api/enterprise/projects/:id/sources` | Criar fonte |
| PATCH/DELETE | `/api/enterprise/projects/:id/sources/:sourceId` | Atualizar/excluir fonte |
| GET | `/api/enterprise/projects/:id/imports` | Listar importações |
| POST | `/api/enterprise/projects/:id/imports` | Criar importação |
| PATCH/DELETE | `/api/enterprise/projects/:id/imports/:importId` | Atualizar/excluir importação |
| GET | `/api/enterprise/projects/:id/audits` | Listar auditorias |
| POST | `/api/enterprise/projects/:id/audits` | Criar auditoria |
| PATCH/DELETE | `/api/enterprise/projects/:id/audits/:auditId` | Atualizar/excluir auditoria |
| GET | `/api/enterprise/projects/:id/findings` | Listar findings |
| POST | `/api/enterprise/projects/:id/findings` | Criar finding |
| PATCH/DELETE | `/api/enterprise/projects/:id/findings/:findingId` | Atualizar/excluir finding |
| GET | `/api/enterprise/projects/:id/teams` | Listar equipe |
| POST | `/api/enterprise/projects/:id/teams` | Adicionar membro |
| GET | `/api/enterprise/projects/:id/plans` | Listar planos |
| POST | `/api/enterprise/projects/:id/plans` | Criar plano |
| GET | `/api/enterprise/projects/:id/components` | Listar componentes |
| POST | `/api/enterprise/projects/:id/components` | Criar componente |
| PATCH/DELETE | `/api/enterprise/projects/:id/components/:componentId` | Atualizar/excluir componente |
| GET | `/api/enterprise/projects/:id/databases` | Listar bancos |
| POST | `/api/enterprise/projects/:id/databases` | Criar banco |
| PATCH/DELETE | `/api/enterprise/projects/:id/databases/:databaseId` | Atualizar/excluir banco |
| GET | `/api/enterprise/projects/:id/infrastructure` | Listar infraestrutura |
| POST | `/api/enterprise/projects/:id/infrastructure` | Criar infraestrutura |
| PATCH/DELETE | `/api/enterprise/projects/:id/infrastructure/:infrastructureId` | Atualizar/excluir infraestrutura |
| GET | `/api/enterprise/projects/:id/integrations` | Listar integrações |
| POST | `/api/enterprise/projects/:id/integrations` | Criar integração |
| PATCH/DELETE | `/api/enterprise/projects/:id/integrations/:integrationId` | Atualizar/excluir integração |
| GET | `/api/enterprise/projects/:id/full` | Projeto completo com todas as entidades |
| GET | `/api/health/projects` | Health check do módulo |
| GET | `/api/enterprise/projects/github/repos` | Listar repos GitHub |
| GET | `/api/enterprise/projects/github/repos/search` | Buscar repos GitHub |
| POST | `/api/enterprise/projects/:id/github/import` | Importar repo GitHub |

---

## 3. OPERAÇÕES DIÁRIAS

### 3.1 Iniciar o servidor

```bash
cd /home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2
PORT=3000 \
SUPABASE_URL="https://SEU_PROJETO.supabase.co" \
SUPABASE_ANON_KEY="SUA_ANON_KEY" \
SUPABASE_SERVICE_ROLE_KEY="SEU_SERVICE_ROLE_KEY" \
TOKENIZAI_SESSION_SECRET="SEU_SECRETO_32_CHARS" \
TOKENIZAI_ADMIN_PASSCODE="SUA_SENHA_ADMIN" \
FOUNDER_EMAIL="seu@email.com" \
npx tsx server.ts
```

Se Supabase não estiver configurado, o sistema opera em modo degradado com persistência em arquivo (`data/enterprise-state.json`).

### 3.2 Verificar saúde do módulo

```bash
curl http://localhost:3000/api/health/projects
```

Resposta esperada:
```json
{
  "status": "ok",
  "timestamp": "...",
  "module": "projetos",
  "supabase_configured": false,
  "persistence": "arquivo",
  "contagem": {
    "projetos": 2,
    "fontes": 2,
    "importacoes": 2,
    "auditorias": 2,
    "findings": 26,
    "componentes": 0,
    "bancos": 0,
    "infraestrutura": 0,
    "integracaoes": 0
  }
}
```

### 3.3 Cadastrar um novo projeto

Via frontend: navegue para `/projetos` e clique em "Novo projeto".

Via API:
```bash
curl -X POST http://localhost:3000/api/enterprise/projects \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Meu Projeto",
    "clientId": "cli-001",
    "clientName": "Cliente Exemplo",
    "ownerName": "Responsável",
    "strategicObjective": "Descrição do objetivo",
    "problemToSolve": "Problema que resolve",
    "expectedOutcome": "Resultado esperado",
    "priority": "Alta",
    "empresaId": "emp-01",
    "actor": "seu-nome"
  }'
```

### 3.4 Vincular um repositório GitHub

Via API (requer token do GitHub):
```bash
curl -X POST http://localhost:3000/api/enterprise/projects/:id/sources \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "github",
    "sourceType": "repository",
    "repositoryUrl": "https://github.com/org/repo",
    "owner": "org",
    "organization": "org",
    "branch": "main",
    "empresaId": "emp-01",
    "actor": "seu-nome"
  }'
```

### 3.5 Importar um repositório GitHub

```bash
curl -X POST http://localhost:3000/api/enterprise/projects/:id/github/import \
  -H "x-github-token: SEU_TOKEN_GITHUB" \
  -H "Content-Type: application/json" \
  -d '{
    "owner": "org",
    "repo": "repo",
    "branch": "main",
    "empresaId": "emp-01"
  }'
```

### 3.6 Executar pré-auditoria

Após importar um repositório, crie uma auditoria:
```bash
curl -X POST http://localhost:3000/api/enterprise/projects/:id/audits \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectImportId": "ID_DA_IMPORTACAO",
    "empresaId": "emp-01",
    "coordinatorAgentId": null
  }'
```

Em seguida, delegue para os 8 agentes da Agency (via `agency_agents_delegate`) para os domínios:
- software-architect, backend-architect, frontend-developer, database-optimizer,
- devops-automator, security-architect, test-automation-engineer, product-manager

Salve cada resultado via `POST /api/enterprise/projects/:id/findings`.

### 3.7 Criar plano de execução

```bash
curl -X POST http://localhost:3000/api/enterprise/projects/:id/plans \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Plano de Execução Q1-2027",
    "strategicObjective": "Objetivo estratégico",
    "expectedOutcome": "Resultado esperado",
    "priority": "P1",
    "empresaId": "emp-01",
    "projectAuditId": "ID_DA_AUDITORIA",
    "actor": "seu-nome"
  }'
```

---

## 4. PERSISTÊNCIA

### 4.1 Sem Supabase configurado

Os dados são salvos em `data/enterprise-state.json`. Este arquivo é atualizado automaticamente após cada criação, atualização ou exclusão. Sobrevive a reinicialização do servidor.

### 4.2 Com Supabase configurado

Defina as variáveis `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. O sistema usará Supabase como fonte de verdade transacional. As migrations 012, 013 e 014 devem ser aplicadas no Supabase:

```bash
# Aplicar migrations via Supabase CLI ou painel web
supabase db push
# ou aplicar manualmente os arquivos em supabase/migrations/
```

---

## 5. MIGRAÇÕES

| Migration | Descrição | Status |
|-----------|-----------|--------|
| 001 | Schema inicial | Aplicada |
| 002 | Modelo organizacional | Aplicada |
| 003 | Ciclo de vida de agentes | Aplicada |
| 004 | Catálogo de skills | Aplicada |
| 005 | Hierarquia de tarefas | Aplicada |
| 006 | Execuções | Aplicada |
| 007 | Rotinas | Aplicada |
| 008 | Conectores | Aplicada |
| 009 | Orçamentos | Aplicada |
| 010 | Log de auditoria | Aplicada |
| 011 | Empresa e usuário | Aplicada |
| 012 | Domínio de projetos (fontes, imports, audits, findings, teams, plans) | Arquivo pronto |
| 013 | Campos estratégicos em projetos | Arquivo pronto |
| 014 | Modelo de conhecimento (componentes, bancos, infra, integrações) | Arquivo pronto |

Aplicar migrations pendentes no painel do Supabase ou via `supabase db push`.

---

## 6. RESOLUÇÃO DE PROBLEMAS

### 6.1 Servidor não inicia

Verifique se a porta 3000 está livre:
```bash
lsof -i :3000
```

Se houver processo na porta, encerre-o:
```bash
kill -9 <PID>
```

### 6.2 Erro de autenticação (403)

As rotas de escrita requerem autenticação. Faça login primeiro:
```bash
curl -X POST http://localhost:3000/api/auth/login-admin \
  -H "Content-Type: application/json" \
  -d '{"email": "seu@email.com", "password": "SUA_SENHA"}'
```

Use o token retornado no cabeçalho `Authorization: Bearer <token>`.

### 6.3 Dados não persistem após reinicialização

Se Supabase não estiver configurado, verifique se `data/enterprise-state.json` existe e é gravável. O servidor grava automaticamente após cada mutação.

### 6.4 Repositório GitHub não encontrado

Verifique se o token do GitHub tem permissão para acessar a organização. O token é fornecido por requisição via header `x-github-token`.

---

## 7. SEGURANÇA

- Nunca armazene credenciais reais (chaves de API, senhas, tokens) no banco de dados ou no arquivo de persistência.
- O campo `credencialExpostaCliente` deve ser `false` para credenciais que não devem ir ao navegador.
- Use `webhookAssinado: true` apenas quando o webhook valida assinatura HMAC.
- Tabelas de banco de dados devem ter RLS (Row Level Security) habilitada quando contêm dados sensíveis.
- Dados de saúde, pagamento e pessoas nunca devem ser armazenados. Use apenas dados sintéticos para demonstrações.

---

## 8. CONTATO

**Chefe de Gabinete Executivo:** Hermes (agente autônomo)  
**Fundador:** Netto Farias (NettosCorp)  
**Repositório:** https://github.com/Tokenizaa/TokenizAi-v2  
**Documentação:** `ARQUITETURA_FINAL_TOKENIZAI_HERMES.md`, `RUNBOOK_PRE_AUDITORIA_PROJETOS.md`
