# 19 — Plano de Aplicação Segura: Migrations 002-011 (TokenizAi / Supabase)

> **Repositório:** Tokenizaa/TokenizAi (main)  
> **Diretório:** `documentação institucional/`  
> **Versão:** 1.0  
> **Data:** 29 de novembro de 2026  
> **Responsável:** Hermes Agent (especialista Database Reliability Engineer)  
> **Autoridade:** Netto Farias (Founder, NettosCorp)  
> **Classificação:** PLANEJADO — ainda não executado em produção  
> **Status:** PROPOSTA — pendente homologação do fundador antes de execução  

---

## 1. Objetivo e escopo

Definir o procedimento seguro de aplicação das migrations `002` a `011` do TokenizAi V2 no banco Supabase (projeto `udeglcdloehagljrrukj`), cobrindo: ordem de aplicação, estratégia de rollback, compatibilidade com dados existentes, procedimento de verificação pós-aplicação e requisitos de recuperabilidade (RPO/RTO).

Escopo ([EVIDENCIADO] nos arquivos de migration):

| Migration | Tabelas/objetos | Dependência de |
|-----------|-----------------|----------------|
| `002_add_organizational_model.sql` | `empresas`; `empresa_id` em `departamentos` e `perfis_empresariais` | `001` (departamentos, perfis_empresariais) |
| `003_add_agent_lifecycle.sql` | `agentes_runtime`, `agent_lifecycle_events` | `001` (departamentos via `departamento_id` text) |
| `004_add_skills_catalog.sql` | `skills_catalog` | nenhuma |
| `005_add_task_hierarchy.sql` | `task_hierarchy`; `progress`/`deadline` em `tasks` | `003` (agentes_runtime via `assigned_agent`), `001` (tasks) |
| `006_add_executions.sql` | `executions` | `001` (tasks via `task_id` text, sem FK declarada) |
| `007_add_routines.sql` | `routines`; `trigger_type`/`cron`/`execution_limit` em `automacoes` | `001` (automacoes) |
| `008_add_connectors.sql` | `connectores` | `002` (empresas via `empresa_id`) |
| `009_add_budgets.sql` | `budgets`; view `budget_resumo` | `002` (empresas via `empresa_id`) |
| `010_add_audit_log.sql` | `audit_log` | nenhuma |
| `011_add_empresa_usuario.sql` | `empresa_usuario` + RLS + policy | `002` (empresas), `001` (perfis_empresariais) |

Fonte de cada migration: `supabase/migrations/002_add_organizational_model.sql` … `011_add_empresa_usuario.sql` ([EVIDENCIADO]).

**Fora de escopo:** alterações de dados existentes (sem backfill), alteração de tipo de coluna existente, exclusão de objetos da migration `001`, criação de índice `CONCURRENTLY` (não usado nos arquivos), RLS em tabelas `002`-`010` (apenas `011` habilita — ver seção 7).

---

## 2. Requisitos de confiabilidade (RPO / RTO)

Conforme padrão DBRE, todo plano de mudança de banco parte de requisitos de negócio. Como não há decisão formal ainda, os valores abaixo são [PLANEJADO] e devem ser homologados pelo fundador antes da execução.

| Requisito | Valor alvo | Justificativa |
|-----------|------------|---------------|
| RPO (perda de dados aceitável) | ≤ 15 min | WAL contínuo do Supabase; as tabelas novas (`002`-`011`) não possuem dados legados — perda se limita a eventos de ingresso ocorridos entre o último backup e a falha |
| RTO (tempo de recuperação) | ≤ 60 min | Reaplicação das migrations a partir de backup pré-aplicação ou restauração de base + WAL no Supabase |
| Janela de indisponibilidade da aplicação | ≤ 10 min por migration | Cada migration é executada em uma única transação curta; apenas DDL `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` sobre tabelas existentes (`departamentos`, `perfis_empresariais`, `tasks`, `automacoes`) |

**Regra DBRE aplicada:** backup sem teste de restauração não é plano de recuperação. Antes de tocar produção, fazer `pg_dump` (schema + data) do ambiente atual e guardar o arquivo com checksum SHA-256. Após aplicação em produção (ou num ambiente de stage equivalente), executar pelo menos uma restauração de teste e mensurar o RTO real.

---

## 3. Restrições operacionais

