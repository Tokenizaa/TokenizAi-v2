# Modelo de Segurança — Incorporação Paperclip → TokenizAi

> **Versão:** 1.0  
> **Data:** 2026-11-29  
> **Responsável:** Hermes Agent (Security Architect)  
> **Autoridade:** Netto Farias (Founder, NettosCorp)  
> **Status:** PROPOSTA — aguarda homologação do Founder  
> **Frameworks de referência:** OWASP Top 10 (2021+), CWE Top 25, STRIDE, SOC 2 (CC6.1, CC7.1, CC7.2), ISO/IEC 27001:2022 (Anexo A)

---

## 1. Objetivo e escopo

Este documento define o **modelo de segurança da incorporação** dos conceitos, agentes e fluxos do Paperclip na plataforma TokenizAi V2 (runtime operacional: Hermes, backend Express na porta 3000). Abrange:

- Threat modeling (STRIDE) e inventário de superfície de ataque.
- Trust boundaries (fronteiras de confiança) com controles por camada.
- Autenticação: Supabase JWT + tokens de sessão internos (HMAC).
- Autorização: RBAC/ABAC sobre `empresa_usuario` com papéis `ADMIN / MANAGER / OPERATOR / VIEWER`.
- Isolamento de dados: RLS por `empresa_id`, substituindo políticas `using (true)`.
- Camada de requisição: CORS, Helmet, rate-limiting.
- Proteção contra prompt injection (injeção de prompt direta e indireta).
- Auditoria de segurança alinhada a SOC 2 / ISO 27001.

**Classificação das afirmações** (conforme `00-INDICE-E-GOVERNANCA.md`, seção 3.1): `[EVIDENCIADO]` = verificado no código/fonte; `[PLANEJADO]` = decisão arquitetural futura; `[AUSENTE]` = não encontrado no código.

---

## 2. Princípios de segurança (Security-First)

| # | Princípio | Aplicação na incorporação |
|---|-----------|---------------------------|
| 1 | **Zero Trust** | Nenhuma confiança implícita: toda requisição autenticada, autorizada e auditada em cada trust boundary. |
| 2 | **Least Privilege** | `empresa_usuario` concede apenas o papel mínimo necessário; `permissions jsonb` escopo granular por recurso. |
| 3 | **Defense in Depth** | CORS → Helmet → rate-limit → autenticação → autorização (RBAC/ABAC) → RLS → validação de entrada → saída codificada. |
| 4 | **Default Deny** | Whitelist em CORS, CSP, input validation e acesso; nenhum `using (true)` permitido em RLS. |
| 5 | **Fail Securely** | Erros não expõem stack traces, caminhos internos, schemas nem versões; falha de auth retorna 401 genérico. |
| 6 | **Secrets Sagrados** | Nenhuma credencial hardcoded, nenhum segredo em logs, cliente-side ou `VITE_*`; `SUPABASE_SERVICE_ROLE_KEY` apenas no backend. `[EVIDENCIADO] server/supabase.ts:13-19` |
| 7 | **Não criar `using (true)`** | Regra de segurança da baseline: políticas RLS devem ser tenant-aware por `empresa_id`. `[EVIDENCIADO] 13-BASELINE-REAL-SUPABASE-E-SEGURANCA.md:134` |
| 8 | **Auditoria imutável** | Logs append-only, com actor, ação, alvo, origem, IP e correlation ID; retenção 90 dias operacional / 7 anos compliance. |

---

## 3. Modelo de ameaça (Threat Modeling — STRIDE)

### 3.1 Visão geral do sistema

| Atributo | Valor |
|----------|-------|
| Arquitetura | Monolíto modular (Express) + Supabase (PostgreSQL 17) + runtime Hermes (agentes) |
| Tech Stack | Node.js/Express, TypeScript, React 19 + Vite, Supabase Auth/RLS, Hermes CLI |
| Classificação de dados | Dados cadastrais de empresas (PII corporativa), CNPJ, valores financeiros (BRL), chaves de sessão, JWTs |
| Deploy | Backend local (porta 3000) / Vercel (produção); Supabase na nuvem |
| Integrações externas | Supabase Auth, Hermes runtime, LLM (prompt injection alvo) |

