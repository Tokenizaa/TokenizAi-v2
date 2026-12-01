# PLANO DE CORREÇÕES — MÓDULO PROJETOS TOKENIZAI V2 → 100% PRODUÇÃO

**Objetivo:** Levar o módulo Projetos a maturidade 5/5 em todos os 13 domínios de governança, com todas as correções P0 aplicadas e validadas.

**Status atual:** Maturidade geral 1.2/5 (findings dos agentes Agency). Supabase não configurado (chaves placeholders).

---

## FASE 1 — CORREÇÕES P0 (Bloqueantes para produção)

| # | Problema | Arquivo | Ação | Status |
|---|----------|---------|------|--------|
| P0-1 | Supabase não configurado — chaves são placeholders | `.env`, `start-server.sh` | Configurar SUPABASE_URL/ANON/SERVICE_ROLE reais ou documentar procedimento de configuração | Aplicar |
| P0-2 | Migrações 012, 013, 014 não aplicadas a Supabase real | `supabase/migrations/` | Script de aplicação + verificação de tabelas criadas | Aplicar |
| P0-3 | Dados só em memória — perdidos após reinicialização | `server/supabase/repository.ts` | Habilitar `useSupabase` quando chaves estiverem configuradas | Aplicar |
| P0-4 | `project_domain_service` instanciado com estado vazio `{}` | `server/services/project-domain.ts:125` | Inicializar com `INITIAL_ENTERPRISE_DATA` | Aplicar |
| P0-5 | Nenhuma rota de listagem/atualização para componentes/bancos/infra/integrações (só GET/POST create) | `server.ts` | Adicionar PATCH/DELETE para as 4 novas entidades | Planejar |

---

## FASE 2 — CORREÇÕES P1 (Altas)

| # | Problema | Arquivo | Ação | Status |
|---|----------|---------|------|--------|
| P1-1 | `getProject()` carrega componentes/bancos/infra/integrações mas `project-domain.ts` construtor não injeta repo com dados | `project-domain.ts` | Verificar consistência | Aplicar |
| P1-2 | Não há endpoint de "projeto completo" que inclua as 4 novas entidades | `server.ts:1091` | `getProjectFull` já inclui — verificar se rotas expõem | Verificar |
| P1-3 | Não há mecanismo de histórico de decisão estruturado | `platform.ts` `decisionHistory` | Implementar endpoint de registro de decisão | Planejar |
| P1-4 | Não há validação de que maturidade 4/5 tem evidência verificável | Regras de negócio | Implementar middleware de validação | Planejar |

---

## FASE 3 — CORREÇÕES P2 (Médias)

| # | Problema | Ação | Status |
|---|----------|------|--------|
| P2-1 | Testes automatizados para o módulo Projetos | Criar `test-project-domain.ts` | Planejar |
| P2-2 | Interface frontend para módulo Projetos | Criar rotas/pages no frontend | Planejar |
| P2-3 | Integração GitHub real (não apenas cadastro manual de fontes) | Conectar `github-import.ts` às rotas | Planejar |

---

## FASE 4 — CORREÇÕES P3 (Baixas)

| # | Problema | Ação | Status |
|---|----------|------|--------|
| P3-1 | Documentação de operacionalidade | Atualizar RUNBOOK | Planejar |
| P3-2 | Monitoramento e health check do módulo | Adicionar endpoint /health | Planejar |

---

**Próxima ação imediata:** Executar P0-1 a P0-4 (configuração e inicialização corretas do serviço de domínio).