1. **DDL remoto bloqueado:** o Supabase não aceita DDL via API remota; todas as migrations devem ser executadas **manualmente no SQL Editor** do painel Supabase ([EVIDENCIADO] no cabeçalho de `MIGRACOES_002_011_CONSOLIDADO.sql`).
2. **Cada migration roda em seu próprio bloco `BEGIN ... COMMIT`:** todos os comandos dos arquivos `002`-`011` são transaction-safe no PostgreSQL (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR REPLACE VIEW`, `DO $$ ... $$`). Não há `CREATE INDEX CONCURRENTLY`, que proibiria transação.
3. **Uma migration por execução no SQL Editor:** não colar todas as 10 migrations num único script. Facilita rollback pontual e atribuição de causa em caso de erro.
4. **Não executar `MIGRACOES_002_011_CONSOLIDADO.sql` como está:** ver divergências na seção 8 (Anexo A). Usar os arquivos individuais `002`…`011`.

---

## 4. Ordem de aplicação

A ordem respeita chaves estrangeiras e é a ordem numérica original, que já está correta:

| # | Migration | Motivo da posição |
|---|-----------|-------------------|
| 1 | `002_add_organizational_model.sql` | Cria `empresas`, base FK de `connectores` (008), `budgets` (009), `empresa_usuario` (011) |
| 2 | `003_add_agent_lifecycle.sql` | Cria `agentes_runtime`, alvo FK de `task_hierarchy.assigned_agent` (005) |
| 3 | `004_add_skills_catalog.sql` | Sem dependências; posição arbitrária |
| 4 | `005_add_task_hierarchy.sql` | Depende de `agentes_runtime` (003); altera `tasks` (001) |
| 5 | `006_add_executions.sql` | Relaciona com `tasks` (001); não tem FK declarada, mas lógica pós-003 |
| 6 | `007_add_routines.sql` | Altera `automacoes` (001) |
| 7 | `008_add_connectors.sql` | Depende de `empresas` (002) |
| 8 | `009_add_budgets.sql` | Depende de `empresas` (002) |
| 9 | `010_add_audit_log.sql` | Sem dependências |
| 10 | `011_add_empresa_usuario.sql` | Depende de `empresas` (002) e `perfis_empresariais` (001); fecha o modelo de RBAC por empresa |

Se qualquer migration falhar: **parar**, não prosseguir para a próxima. Investigar, corrigir e reexecutar apenas a migration falhada (todos os comandos são idempotentes).

---

## 5. Estratégia de rollback

### 5.1 Rollback por migration (erro durante a aplicação)

Cada migration é envolvida em `BEGIN … COMMIT`. Se qualquer instrução falhar dentro do bloco, o PostgreSQL desfaz todo o bloco (`ROLLBACK` implícito ao abortar a transação, ou `ROLLBACK` explícito). Como as migrations são idempotentes (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`), reexecutar uma migration parcialmente aplicada é seguro.

### 5.2 Rollback completo (reversão após aplicação em produção)

Executa-se na **ordem inversa** (011 → 002). Como todas as mudanças são **aditivas** (novas tabelas, novas colunas com `DEFAULT NULL`/default, índices, view, políticas RLS), o rollback é:

```sql
-- 011
drop policy if exists "Isolamento por empresa - empresa_usuario" on empresa_usuario;
drop table if exists empresa_usuario cascade;

-- 10
drop table if exists audit_log cascade;

-- 09
drop view if exists budget_resumo;
drop table if exists budgets cascade;

-- 08
drop table if exists connectores cascade;

-- 07
alter table automacoes drop column if exists trigger_type;
alter table automacoes drop column if exists cron;
alter table automacoes drop column if exists execution_limit;
drop table if exists routines cascade;

-- 06
drop table if exists executions cascade;

-- 05
alter table tasks drop column if exists progress;
alter table tasks drop column if exists deadline;
drop table if exists task_hierarchy cascade;

-- 04
drop table if exists skills_catalog cascade;

-- 03
drop table if exists agent_lifecycle_events cascade;
drop table if exists agentes_runtime cascade;

-- 02
alter table perfis_empresariais drop column if exists empresa_id;
alter table departamentos drop column if exists empresa_id;
drop table if exists empresas cascade;
drop extension if exists "uuid-ossp";  -- apenas se nada mais no banco usar
```

### 5.3 Perda de dados aceita no rollback