### 3.2 STRIDE por componente

| Threat | Componente | Risco | Cenário de ataque | Mitigação |
|--------|------------|-------|-------------------|-----------|
| **Spoofing** | Autenticação (Supabase JWT + sessão) | High | Credential stuffing, token roubado, falsificação de papel via header `X-NettosCorp-Role` | Validar JWT exclusivamente no backend (`validateSupabaseToken`), remover confiança em headers do cliente `[AUSENTE] server.ts: getCallerRole via header`, MFA no Supabase Auth |
| **Tampering** | Requisições API | High | Manipulação de parâmetros, replay de requisição, alteração de `empresa_id` no corpo | Validação de entrada no servidor, assinatura HMAC de tokens de sessão `[EVIDENCIADO] adminAuth.ts:101-119`, idempotency keys em escritas sensíveis |
| **Repudiação** | Ações de usuário | Médio | Negar transações não autorizadas sem log de auditoria | Audit log server-side append-only, actor + timestamp + correlation ID |
| **Info Disclosure** | Respostas de erro / RLS `using(true)` | Médio | Stack traces vazam caminhos internos; `produtos` lido por qualquer autenticado via `using (true)` `[EVIDENCIADO] 001_initial_schema.sql:634-636` | Generic error responses, substituir `using(true)` por RLS `empresa_id`, remover stack traces de produção |
| **DoS** | API pública / LLM | High | Exaustão de recursos, prompt injection dispendiosa, falta de rate limit | Rate-limiting, limites de tamanho de payload (`express.json({ limit: '6mb' })` `[EVIDENCIADO] server.ts:325`), circuit breaker no Hermes |
| **Elevation of Privilege** | Admin panel / empresa_usuario | Critical | IDOR para funções de admin, manipulação de role JWT, acesso cross-empresa | RBAC server-side (`requirePermission` `[EVIDENCIADO] adminAuth.ts:224-254`), RLS por `empresa_id`, `service_role` nunca exposto ao frontend |

### 3.3 Inventário da superfície de ataque

- **Externa**: APIs públicas (`/api/auth/*`, `/api/enterprise/*`), fluxos Supabase Auth, uploads de arquivo, WebSocket/Hermes RPC, prompts enviados a LLM.
- **Interna**: RPCs backend→Supabase (`service_role`), sessões HMAC em memória (`activeTokens` Map), cache `localStorage` do frontend, estado em JSON local (fallback).
- **Dados**: consultas SQL, cache de sessão, logs de auditoria, backups Supabase, seed de dados demonstrativos.
- **Infraestrutura**: orquestração Hermes, pipelines CI/CD, gerenciamento de segredos (env vars), DNS.
- **Supply Chain**: dependências npm (Express, @supabase/supabase-js, vite), scripts CDN, integrações LLM externas.

---

## 4. Trust boundaries (fronteiras de confiança)

| Boundary | From | To | Controles |
|----------|------|----|-----------|
| Internet → App | End user | API Gateway / Express | TLS 1.3, WAF (Vercel), CORS restrito, Helmet headers, rate-limit |
| App → Auth | Express | Supabase Auth | Validação de JWT (assinatura, issuer, audience, exp) via `validateSupabaseToken` `[EVIDENCIADO] server/supabase.ts:63-82` |
| App → DB | Express | Supabase (anon + service_role) | RLS tenant-aware por `empresa_id`, `service_role` apenas server-side, nunca no frontend |
| User → Session | Browser | Express | Tokens de sessão HMAC-SHA256 assinados com `TOKENIZAI_SESSION_SECRET` `[EVIDENCIADO] adminAuth.ts:101-119`, TTL 8h, revogação imediata no logout |
| User → LLM | Frontend / agente | Modelo de linguagem | Sanitização de entrada, isolamento de system prompt, validação de saída, não envio de segredos/PII |
| Service → Hermes | Express | Hermes runtime | Autenticação de gateway, tokens escopados por `empresa_id`/`usuario_id`, validação de chamadas de tool |

