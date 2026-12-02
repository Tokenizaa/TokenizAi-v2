# Pré-auditoria de Banco de Dados — PRJ-225 «DefesaI Saúde»

**Especialista:** database-optimizer (Hermes Agent, perfil default)
**subagent_id:** hermes-subagent-database-optimizer-prj225
**Repositório:** https://github.com/Tokenizaa/DefesaAi_new
**Branch:** main (confirmado no GitHub)
**Commit:** d1bfd7e1f35141a200f44495e8ec89e5e9526d72 — `feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters...` (18/08/2026)
**Commit pai verificado:** árvore limpa (`git status` vazio), HEAD == d1bfd7e1
**Linguagem/stack:** TypeScript, Cloudflare Workers (nodejs_compat), Express adaptado via `deploy/index.mjs`, Supabase (PostgREST, Postgres 14.5) como camada relacional
**Observação de escopo:** apesar do nome do projeto, o repositório é um **gateway de pagamento (PagBank / GGPIXAPI)** — "DefesAi / Adeus Multa" (defesa de multas de trânsito), NÃO sistema de saúde. O app `https://saude.defesai.com.br/` e repos DefesaI-Saude-app/Defesai-Saude retornam 404. A avaliação abaixo refere-se ao código real de `Tokenizaa/DefesaAi_new@d1bfd7e1`.
**Restrição LGPD observada:** apenas dados sintéticos/demo são referenciados; nenhum dado real de saúde ou pagamento foi acessado ou é reproduzido neste relatório.

---

## 1. Maturidade (0–5)

**Nota: 2 / 5**

Justificativa com base em evidência verificável do commit d1bfd7e1:

- Existe camada de persistência com tipagem forte (`src/types/supabase.ts`, 32 tabelas tipadas), repository layer com write-through best-effort, CanonicalMapper (snake_case ↔ camelCase), idempotência de webhooks e nenhuma secret committada (`.env.example` com placeholders).
- **Não há evidência verificável de:** migrações versionadas/DDL, índice de banco (nenhum `CREATE INDEX` nem DDL no repo), `EXPLAIN ANALYZE` de queries, pool de conexões, RLS efetivamente aplicado (o service role ignoraria RLS), ou tratamento de erros de persistência visível.
- Fonte de leitura síncrona é um `Map` em memória (`src/server/app.ts`: `databaseRows = caseRepository`); o Supabase é um cache assíncrono e silencioso. Em Cloudflare Workers (stateless, cold start), a memória é volátil → dados gravados só na memória podem se perder.

Por regra do especialista, maturidade 4 ou 5 exigiria evidência verificável de arquivos e trechos do commit — não há tal evidência para índices, migrações, planos de query ou pool. A nota 2 reflete estrutura inicial existente, mas produção insegura para carga e LGPD.

---

## 2. Evidências (arquivos + trechos do commit d1bfd7e1)

### 2.1 Nenhum recurso nativo de persistência do Cloudflare Workers
`wrangler.json` e `deploy/wrangler.json`: apenas binding `ASSETS`. **Não há bindings D1, KV nem Durable Objects.** Grep por `durable object`, `D1`, `KV`, `namespace` em `src/`, `wrangler.json`, `deploy/` → nenhum resultado.

```json
{
  "name": "tokenizaa-defesa-f-cil",
  "assets": { "binding": "ASSETS", "directory": "dist" },
  "compatibility_flags": ["nodejs_compat"],
  "no_bundle": true
}
```

### 2.2 Cliente Supabase e dual-engine (memória + Postgres)
`src/server/db/supabase-server.ts` — cliente singleton, prefere `SUPABASE_SERVICE_ROLE_KEY` com fallback para anon; retorna `null` sem quebrar o fluxo:

```ts
const serviceKey =
  configService.get('SUPABASE_SERVICE_ROLE_KEY') ||
  configService.get('VITE_SUPABASE_ANON_KEY');
if (url && serviceKey && url.startsWith('https://')) {
  clientInstance = createClient<Database>(url, serviceKey);
} else {
  clientInstance = null; // "Operando via Store local (memória)"
}
```

### 2.3 Fonte de verdade é a memória (Map), não o banco
`src/server/app.ts`:
```ts
import { caseRepository } from './db/case-repository';
export const databaseRows = caseRepository;
export const auditLogs: AuditLogEntry[] = [];
```

`src/server/db/case-repository.ts` — `set()` grava no `Map` sempre e no Supabase via `upsert` fire-and-forget; `loadAllFromSupabase()` usa `select('*')` sem `limit`/paginação:

```ts
set(id: string, row: CaseRow): void {
  this.rows.set(id, row);
  this.persistAsync(id, this.toPayload(row));
}
private async persistAsync(id: string, payload: ...) {
  if (!this.client) return;
  try {
    const { error } = await this.client.from('cases').upsert(payload);
    if (error) { logger.warn(...); } // engolido
  } catch (err) { logger.warn(...); }
}
```