Tabelas `002`-`011` são novas e não contêm dados legados da migration `001`. Reverter = **perder dados gravados nessas tabelas após a aplicação**. Isso é aceitável apenas se o rollback ocorrer antes de uso produtivo dessas tabelas; caso contrário, decidir com o fundador se a perda é suportada pelo RPO (≤ 15 min → reingressar eventos). Colunas adicionadas a tabelas da `001` (`tasks.progress`, `tasks.deadline`, `automacoes.trigger_type/cron/execution_limit`, `departamentos.empresa_id`, `perfis_empresariais.empresa_id`) também são perdidas no rollback.

**Não há `git revert` em banco de dados:** todo rollback deve ser aprovado por escrito antes da execução (regra DBRE #7).

---

## 6. Compatibilidade com dados existentes

Todos os comandos são não destrutivos e idempotentes ([EVIDENCIADO] em cada arquivo):

- `CREATE TABLE IF NOT EXISTS` — não recria tabelas existentes.
- `ADD COLUMN IF NOT EXISTS` — não falha se a coluna já existe; colunas novas aceitam `NULL` ou usam `DEFAULT`, então linhas existentes não precisam de backfill.
- Nenhum `ALTER ... DROP COLUMN`, `ALTER ... TYPE`, `RENAME` ou `DROP TABLE` sobre objetos da `001`.
- Nenhum `NOT NULL` adicionado a colunas existentes sem default.
- Constraints `CHECK` novas aplicam-se apenas a novas gravações; linhas existentes de `001` não são afetadas.
- `CREATE OR REPLACE VIEW budget_resumo` — substituível, não destrutivo.
- Políticas RLS criadas com `IF NOT EXISTS` guarda (`do $$ ... if not exists ... end $$`).

**Gaps de segurança a corrigir (separado ou junto):** as tabelas criadas em `002`-`010` são criadas **sem `ENABLE ROW LEVEL SECURITY`** e **sem políticas** ([EVIDENCIADO]: apenas `011` habilita RLS e cria policy em `empresa_usuario`). Em Supabase, tabelas novas sem RLS ficam abertas para `authenticated`/`anon` conforme política padrão do projeto. Recomendado: avaliar habilitar RLS em `empresas`, `agentes_runtime`, `skills_catalog`, `task_hierarchy`, `executions`, `routines`, `connectores`, `budgets`, `audit_log`, `agent_lifecycle_events` antes de liberar a aplicação, ou garantir que o acesso ocorre exclusivamente via `service_role` do backend. Classificação: [PLANEJADO].

---

## 7. Procedimento de execução (passo a passo)

### Pré-aplicação

1. [ ] Fazer login no painel Supabase do projeto `udeglcdloehagljrrukj`.
2. [ ] Fazer backup de segurança: **SQL Editor → `pg_dump` equivalente** (ou via Desktop/CLI com `pg_dump` da string de conexão do projeto) contendo schema + data. Salvar como `backup_pre_002_011_YYYYMMDD.sql` e gerar `SHA256SUMS`.
3. [ ] Agendar janela de baixa atividade; avisar time de produto/backend.
4. [ ] Abrir os arquivos individuais `supabase/migrations/002_add_organizational_model.sql` … `011_add_empresa_usuario.sql` no editor local para copiar o conteúdo.
5. [ ] Preparar o script de rollback (seção 5.2) num arquivo separado, pronto para colar em caso de reversão.

### Aplicação (SQL Editor, uma migration por vez)

Para cada migration `NNN`, na ordem da seção 4:

1. [ ] Abrir SQL Editor → Nova consulta.
2. [ ] Colar:
   ```sql
   -- Migration NNN — início <data-hora> — executado por <responsável>
   BEGIN;
   <conteúdo do arquivo 00N_xxx.sql>
   COMMIT;
   -- Migration NNN — fim <data-hora> — status: SUCESSO/FALHA
   ```
3. [ ] Executar tudo (`Run`). Se sucesso, anotar hora e ir à próxima migration. Se falha:
   - A transação desfaz automaticamente (ROLLBACK).
   - Ler o erro, corrigir o trecho, reexecutar apenas essa migration. Não pular para a próxima.

### Pós-aplicação (verificação)

Executar o checklist da seção 8 antes de liberar a aplicação para usar as novas tabelas.

---

## 8. Verificação pós-aplicação (checklist)

Rodar no SQL Editor e conferir cada item. Tudo que voltar `f`/`0`/`ausente` é falha de aplicação.

### 8.1 Extensões e tabelas

```sql
-- Extensão uuid-ossp carregada
select extname from pg_extension where extname = 'uuid-ossp';

-- Todas as 10 novas tabelas existem
select tablename from pg_tables
where schemaname = 'public'
  and tablename in (
    'empresas','agentes_runtime','agent_lifecycle_events','skills_catalog',
    'task_hierarchy','executions','routines','connectores','budgets',
    'empresa_usuario'
  )
order by tablename;
-- esperado: 10 linhas
```

### 8.2 Colunas críticas (não destrutivo: colunas da 001 intactas)

```sql
-- extensões da 002
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name in ('departamentos','perfis_empresariais')
  and column_name = 'empresa_id';
-- esperado: 2 linhas (uuid)

-- extensões da 005/007 sobre tabelas da 001
select table_name, column_name, data_type, column_default from information_schema.columns
where table_schema='public' and table_name in ('tasks','automacoes')
  and column_name in ('progress','deadline','trigger_type','cron','execution_limit')
order by table_name, column_name;
-- esperado: 5 linhas
```

### 8.3 Chaves estrangeiras

```sql
select conname, conrelid::regclass as tabela, confrelid::regclass as referencia
from pg_constraint
where contype = 'f'
  and conrelid::regclass::text in (
    'public.agentes_runtime','public.agent_lifecycle_events','public.task_hierarchy',
    'public.executions','public.connectores','public.budgets','public.empresa_usuario'
  )
order by 1;
-- validar que nenhuma FK esperada está faltando
```

### 8.4 Índices

```sql
select indexname from pg_indexes where schemaname='public'
  and tablename in ('empresas','agentes_runtime','agent_lifecycle_events','skills_catalog',
                    'task_hierarchy','executions','routines','connectores','budgets','empresa_usuario')
order by tablename, indexname;
-- esperado: todos os índices CREATE INDEX IF NOT EXISTS de cada migration
```

### 8.5 RLS e políticas

```sql
select relname as tabela, relrowsecurity as rls_ativa
from pg_class where relnamespace='public'::regnamespace
  and relname in ('empresa_usuario','empresas','agentes_runtime','skills_catalog','task_hierarchy',
                  'executions','routines','connectores','budgets','audit_log','agent_lifecycle_events')
order by 1;
-- apenas empresa_usuario deve estar true (011); as demais false (gap da seção 6)
```

### 8.6 View e função

```sql
select * from pg_views where schemaname='public' and viewname='budget_resumo';
-- esperado: 1 linha com a definição de amount_cents - spent_cents
```

### 8.7 Smoke de gravação (nova tabela, sem afetar dados antigos)

```sql
insert into empresas (nome, codigo, plano, status)
values ('Smoke Teste', 'SMOKE001', 'basico', 'ativa') returning id;
delete from empresas where codigo = 'SMOKE001';
-- sucesso = escrita/leitura em empresas funcionando
```

### 8.8 Contagem de dados (linha de base)

```sql
select 'empresas' as t, count(*) from empresas
union all select 'agentes_runtime', count(*) from agentes_runtime
-- ... repetir para cada tabela nova
-- esperado: 0 linhas em cada uma (banco limpo) ou valores conhecidos se já houver dados de ingresso
```

Registrar o resultado de cada item num registro de aplicação (data, executor, tempo total, RTO medido).

---

## 9. Riscos e mitigações

| Risco | Impacto | Mitigação |
|-------|---------|-----------|
| Erro de sintaxe/cópia no SQL Editor | Migration falha, transação desfeita | Executar migration por migration; ler erro completo antes de corrigir |
| Rollback após dados gravados nas tabelas novas | Perda de dados irreversível | Não reverter após uso produtivo sem decisão do fundador; reingressar eventos dentro do RPO |
| Tabelas `002`-`010` sem RLS | Exposição de dados a `authenticated` | Habilitar RLS + políticas antes de liberar o app, ou restringir acesso a `service_role` |
| Uso do script consolidado com divergências | Objetos criados com tipos/colunas diferentes dos arquivos individuais | Não usar `MIGRACOES_002_011_CONSOLIDADO.sql`; usar arquivos `002`…`011` (ver Anexo A) |
| Falha no meio de uma migration | Aplicação parcial | Transação `BEGIN/COMMIT` desfaz tudo; idempotência permite reexecução |
| Perda de acesso ao banco durante a janela | Indisponibilidade de leitura/escrita | DDL curto, `lock_timeout` curto recomendado (`SET LOCAL lock_timeout = '5s'`) se houver concorrência de escrita nas tabelas alteradas da `001` |

---

## 10. Critérios de liberação (Definition of Done)

Todas as respostas devem ser positivas:

1. Todas as 10 migrations aplicadas com sucesso no SQL Editor, na ordem da seção 4.
2. Checklist da seção 8 totalmente verificado (10 tabelas, colunas, FKs, índices, view `budget_resumo`).
3. Backup pré-aplicação armazenado com checksum SHA-256 verificado.
4. Resto de dados existentes da `001` intacto (contagens de `perfis_empresariais`, `departamentos`, `tasks`, `automacoes` iguais ao pré-aplicação).
5. Decisão tomada sobre RLS das tabelas `002`-`010` (habilitar ou manter restrito a `service_role`).
6. Registro de aplicação assinado (data, executor, tempo total, RTO medido, decisão de rollback).

---

## Anexo A — Divergências entre arquivos individuais e `MIGRACOES_002_011_CONSOLIDADO.sql`

O arquivo consolidado `supabase/migrations/MIGRACOES_002_011_CONSOLIDADO.sql` é uma conveniência, mas contém divergências relevantes vs. os arquivos individuais `002`-`011` ([EVIDENCIADO] por leitura direta de ambos):

| Item | Arquivo individual (usar) | Consolidado (não usar como está) |
|------|---------------------------|----------------------------------|
| `003` `agentes_runtime.departamento_id` | `text` (bate com `departamentos.id` text) | `uuid references departamentos(id)` (tipo incompatível) |
| `003` `status` check | inclui `'terminado'` | não inclui `'terminado'` |
| `003` `life_cycle_state` | `text not null default 'CREATED' check (...)` | `text` sem check/default |
| `003` `agent_lifecycle_events` | `agent_id uuid ... on delete cascade`, `payload default '{}'`, `hermes_response default '{}'` | `agente_id uuid` (nome diferente), sem defaults, sem `on delete cascade` |
| `005` `task_hierarchy.status` | `'todo','in_progress','review','done','blocked'` + `check no self-loop` | `'todo','in_progress','completed','blocked','failed'`, sem self-loop check |
| `005` `tasks` | adiciona `progress` + `deadline` e índices | omite as alterações de `tasks` |
| `006` `executions` | `task_id text`, `agent_id text` (sem FK), status `'QUEUED','RUNNING','COMPLETED','FAILED','CANCELLED'` | `agente_id uuid references agentes_runtime(id)`, `task_id uuid references tasks(id)`, status sem `'CANCELLED'` |
| `007` `routines` | `execution_limit default 1000`, altera `automacoes` (+`trigger_type`,`cron`,`execution_limit`) | `execution_limit default 0`, coluna `next_run_at`, não altera `automacoes` |
| `008` | tabela `connectores`, `tipo` com check, `credenciais_armazenadas`, `ativo`, `empresa_id` FK + 3 índices | tabela `connectors` (nome inglês), sem check de tipo, sem `empresa_id`, sem índices |
| `009` `budgets` | `period` ('Mensal','Anual'), `dataQuality`, `status`, view `budget_resumo` | `periodo` ('mensal','anual'), sem `dataQuality`/`status`, sem view |
| `010` `audit_log` | `actor_email`, `target_type`, `ip`, `session_token`, `old_values`, `new_values` | versão mínima sem esses campos |

**Decisão:** aplicar exclusivamente os arquivos individuais `002`…`011`. O consolidado serve apenas como referência histórica. Se o time preferir o consolidado, deve revisar e alinhar cada uma das divergências acima antes da execução.

---

## Anexo B — Registro de aplicação (preencher durante a execução)

| Migration | Início | Fim | Status | Erro (se houver) | Responsável |
|-----------|--------|-----|--------|------------------|-------------|
| 002 | | | | | |
| 003 | | | | | |
| 004 | | | | | |
| 005 | | | | | |
| 006 | | | | | |
| 007 | | | | | |
| 008 | | | | | |
| 009 | | | | | |
| 010 | | | | | |
| 011 | | | | | |

Backup pré-aplicação: arquivo ______________  SHA-256: ______________  
RTO medido (teste de restauração): ______________  
Decisão RLS tabelas 002-010: ______________  
Liberação para uso pela aplicação: ☐ SIM ☐ NÃO — motivo: ______________