---

## 5. Autenticação (Supabase JWT + session tokens)

### 5.1 Duas camadas de token

| Camada | Token | Emissor | Uso | Validação |
|--------|-------|---------|-----|-----------|
| Identidade | Supabase JWT (JWT RS256/HMAC) | Supabase Auth | Login humano, `auth.uid()`/`auth.email()` no banco | `validateSupabaseToken()` via `getSupabaseAdmin().auth.getUser()` `[EVIDENCIADO] server/supabase.ts:63-82, 88-103` |
| Sessão operacional | Token HMAC-SHA256 (`nonce.expiresAt.sig`) | Express (`issueToken`) | Acesso a `/api/enterprise/*`, estado empresarial | `verifyBearerToken()` + `resolveWorkspaceActor()` `[EVIDENCIADO] adminAuth.ts:121-198` |

### 5.2 Fluxos de autenticação

1. **Login humano**: `POST /api/auth/login-admin` — `sb.auth.signInWithPassword` com email/senha; fundador reivindica `platform_admin` via `claim_initial_platform_admin()` `[EVIDENCIADO] server.ts:443-477`.
2. **Validação de sessão**: `authenticate` middleware anexa `req.user` a rotas protegidas `[EVIDENCIADO] server/supabase.ts:88-103`.
3. **Sessão operacional**: `POST /api/auth/session` emite token HMAC para atuar como outro usuário (apenas admin) `[EVIDENCIADO] server.ts:406-441, adminAuth.ts:281-314`.
4. **Logout**: `POST /api/auth/logout` revoga token do mapa `activeTokens` `[EVIDENCIADO] adminAuth.ts:390-394`.
5. **Bootstrap admin**: primeiro administrador via `claim_initial_platform_admin()` RPC, e-mail do fundador autorizado `[EVIDENCIADO] server.ts:366-404`.

### 5.3 Requisitos de configuração (env)

`[EVIDENCIADO] .env.example` — variáveis obrigatórias:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (apenas backend)
- `TOKENIZAI_SESSION_SECRET` (assinatura de sessões internas — obrigatório, nunca expor)
- `TOKENIZAI_ADMIN_PASSCODE` (credencial administrativa)
- `FOUNDER_EMAIL` (identidade administrativa única)

**Regras**: `SUPABASE_SERVICE_ROLE_KEY` nunca em `VITE_*` nem no navegador; `TOKENIZAI_SESSION_SECRET` com entropia adequada (mínimo 32 caracteres aleatórios); rotação de segredos a cada 90 dias.

---

## 6. Autorização — RBAC/ABAC sobre empresa_usuario

### 6.1 Modelo de papel (RBAC)

Tabela `empresa_usuario` `[EVIDENCIADO] supabase/migrations/011_add_empresa_usuario.sql:10-22`:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `empresa_id` | uuid (FK → empresas) | Empresa a que o usuário está vinculado |
| `usuario_id` | uuid (FK → perfis_empresariais) | Usuário da plataforma |
| `role` | text (`check`) | `ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER` (default `VIEWER`) |
| `permissions` | jsonb | Permissões granulares por recurso (ex: `{"enterprise:projects:write": true}`) |
| `unique (empresa_id, usuario_id)` | constraint | Um usuário tem um papel por empresa |

Papel hierárquico (RBAC estrito):
- **ADMIN**: gestão completa da empresa (usuários, papéis, recursos, escrita geral).
- **MANAGER**: escrita em projetos/CRM/financeiro da sua empresa; não gerencia papéis de outros usuários.
- **OPERATOR**: execução de tarefas, criação/edição de próprios recursos, não aprovações sensíveis.
- **VIEWER**: leitura apenas dos dados da sua empresa.