### 2.4 Repositórios de pagamento e comercial (mesmo padrão)
`src/server/db/payment-repository.ts` — upsert em `payment_orders` por `case_id` (FK `cases.id`) e `payment_webhook_events` com idempotência por `pagbank_event_id` (UNIQUE). `src/server/db/commercial-repository.ts` — upserts por `service_type`, `code`, `promo_code`, `id`; inserts apenas quando userId é UUID válido (FK `auth.users`).

### 2.5 Tipagem do schema (PostgREST 14.5)
`src/types/supabase.ts` — 32 tabelas (`cases`, `audit_logs`, `payment_orders`, `payment_webhook_events`, `coupons`, `promotion_campaigns`, `service_pricings`, `bonus_ledger`, `commission_ledger`, `referral_relations`, `meta_accounts`, `user_profiles`, `knowledge_*`, `marketing_campaigns`, `app_settings`, `platform_events`, etc.). FKs declaradas: `payment_orders_case_id_fkey` (→ `cases.id`, 1:1), `ai_execution_logs_case_id_fkey`, `knowledge_chunks_*_fkey`, `knowledge_embeddings_chunk_id_fkey`, `payment_webhook_events_payment_order_id_fkey`. Funções: `match_knowledge_chunks` (busca vetorial), `current_user_id`, `is_admin`, `emit_event`, `show_limit`, `show_trgm`. **Nenhum índice declarado** (tipo layer não declara índices de banco; não há DDL no repo para confirmar existência).

### 2.6 Mapeador canônico
`src/core/mappers/canonical-mapper.ts` — barreira anticorrupção `CaseRow` (snake_case) ↔ `CaseDomain` (camelCase), com parsing JSONB (`formal_flaws_json`, `analysis_json`, `defense_draft_json`, `timeline_json`).

### 2.7 Documentação de intenção (não código executável)
`DATABASE_AUDIT.md` — declara tabelas mapeadas (`cases`, `audit_logs`, `coupons`, `promotions`, `bonus_ledger`, `affiliates`, `marketing_contents`, `marketing_agents`) e afirma uso de `getSupabaseServerClient()` com `SUPABASE_SERVICE_ROLE_KEY` "de forma restrita" nos repositories `/src/server/db/*`.

