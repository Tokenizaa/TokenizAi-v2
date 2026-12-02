# RUNBOOK — Pré-auditoria Multidisciplinar de Projetos

**TokenizAi V2 | Módulo Projetos**

Este runbook define o fluxo que o Hermes deve seguir para executar a pré-auditoria de um projeto importado, delegando para agentes especializados da Agency e consolidando os resultados.

---

## 1. Objetivo

Executar uma pré-auditoria multidisciplinar de um projeto de software importado, produzindo um diagnóstico técnico por domínio com evidências, maturidade (0-5), riscos e recomendações. Nenhuma alteração no código do projeto importado é feita nesta etapa.

---

## 2. Pré-requisitos

- O projeto deve estar importado no Supabase (tabela `projetos` com `audit_state = 'importado'` ou `'aguardando_auditoria'`).
- Pelo menos uma fonte vinculada (`project_sources`) com metadados do repositório.
- Uma importação registrada (`project_imports`) com `status = 'concluido'`.
- O endpoint `POST /api/enterprise/projects/:id/audit/execute` foi chamado, criando o registro em `project_audits`.

---

## 3. Equipe de Diagnóstico e Slugs da Agency

| Competência | Slug da Agency | Divisão | Fonte |
|---|---|---|---|
| Software Architect | `software-architect` | engineering | `engineering/engineering-software-architect.md` |
| Backend Architect | `backend-architect` | engineering | `engineering/engineering-backend-architect.md` |
| Frontend Developer | `frontend-developer` | engineering | `engineering/engineering-frontend-developer.md` |
| Database Optimizer | `database-optimizer` | engineering | `engineering/engineering-database-optimizer.md` |
| DevOps Automator | `devops-automator` | engineering | `engineering/engineering-devops-automator.md` |
| Security Architect | `security-architect` | security | `security/security-architect.md` |
| Test Automation Engineer | `test-automation-engineer` | testing | `testing/testing-test-automation-engineer.md` |
| Product Manager | `product-manager` | product | `product/product-manager.md` |

**Nota:** Não existe agente "Technical Writer" com slug exato no catálogo. Se necessário, usar `developer-advocate` (specialized) para documentação, ou pular e deixar o coordenador preencher.

---

## 4. Fluxo de Execução

### Passo 1: Iniciar auditoria (via API)

```
POST /api/enterprise/projects/{id}/audit/execute
Body: { empresaId, coordinatorAgentId }
```

Resultado: registro em `project_audits` com status `pendente`, dados do projeto, fontes e importações.

### Passo 2: Delegar para cada agente (paralelo, independente)

Para cada agente da tabela acima, chamar:

```
agency_agents_delegate --slug <slug> --task "<missão>"
```

A missão deve incluir:
- ID do projeto e nome
- URL do repositório, branch, commit analisado
- Linguagens e frameworks detectados
- Estrutura de diretórios e arquivos relevantes
- Documentação encontrada
- Domínio específico de responsabilidade
- Instrução para produzir resultado estruturado com: maturidade (0-5), evidências (arquivos/trechos), pontos fortes, problemas, riscos, pendências, recomendações, prioridade (P0-P3), próxima ação, critério de conclusão

### Passo 3: Coletar resultados

Após cada delegação, verificar:
- `delegated: true` com `subagent_id` — acompanhar execução
- `delegated: false` — ler campo `warning` para sucesso parcial
- Verificar artefatos no disco (`find <caminho> -type f`)
- Re-delegar apenas a parte faltante, se necessário

### Passo 4: Consolidar descobertas

Para cada resultado de agente, salvar via:

```
POST /api/enterprise/projects/{id}/findings
Body: {
  projectAuditId: <id-da-auditoria>,
  empresaId: <id-da-empresa>,
  domain: <domínio-dos-13>,
  maturity: <0-5>,
  evidence: [...],
  strengths: [...],
  problems: [...],
  risks: [...],
  pendencies: [...],
  recommendations: [...],
  priority: <P0-P3>,
  responsibleAgentId: <slug-do-agente>,
  nextAction: <string>,
  completionCriteria: <string>
}
```

**Regra:** maturidade 4 ou 5 só com evidência verificável. Sem evidência, no máximo 3.

### Passo 5: Coordenador elimina contradições

O coordenador (Hermes) revisa todas as descobertas, identifica divergências entre agentes, elimina duplicações e aponta informações não verificadas.

### Passo 6: Completar auditoria

```
PATCH /api/enterprise/projects/{id}/audit (via updateProjectAudit)
Body: {
  status: 'concluido',
  overallMaturity: <0-5>,
  executiveReport: <string>,
  findingsSummary: <json>,
  unresolvedQuestions: [...]
}
```

### Passo 7: Atualizar estado do projeto

```
PATCH /api/enterprise/projects/{id}
Body: { auditState: 'consolidando' }
```

---

## 5. 13 Domínios e Escala de Maturidade

| # | Domínio | Valor no campo `domain` |
|---|---|---|
| 1 | Produto & Jornada | `produto_jornada` |
| 2 | Frontend & UX | `frontend_ux` |
| 3 | Backend & Regras | `backend_regras` |
| 4 | Dados & Isolamento | `dados_isolamento` |
| 5 | Segurança & Auth | `seguranca_auth` |
| 6 | Inteligência de Domínio | `inteligencia_dominio` |
| 7 | Pagamentos & Billing | `pagamentos_billing` |
| 8 | Posicionamento & Copy | `posicionamento_copy` |
| 9 | Aquisição & Canais | `aquisicao_canais` |
| 10 | IP & Licenças | `ip_licencas` |
| 11 | Privacidade & Conformidade | `privacidade_conformidade` |
| 12 | Infra & Observabilidade | `infra_observabilidade` |
| 13 | QA & Validação | `qa_validacao` |

**Escala:**
- 0 — Inexistente
- 1 — Inicial
- 2 — Em desenvolvimento
- 3 — Implementado
- 4 — Validado (exige evidência)
- 5 — Maduro (exige evidência)

---

## 6. Estados do Projeto (audit_state)

`nao_iniciado` → `importando` → `importado` → `aguardando_auditoria` → `em_auditoria` → `consolidando` → `aguardando_avaliacao_executiva` → `em_planejamento` → `aprovado_execucao` → `em_execucao` → `concluido` (ou `bloqueado`)

---

## 7. Tratamento de Falhas

- Se um agente retornar `delegated: false` com `warning: INTERRUPTED`: verificar disco primeiro, re-delegar apenas a parte faltante.
- Se um agente não retornar evidências: maturidade no máximo 3, marcar como não verificado.
- Se todos os agentes de um domínio falharem: domínio com maturidade 0, sem evidências.
- A auditoria nunca fica travada: sempre pode ser retomada do ponto onde parou.

---

## 8. Saída Esperada

Ao final da pré-auditoria, o projeto deve ter:
- Registro em `project_audits` com status `concluido`
- Descobertas em `project_audit_findings` para cada domínio aplicável
- `audit_state = 'consolidando'` ou `'aguardando_avaliacao_executiva'`
- Relatório executivo resumido em `executive_report`

---

**Fim do runbook.**