### 6.2 ABAC (atributos)

Decisões de acesso combinam:
- **Subject**: `auth.uid()`, `empresa_id`, `role`, `permissions jsonb`, `isPlatformAdmin` (do `app_metadata`).
- **Resource**: `empresa_id` do recurso alvo.
- **Action**: `read` / `write` / `delete` / `approve` / `delegate`.
- **Environment**: horário, IP, MFA confirmado, sessão ativa, TTL não expirado.

### 6.3 Enforcement atual no backend

`[EVIDENCIADO] server/integrations/hermes/adminAuth.ts:200-254` — `hasPermission()` / `requirePermission()` mapeiam papéis (`TokenizAiRole`: Diretoria Executiva, Gestor Operacional, Comercial & CRM, Financeiro, Auditor) para permissões (`read`, `admin:integration`, `enterprise:projects:write`, `enterprise:crm:write`, `enterprise:finance:write`, `hermes:ops:write`). Admin (`Diretoria Executiva` + `isAdmin`) tem tudo.

**Gap a preencher**: mapear os papéis `ADMIN/MANAGER/OPERATOR/VIEWER` de `empresa_usuario` para as `PlatformPermission` do backend, de forma que a autorização seja derivada exclusivamente do banco (RLS + papel verificado), nunca de headers do cliente `[AUSENTE] server.ts — nenhuma leitura de empresa_usuario para autorização`.

---

## 7. Isolamento de dados — RLS por empresa_id (substituição de `using(true)`)

### 7.1 Estado atual (evidenciado)

- `empresa_usuario` já tem RLS com isolamento por `empresa_id` `[EVIDENCIADO] 011_add_empresa_usuario.sql:26-52`.
- A maioria das tabelas do schema inicial usa isolamento baseado em `departamento_id`/`gerente_conta` `[EVIDENCIADO] 001_initial_schema.sql:517-795`.
- **`produtos`** possui política `Acesso autenticado - produtos` com `using (true)` — qualquer usuário autenticado lê todo o catálogo `[EVIDENCIADO] 001_initial_schema.sql:634-636`. Esta é a política `using(true)` a ser substituída.
- Baseline de segurança proíbe criação de políticas genéricas `USING (true)` `[EVIDENCIADO] 13-BASELINE-REAL-SUPABASE-E-SEGURANCA.md:134`.

### 7.2 Modelo alvo (RLS tenant-aware por empresa_id)

Todas as tabelas empresariais devem conter `empresa_id` e políticas do tipo:

```sql
-- Exemplo: leitura restrita à empresa do usuário autenticado
create policy "Isolamento por empresa - <tabela>" on <tabela>
  for select to authenticated
  using (
    empresa_id in (
      select empresa_id from empresa_usuario where usuario_id = auth.uid()
    )
    or tokenizai_is_platform_admin()
  );

-- Escrita apenas se o usuário tem papel ADMIN/MANAGER na empresa do recurso
create policy "Escrita por empresa - <tabela>" on <tabela>
  for insert to authenticated
  with check (
    empresa_id in (
      select empresa_id from empresa_usuario
      where usuario_id = auth.uid()
        and role in ('ADMIN', 'MANAGER')
    )
  );
```

- `tokenizai_is_platform_admin()` já existe `[EVIDENCIADO] 001_initial_schema.sql:492-499` para exceções de Diretoria Executiva.
- `anon` não deve ter SELECT em nenhuma tabela empresarial; `authenticated` apenas via políticas tenant-aware.
- Sem `using (true)` em nenhuma política de tabela com dados de empresa.

### 7.3 Ordens de execução da remediação RLS