### 2.8 Variáveis de ambiente (exemplo, sem segredos reais)
`.env.example`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ACCESS_TOKEN`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, **`VITE_SUPABASE_SERVICE_ROLE_KEY`** (prefixo `VITE_` → exposto ao navegador).

### 2.9 Ausência comprovada
Não existem arquivos `*migrat*`, `*.sql`, pasta `supabase/` nem qualquer `CREATE TABLE`/`CREATE INDEX` no repositório (excluindo `node_modules`, `types/supabase.ts` e `DATABASE_AUDIT.md`).

---

## 3. Pontos fortes

1. **Schema tipado e versionado em TypeScript**: 32 tabelas tipadas com relações FK explícitas (`src/types/supabase.ts`), facilitando a geração de DDL e a detecção de incompatibilidades.
2. **Camada repository resiliente**: write-through best-effort com try/catch silencioso — o HTTP nunca cai por falha do banco (`case-repository.ts`, `payment-repository.ts`, `commercial-repository.ts`, `meta-repository.ts`).
3. **Idempotência de webhooks de pagamento**: `payment_webhook_events` com upsert por `pagbank_event_id` UNIQUE evita duplicação de eventos do PagBank.
4. **Chaves naturais para upsert**: `case_id`, `code`, `promo_code`, `service_type`, `user_id` reduzem conflitos de atualização.
5. **Higiene parcial de dados sensíveis**: `audit_logs.ip_hash` armazena hash do IP, não o IP cru; `meta-repository.ts` sanitiza `access_token` das páginas antes de gravar no JSONB público (`pages` sem tokens; token só na coluna protegida `access_token`).
6. **Nenhum segredo committado**: `.env.example` contém apenas placeholders; segredos configurados via `wrangler secret put`/`CLOUDFLARE.md` (`CLOUDFLARE.md` lista os secrets do worker de produção).

---

## 4. Problemas encontrados

| # | Problema | Evidência (commit d1bfd7e1) |
|---|----------|------------------------------|
| 1 | **Fonte de leitura é memória volátil** | `src/server/app.ts:13` `export const databaseRows = caseRepository;` (`Map` em memória). Workers são stateless: dados gravados apenas na memória se perdem em cold start/redeploy. |
| 2 | **Supabase é cache assíncrono silencioso** | `src/server/db/case-repository.ts:63-66` — `set()` grava no Map e dispara `persistAsync` sem `await`; falha só gera `logger.warn`. |
| 3 | **Zero migrações/DDL versionadas** | Busca por `*migrat*`, `*.sql`, `CREATE TABLE`, `CREATE INDEX` → nenhum resultado no repo. Schema não é reproduzível a partir do código. |
| 4 | **Nenhum índice de banco definido** | Nenhum `CREATE INDEX` em qualquer arquivo; não há como comprovar índice sobre FKs (`payment_orders.case_id`, `meta_accounts.user_id`, `commission_ledger.beneficiary_id`) nem sobre ordenações (`created_at DESC`). |
| 5 | **`SELECT *` sem paginação** | `case-repository.ts:144-147` `.from('cases').select('*').order('created_at')`; `commercial-repository.ts:322-349` três `select('*')` sem `limit`. Risco de varredura sequencial à medida que cresce. |
| 6 | **Erros de persistência invisíveis** | Todos os repositories engolem erros com `logger.warn` (nível warn, sem alerta/métrica). Falha de `upsert` não é sinalizada ao caller. |
| 7 | **Service role exposto ao cliente** | `.env.example:13` `VITE_SUPABASE_SERVICE_ROLE_KEY=...` — prefixo `VITE_` é injetado no bundle do navegador pelo Vite. Service role **ignora RLS**; qualquer usuário do browser tem acesso irrestrito a Postgres (todos os dados: CPF, pagamentos, casos). Contradiz `DATABASE_AUDIT.md` que afirma uso "restrito" do service role. |
| 8 | **Senhas em texto claro no source** | `src/lib/supabase.ts:22-50` `DEMO_USERS` com `passwordHash: '123456'` e `'admin123'` (texto claro, não hash), CPF `123.456.789-00`, CNH `05492817492`. |
| 9 | **Dados pessoais LGPD sem proteção em campo** | `cases` armazena `client_cpf`, `client_name`, `client_email`, `client_phone` em texto claro; `user_profiles` armazena `cpf`, `cnh`; `payment_orders` vincula pagamento ao caso. Sem evidência de criptografia/tokenização, consentimento ou política de retenção. |
| 10 | **Sem pool de conexões configurado/documentado** | `supabase-server.ts` cria um cliente `createClient` por instância (HTTP via PostgREST). Em Workers serverless cada invocação pode abrir nova conexão; não há configuração de pooler (transaction mode, porta 6543) nem menção a pg_stat_statements/EXPLAIN ANALYZE. |
| 11 | **Sem observabilidade de queries lentas** | Nenhuma referência a `EXPLAIN ANALYZE`, `pg_stat_statements` ou slow-query log no repositório. |

---

## 5. Riscos (incluindo LGPD/pagamento)

**P0 — Vazamento do service role no cliente:** `VITE_SUPABASE_SERVICE_ROLE_KEY` no bundle frontend permite que qualquer usuário do navegador bypass de RLS e execute qualquer operação no Postgres (leitura/gravação/exclusão de `cases`, `payment_orders`, `user_profiles`, etc.). Exposição direta de CPF e dados de pagamento.

**P0/P1 — Perda silenciosa de dados:** leitura síncrona do `Map` em memória + write-through assíncrono não aguardado. Se o Supabase estiver indisponível ou a gravação falhar, o dado existe apenas na memória do Worker e se perde no próximo cold start; o erro nunca chega ao cliente HTTP nem gera alerta.

**LGPD — Dados pessoais de saúde-adjacentes e pagamento:** `cases` armazena CPF, nome, e-mail, telefone, placa/RENAVAN/chassi do veículo, dados da infração; `payment_orders` armazena valores, status de pagamento e referência do PagBank vinculados ao caso. Não há evidência de base legal, criptografia em repouso por campo, tokenização de CPF, controle de retenção ou descarte. Uso de apenas dados sintéticos é obrigatório pelo contexto — o repositório traz `DEMO_USERS` com CPF/CNH realistas hardcoded.

**Pagamento — Reconciliação falha silenciosamente:** webhooks do PagBank/GGPIXAPI gravam `payment_webhook_events` fire-and-forget; sem retry visível, sem alerta de `processing_error`, um pedido pode ficar `PENDING` para sempre sem reconciliação.

**Disponibilidade sob carga:** Workers serverless sem pool de conexões Postgres → risco de esgotamento de conexões no Supabase em picos de webhooks/pagamentos.

---

## 6. Pendências

1. Criar migrações versionadas (DDL) para as 32 tabelas do `types/supabase.ts`, com `DOWN` reversível para cada `UP`.
2. Definir e comprovar índices: FKs (`payment_orders.case_id`, `meta_accounts.user_id`, `commission_ledger.{beneficiary_id,buyer_user_id}`, `referral_relations.{referrer_id,referred_id}`), ordenações comuns (`cases.created_at DESC`, `payment_orders.created_at DESC`), e partial index para queries frequentes (ex: `cases` por `status` + `created_at`).
3. Remover `VITE_SUPABASE_SERVICE_ROLE_KEY` do ambiente cliente; manter service role apenas server-side (`src/server/db/supabase-server.ts`) e usar anon key com RLS no cliente.
4. Substituir `DEMO_USERS` hardcoded (senhas em texto claro) por fluxo de auth real (Supabase Auth ou equivalente); não gravar senhas em texto claro nem dados pessoais realistas no source.
5. Mapear campos sujeitos a LGPD (`client_cpf`, `client_name`, `client_email`, `client_phone`, `cpf`, `cnh`, dados de pagamento) e aplicar criptografia/tokenização + política de retenção; usar apenas dados sintéticos em qualquer ambiente não produtivo.
6. Substituir `select('*')` por colunas explícitas + paginação (`limit`/`range`) nas queries de listagem (`cases`, `service_pricings`, `promotion_campaigns`, `coupons`).
7. Não engolir erros de persistência: propagar falhas críticas (ex: pagamento/webhook) com métrica/alerta; manter try/catch apenas para gravações best-effort não críticas.
8. Configurar pooler de conexões (Supabase transaction pooler, porta 6543) para chamadas diretas a Postgres via Workers; documentar que `supabase-js` via HTTP/PostgREST já é intermediado pelo gateway do Supabase.
9. Executar `EXPLAIN ANALYZE` nas queries críticas (listagem de casos, busca de pagamento por case_id, webhooks) e anexar planos ao repositório.
10. Adicionar testes de repository (upsert, idempotência, fallback de memória) e CI que rode contra um Supabase local/test.

---

## 7. Recomendações

- **Imediato (P0):** remover `VITE_SUPABASE_SERVICE_ROLE_KEY` do `.env.example` e de qualquer env cliente; rotacionar a chave se já foi exposta; revisar `DATABASE_AUDIT.md` pois contradiz a realidade (service role ignora RLS).
- **Curto (P1):** adicionar migrações DDL e índices; migrar a fonte de leitura do `Map` para o Supabase (ou tornar o write-through síncrono/awaited para gravações críticas); proteger campos LGPD.
- **Médio (P2):** configurar pool de conexões, métricas de query lenta (`pg_stat_statements`), alerta de falha de persistência e paginação nas listagens.
- **Longo (P3):** testes de persistência em CI, revisão de RLS por tabela (`cases` por `user_id`, `payment_orders` por titular), e documentação de procedimento de backup/restauração do Supabase.

---

## 8. Prioridade

| Item | Prioridade |
|------|-----------|
| Service role exposto ao cliente (bypass de RLS) | **P0** |
| Dados pessoais LGPD sem proteção (CPF, pagamento) | **P0** |
| Perda silenciosa de dados (memória volátil + write-through não aguardado) | **P1** |
| Ausência de migrações e índices | **P1** |
| `SELECT *` sem paginação; erros engolidos | **P2** |
| Pool de conexões e observabilidade de queries | **P2** |
| Testes de repository e CI contra Supabase | **P3** |

---

## 9. Próxima ação

Validar com o time se existem migrações/schema SQL fora da branch `main` (ou em outro fork/branch do GitHub) e solicitar o DDL real do projeto Supabase vinculado ao worker `tokenizaa-defesa-f-cil`. Em paralelo, remover `VITE_SUPABASE_SERVICE_ROLE_KEY` do ambiente cliente e rotacionar a chave. Após disponibilizar o DDL, executar `EXPLAIN ANALYZE` nas queries críticas de `cases` e `payment_orders` e complementar este relatório com os planos e métricas reais.

---

## 10. Critério de conclusão

A pré-auditoria de banco de dados será considerada concluída quando:

1. Existir DDL versionado (UP/DOWN) para todas as tabelas do schema, armazenado no repositório.
2. Índices definidos para todas as FKs e ordenações frequentes, comprovados no DDL.
3. `VITE_SUPABASE_SERVICE_ROLE_KEY` removido de qualquer contexto cliente; service role usado apenas server-side.
4. Nenhum dado pessoal real (CPF, pagamento, saúde) no source; apenas dados sintéticos.
5. Queries de leitura com colunas explícitas, paginação e `EXPLAIN ANALYZE` documentado para as críticas.
6. Pool de conexões configurado e erros de persistência críticos com métrica/alerta.

---

**Arquivo salvo:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/database-optimizer-prj225-defesai-saude.md`

**Fontes:** `Tokenizaa/DefesaAi_new@d1bfd7e1` (branch main, GitHub), clone local verificado em `/home/lg/.hermes/cache/scratch/defesai-repo` (HEAD == d1bfd7e1, árvore limpa).