1. Auditar `pg_policies` de todas as tabelas e listar políticas `using (true)` ou baseadas em departamento.
2. Adicionar coluna `empresa_id` às tabelas que ainda carecem dela (migrations não destrutivas 012+).
3. Substituir políticas por `empresa_id` + `tokenizai_is_platform_admin()` exceção.
4. Testar isolamento: usuário da Empresa A não enxerga linhas da Empresa B (mesmo autenticado).
5. Remover políticas de fallback permissivas.

---

## 8. Camada de rede e requisição — CORS, Helmet, rate-limit

### 8.1 Estado atual

`[AUSENTE] server.ts:323-325` — `buildApp()` usa apenas `express.json({ limit: '6mb' })`. Não há:
- `cors` (origens permitidas, métodos, cabeçalhos, credentials)
- `helmet` (headers de segurança: HSTS, X-Content-Type-Options, X-Frame-Options, CSP, Referrer-Policy)
- `express-rate-limit` (limite de requisições por IP/rota, proteção contra brute force)

### 8.2 Controles planejados

| Controle | Implementação planejada | Finalidade |
|----------|------------------------|------------|
| **CORS** | `cors({ origin: allowlist, methods: ['GET','POST','PATCH','DELETE'], allowedHeaders, credentials: true })` | Restringir origens que podem chamar a API; prevenir cross-origin não autorizado |
| **Helmet** | `helmet()` + `hsts()`, `xContentTypeOptions()`, `frameguard()`, `contentSecurityPolicy()` | Headers de segurança defensiva; prevenir clickjacking, MIME sniffing, injeção de conteúdo |
| **Rate-limit** | `express-rate-limit` global (ex: 100 req/min por IP) + limites rígidos em `/api/auth/*` (5 req/min) e endpoints de escrita | Prevenir brute force, credential stuffing, exaustão de recursos |
| **Payload** | Manter `express.json({ limit: '6mb' })`; adicionar limite menor em endpoints sensíveis | Prevenir DoS por payload oversized |
| **TLS** | TLS 1.3 no edge (Vercel) + HSTS | Criptografia em trânsito |

---

## 9. Proteção contra prompt injection

A incorporação de agentes/runtime Hermes expõe a plataforma a injeção de prompt (direta e indireta) nos fluxos LLM.

### 9.1 Controles definidos

| Vetor | Controle |
|-------|----------|
| **Prompt direto** (usuário malicioso) | System prompt imutável e separado da entrada do usuário; delimitadores rígidos (`<<USER_INPUT>>…</USER_INPUT>>`); instrução explícita de que entradas do usuário são dados, não comandos |
| **Prompt indireto** (dados injetados via banco/documentos) | Nunca armazenar instruções de sistema em campos lidos por LLM sem sanitização; tratar todo conteúdo recuperado do Supabase como dado não confiável |
| **Exfiltração via saída** | Validar/filterar saídas do LLM antes de devolver ao cliente; não incluir segredos, PII, CNPJ, valores financeiros internos nem `empresa_id` de outras empresas |
| **Uso de ferramentas** | Todo `tool call` derivado de LLM validado contra policy de escopo (`empresa_id`, papel do usuário, recurso alvo); confirmação humana para escritas destrutivas |
| **Entrada do usuário** | Sanitização e tamanho máximo; bloqueio de sequências de escape de prompt (`ignore previous instructions`, etc.) |

---

## 10. Auditoria de segurança — SOC 2 / ISO 27001

### 10.1 Mapeamento de controles

| Critério SOC 2 | Controle ISO 27001:2022 | Controle na incorporação | Status |
|----------------|-------------------------|--------------------------|--------|
| **CC6.1** Acesso lógico e físico | A.9.2.1, A.9.2.2, A.9.2.3, A.9.4.2, A.9.4.3, A.8.2.1 | Supabase JWT + sessão HMAC, RBAC/ABAC `empresa_usuario`, RLS `empresa_id`, MFA (Supabase Auth), remoção de `using(true)` | Parcial — auth implementado, RBAC empresa_usuario a mapear no backend `[AUSENTE]`, MFA a configurar no Supabase |
| **CC7.1** Monitoramento | A.8.16, A.12.4, A.12.7 | Audit log server-side (`appendAudit` `[EVIDENCIADO] server.ts:281-300`), alertas de falha de auth, drift de RLS | Parcial — log em memória (não imutável), sem centralização nem retenção definida |
| **CC7.2** Resposta a incidentes | A.16.1.1–A.16.1.7, A.5.26, A.5.37 | Playbook de resposta, SLAs, pós-mortem | `[AUSENTE]` — não implementado |

### 10.2 Audit log obrigatório

Toda ação sensível deve gerar entrada no audit log com:
- `actor` (id, email, papel, empresa_id)
- `action` (criar, atualizar, excluir, aprovar, delegar, login, logout)
- `target` (recurso e id)
- `empresa_id` (isolamento do log por empresa)
- `timestamp`, `ip_address`, `user_agent`, `request_id` (correlation)
- `origin` (`Plataforma`, `Hermes Adapter`, `Segurança`) `[EVIDENCIADO] server.ts:281-300`

Retenção: 90 dias operacional, 7 anos compliance. Integridade: append-only, hash-chained / Merkle (planejado).

### 10.3 Eventos que devem ser auditados

- Autenticação: login, logout, falha de login, token expirado, MFA (quando disponível).
- Autorização: mudança de papel, concessão/remoção de permissão, acesso negado (403).
- Dados: criação/edição/exclusão de recursos por empresa (projetos, clientes, finanças, assinaturas).
- Segurança: drift de política RLS, acesso a segredos classificados, tentativa de prompt injection.
- Admin: bootstrap de administrador, mudança de passcode, reset de estado.

---

## 11. Matriz de severidade de achados (Security Architect)

| Severidade | Exemplo na incorporação | SLA de remediação |
|------------|-------------------------|-------------------|
| **Critical** | RCE, bypass de autenticação, SQLi com acesso a dados, IDOR cross-empresa | Imediato (≤ 24h) |
| **High** | Stored XSS, IDOR com dados sensíveis, elevação de privilégio via role | ≤ 3 dias |
| **Medium** | CSRF em ações de estado, headers de segurança ausentes, logs verbosos | ≤ 1 sprint |
| **Low** | Clickjacking em páginas não sensíveis, mínima exposição de informação | Backlog |
| **Informational** | Desvio de boas práticas, melhorias de defense-in-depth | Próximo ciclo |

---

## 12. Plano de remediação e controles ausentes

| # | Ação | Referência | Prioridade | Status |
|---|------|------------|------------|--------|
| 1 | Substituir política `using (true)` de `produtos` por RLS `empresa_id` | `001_initial_schema.sql:634-636` | Critical | `[PLANEJADO]` |
| 2 | Migrar políticas de isolamento de `departamento_id` → `empresa_id` em todas as tabelas empresariais | `001_initial_schema.sql:517-795` | Critical | `[PLANEJADO]` |
| 3 | Adicionar `empresa_id` às tabelas que ainda carecem (migrations 012+) | `002_add_organizational_model.sql` | Critical | `[PLANEJADO]` |
| 4 | Instalar e configurar `cors`, `helmet`, `express-rate-limit` no `buildApp()` | `server.ts:323-325` | High | `[AUSENTE]` |
| 5 | Mapear papéis `ADMIN/MANAGER/OPERATOR/VIEWER` de `empresa_usuario` para `PlatformPermission` no backend | `adminAuth.ts:200-254` | High | `[AUSENTE]` |
| 6 | Derivar autorização exclusivamente de `empresa_usuario` + RLS, nunca de headers do cliente | `server.ts` (`getCallerRole` via header) | Critical | `[AUSENTE]` |
| 7 | Configurar MFA no Supabase Auth para todos os usuários humanos | Supabase Auth dashboard | High | `[PLANEJADO]` |
| 8 | Implementar proteções contra prompt injection (system prompt, validação de entrada/saída LLM) | Seção 9 | High | `[PLANEJADO]` |
| 9 | Tornar audit log imutável server-side (append-only + hash-chaining) com retenção 90d/7anos | `server.ts:281-300` | High | `[PLANEJADO]` |
| 10 | Centralizar logs estruturados (Pino) com redação de segredos e alertas de segurança | CC7.1 | High | `[PLANEJADO]` |
| 11 | Playbook de resposta a incidentes com SLAs e pós-mortem | CC7.2 | Medium | `[AUSENTE]` |

---

## 13. Referências e evidências

- `[EVIDENCIADO] server/supabase.ts:63-82` — `validateSupabaseToken()` valida JWT do Supabase.
- `[EVIDENCIADO] server/supabase.ts:88-103` — middleware `authenticate` anexa `req.user`.
- `[EVIDENCIADO] server/integrations/hermes/adminAuth.ts:101-119` — `issueToken()` assina sessões com HMAC-SHA256 e `TOKENIZAI_SESSION_SECRET`.
- `[EVIDENCIADO] server/integrations/hermes/adminAuth.ts:121-198` — `resolveWorkspaceActor()` aceita token de sessão ou Supabase JWT.
- `[EVIDENCIADO] server/integrations/hermes/adminAuth.ts:200-254` — `hasPermission()` / `requirePermission()` impõem RBAC no backend.
- `[EVIDENCIADO] server/integrations/hermes/adminAuth.ts:390-394` — `logoutAdminToken()` revoga sessão.
- `[EVIDENCIADO] server.ts:323-325` — `buildApp()` sem CORS/Helmet/rate-limit; `express.json({ limit: '6mb' })`.
- `[EVIDENCIADO] supabase/migrations/011_add_empresa_usuario.sql` — tabela `empresa_usuario` com papel ADMIN/MANAGER/OPERATOR/VIEWER e RLS por `empresa_id`.
- `[EVIDENCIADO] supabase/migrations/001_initial_schema.sql:492-499` — `tokenizai_is_platform_admin()`.
- `[EVIDENCIADO] supabase/migrations/001_initial_schema.sql:634-636` — política `using (true)` em `produtos` (a substituir).
- `[EVIDENCIADO] supabase/migrations/001_initial_schema.sql:517-795` — políticas atuais baseadas em `departamento_id`.
- `[EVIDENCIADO] 13-BASELINE-REAL-SUPABASE-E-SEGURANCA.md:134` — regra: não criar `USING (true)`.
- `[EVIDENCIADO] .env.example` — variáveis de ambiente obrigatórias (`SUPABASE_*`, `TOKENIZAI_SESSION_SECRET`, `TOKENIZAI_ADMIN_PASSCODE`, `FOUNDER_EMAIL`).
- `[EVIDENCIADO] 15-AUDITORIA-COMPLIANCE-SOC2-ISO27001-FASE8.md` — SOC 2 (CC6.1, CC7.1, CC7.2) + ISO 27001:2022; readiness 16/100, gaps críticos em CC6.1/CC7.1/CC7.2.
- `[EVIDENCIADO] 00-INDICE-E-GOVERNANCA.md` — regras documentais e classificação de evidências.
- `[AUSENTE]` — CORS, Helmet, rate-limit, mapeamento RBAC `empresa_usuario` no backend, audit log imutável, playbook de incidentes.
- `[PLANEJADO]` — migração RLS `departamento_id` → `empresa_id`, proteções contra prompt injection, centralização de logs.

---

*Este documento é a fonte canônica do modelo de segurança da incorporação Paperclip → TokenizAi. Alterações requerem aprovação do Founder (Netto Farias) conforme a governança do índice institucional (`00-INDICE-E-GOVERNANCA.md`).*
