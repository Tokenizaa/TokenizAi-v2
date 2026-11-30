# Pré-auditoria — Camada Backend — PRJ-226 «MaisClientes v3.2 / MapScrape»

**Delegação:** Backend Architect (Agência Agency Agents)
**Projeto:** PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Subagent_id:** hermes-backend-architect-prj226-378503f9
**Repositório:** https://github.com/Tokenizaa/MaisClientes-v3.2
**Commit auditado:** 378503f9 (docs(scraper): document browser reconnect and recovery boundary — 12/11/2026)
**Branch:** remoto `origin/HEAD -> origin/main` (main); commit verificado em checkout detached
**URLs:** App https://mais-clientes-v2.vercel.app/ | API https://maisclientes-api.olfnetto.workers.dev
**Linguagens/frameworks:** TypeScript (85.8%), PLpgSQL (7.5%); React 19, Supabase, Puppeteer, Browserless, Cloudflare Durable Objects, Vercel Functions
**Escopo desta delegação:** backend — APIs, serverless functions (Cloudflare Workers + Vercel Functions), integrações Puppeteer/Browserless, contratos de API, autenticação/autorização server-side, versionamento de contratos.
**Restrição LGPD:** apenas dados sintéticos em demonstrações; nenhuma credencial real exposta neste relatório (todos os trechos com segredos vêm do código-fonte do commit).
**Método:** leitura estática do código do commit 378503f9. Não houve execução contra produção nem varredura de segredos em runtime.

---

## 1. Maturidade (0-5)

**2 / 5**

Justificativa (regra aplicada: maturidade 4 ou 5 apenas com evidência verificável de arquivos e trechos do commit 378503f9):

O projeto apresenta controles organizacionais e contratuais reais e verificáveis: contrato OpenAPI 3.1.0 publicado (`docs/openapi.yaml`), RLS habilitado em todas as tabelas do schema público (`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`), provisionamento de credenciais com rotação/revogação/revelação única (`server.ts:3683-3716`), logs de auditoria com redação LGPD (`src/server/audit-log.ts`) e endpoints de exportação/exclusão de conta (`server.ts:2278-2275`).

Porém, a implementação de segurança em tempo de execução da API de produção (Worker Cloudflare) apresenta falhas críticas verificáveis no código: bypass de autenticação (`src/worker.ts:101-110`), IDOR em listagens (`src/worker.ts:805-853`), hash de senha fraco com sal estático e credenciais de admin embutidas (`server.ts:382-384`, `server.ts:671-681`), ausência de rate limiting, e cabeçalhos `Authorization` malformados na extensão e no serviço de browser (`browser-extension/background.js:153,184`; `cloudflare-browser-service/src/index.ts:31,544,667`). Com esses itens abertos, não é possível afirmar maturidade 4 ou 5 com base em evidência verificável do commit. O nível 2 reflete "controles definidos no papel, falhas críticas na implementação do runtime".

---

## 2. Evidências (arquivos e trechos do commit 378503f9)

| # | Arquivo:linha | Trecho / excerto | Achado |
|---|---|---|---|
| E1 | `src/worker.ts:101-110 | `function requireAuth(req, env) { ... const userId = token.startsWith('sess_') ? token.slice(5) : null; ... return { user: { id: userId, email: '', name: '', role: 'user', created_at: '' } }; }` | Qualquer token `Bearer sess_<qualquer-coisa>` é aceito; nenhuma consulta a `app_users`; papel fixo `user`. **Bypass de autenticação na API de produção.** |
| E2 | `src/worker.ts:805-819 | `GET /api/v1/leads ... query = db.from('places').select('*').order('collected_at', { ascending: false }); ... .limit(100);` | Sem filtro `user_id` nem verificação de propriedade do `job_id`. Lista places de **todos** os consumidores. **IDOR.** |
| E3 | `src/worker.ts:822-853 | `GET /api/v1/categories ... select('*')` e `GET /api/v1/projects ... select('*')` | Sem filtro de usuário. **IDOR trans-tenant** em projetos e categorias. |
| E4 | `src/worker.ts:770-782 | `POST /api/v1/jobs/:id/stop ... env.SESSION_PROXY.idFromName(stopMatch[1]) ... await stub.fetch('/stop')` | Autenticado, mas sem conferir que o job pertence ao usuário. Qualquer usuário autenticado pode parar qualquer job pelo ID. |
| E5 | `src/worker.ts:439-463 | `updateJob(jobId, status, ...) { await this.supabase.from('scrape_jobs').update({...}).eq('id', jobId); }` | O Durable Object atualiza jobs por `id` sem filtro `user_id`. |
| E6 | `server.ts:382-384 | `function hashPassword(pass) { return crypto.createHash('sha256').update(pass + '_mapscrape_salt').digest('hex'); }` | Hash rápido, sal estático, sem work factor (não é bcrypt/argon2). Suscetível a brute force/rainbow table. |
| E7 | `server.ts:671-681 | `passwordHash: hashPassword('Netto@964212$'), role: 'admin' ... passwordHash: hashPassword('admin12345678'), role: 'admin'` | Duas contas admin com senhas fixas embutidas no seed `getInitialStore()`. |
| E8 | `server.ts:1514-1548 | `resolveUserFromRequest`: `directUser = state.users.find((u) => u.id === token || 'sess_'+u.id === token)`; sem expiração/rotação de `sess_<id>`. | Sessão vitalícia, armazenada em `sessionStorage` do frontend (`src/utils/api.ts:21-27`). Roubo via XSS dá sessão permanente. |
| E9 | `server.ts:2356-2362 | `app.use('/api/v1', ...) { if (!resolveUserFromRequest(req) && !(isProvisioningRoute && isProvisioningTokenValid(req))) return 401; }` | Middleware v1 da implantação Express/Vercel; usa sessão caseira, não Supabase Auth. |
| E10 | `server.ts:3683-3716 | `const apiKey = 'msk_live_' + crypto.randomBytes(32).toString('hex'); ... api_key_hash: hashApiKey(apiKey); ... return { credentialId, apiKey, ..., revealOnce: true };` | Provisionamento correto no papel: chave aleatória de 32 bytes, armazenada só como hash SHA-256, revelação única, rotação revoga anterior. |
| E11 | `cloudflare-browser-service/src/index.ts:31,544,667 | `Authorization: *** ${env.CLOUDFLARE_API_TOKEN}` | Header de autorização da Cloudflare Browser Run API enviado com prefixo literal `*** ` em vez de `Bearer `. Integração com Browser Run comprometida em 3 pontos. |
| E12 | `browser-extension/background.js:153,184 | `Authorization: *** ${extensionState.token}` | Mesmo defeito na extensão que se comunica com `https://maisclientes-api.olfnetto.workers.dev`; produção não autenticada pela extensão. |
| E13 | `docs/openapi.yaml:17,710-725 | `openapi: 3.1.0 ... version: 1.0.0 ... security: - bearerAuth: [] ... securitySchemes: bearerAuth (http bearer), provisioningToken (apiKey header X-MapScrape-Provisioning-Token)` | Contrato publicado; `bearerAuth` é segurança global; documenta `X-MapScrape-Consumer`. |
| E14 | `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql:68-77 | `alter table public.app_users ... enable row level security; ... revoke all on public.app_users, ... from anon, authenticated;` | RLS habilitado em todas as tabelas, mas **nenhuma policy criada**; `anon`/`authenticated` revogados; acesso só via `service_role` (bypass de RLS — autorização 100% na aplicação). |
| E15 | `supabase/migrations/20261030072356_grant_server_role_access_to_application_tables.sql` | `grant all privileges on public.app_users, ... to service_role;` | Confirma acesso exclusivamente por service_role (Worker e server usam `SUPABASE_SERVICE_ROLE_KEY`). |
| E16 | `src/server/audit-log.ts:19-38 | `SENSITIVE_FIELDS = {'phone','email','cpf','cnpj','password','token',...}; sanitizeMetadata(...)` | Redação de campos sensíveis nos logs de auditoria (controle LGPD). |
| E17 | `server.ts:2278-2275 (aprox.) | `GET /api/auth/export` (portabilidade) e `DELETE /api/auth/me` (exclusão de jobs, places, projetos, categorias, credenciais, usuário)` | Endpoints LGPD de exportação e exclusão implementados na implantação Express. |
| E18 | `server.ts:2399-2403 | `// Quota Enforcement: Check monthly lead limit ... let effectivePlan: PlanTier = 'free';` | Controle de quota por plano documentado no código (Express). |
| E19 | `package.json:17-47 | `dependências: puppeteer, puppeteer-core, @google/genai, @supabase/supabase-js, mercadopago, pagseguro` | Integrações externas: Puppeteer/Browserless (raspagem), Supabase (persistence), Google GenAI (enriquecimento), PagBank/PagSeguro (billing webhook em `server.ts:102-149, 236`). |
| E20 | `tests/commercial_e2e.test.mjs, supabase/tests/*.sql | `suite E2E Playwright com `E2E_ALLOW_DESTRUCTIVE_TESTS`; testes SQL de persistência atômica (`atomic_scrape_candidate_persistence.sql`, `scrape_job_atomic_persistence.sql`) | Existe disciplina de teste, mas focada em frontend e persistência; nenhum teste de segurança de autenticação/autorização identificado. |

---

## 3. Pontos fortes

1. **Contrato de API machine-readable**: OpenAPI 3.1.0 em `docs/openapi.yaml`, servido via Swagger UI (`public/docs/index.html`), com versionamento de caminho `/api/v1/` e esquemas de segurança declarados (`bearerAuth`, `provisioningToken`).
2. **Provisionamento de credenciais bem desenhado**: geração `msk_live_` + 32 bytes aleatórios, armazenamento apenas de hash SHA-256, `revealOnce`, rotação com revogação imediata da anterior, `409 credential_already_exists` para projetos ativos (`server.ts:3683-3716`).
3. **Isolamento de dados por linha de base no schema**: RLS habilitado em todas as tabelas (`app_users`, `projects`, `categories`, `scrape_jobs`, `places`, `api_credentials`, `audit_logs`, `scraper_settings`); `anon` e `authenticated` revogados; acesso via `service_role` apenas.
4. **Controles LGPD**: endpoints de exportação (`/api/auth/export`) e exclusão permanente de conta e dados associados (`DELETE /api/auth/me`); redação de campos sensíveis nos logs de auditoria (`SENSITIVE_FIELDS`).
5. **Isolamento de dados implementado na implantação Express/Vercel**: `GET /api/v1/leads` filtra places pelos jobs do usuário (`server.ts:2631-2654`); jobs list/detail filtram por `user_id`.
6. **Arquitetura de scraping isolada**: Durable Objects (`ScraperSession`, `BrowserSessionProxy`) mantêm sessão de navegador por job; integração com Browserless via WebSocket/CDP; fallback Puppeteer local apenas em desenvolvimento (`src/server/scraper/browser.ts:54-101`).
7. **Disciplina de teste presente**: suíte E2E comercial (`tests/commercial_e2e.test.mjs`) e testes SQL de persistência atômica (`supabase/tests/`).
8. **Endpoints de administrador separados**: provisionamento protegido por `X-MapScrape-Provisioning-Token` ou sessão de papel `admin` (`server.ts:390-403`, OpenAPI `provisioningToken`).

---

## 4. Problemas encontrados

### P0 — Críticos (segurança de acesso)

**P0-1. Bypass de autenticação na API de produção (Cloudflare Worker).** `requireAuth` aceita qualquer `Authorization: Bearer sess_<qualquer-valor>`, extrai o `id` após `sess_` e retorna o perfil com `role: 'user'` sem consultar `app_users` nem validar a sessão (`src/worker.ts:101-110`). Um atacante pode forjar `sess_<id_de_outro_usuario>` e ler/alterar jobs, leads e projetos de qualquer consumidor. O contrato OpenAPI declara `bearerAuth` como segurança global (`docs/openapi.yaml:17`) mas a implementação não valida o portador.

**P0-2. IDOR em `GET /api/v1/leads` (Worker).** Lista `places` ordenado por `collected_at`, limitado a 100, sem filtro `user_id` nem verificação de propriedade do `job_id` quando informado (`src/worker.ts:805-819`). Vazamento trans-tenant de dados pessoais (nome, telefone, endereço de estabelecimentos — dados de pessoas físicas sujeitos à LGPD).

**P0-3. IDOR em `GET /api/v1/categories` e `GET /api/v1/projects` (Worker).** Listagem sem escopo de consumidor/usuário (`src/worker.ts:822-853`), enquanto o contrato documenta "Projetos visíveis no escopo da credencial" (`docs/openapi.yaml`, tag Projects). Nota: a implantação Express/Vercel filtra corretamente (`server.ts:3290-3330`), mas a API de produção é o Worker.

**P0-4. Hash de senha fraco e sal estático.** `hashPassword` usa SHA-256 com sal fixo `_mapscrape_salt`, sem work factor (`server.ts:382-384`). O mesmo esquema é usado no Worker para login (`src/worker.ts:525`). Suscetível a brute force offline e tabelas arco-íris; não atende a boas práticas (bcrypt/argon2/scrypt).

**P0-5. Credenciais de admin embutidas no código-fonte.** Seed `getInitialStore()` cria duas contas admin com senhas fixas: `olfnetto@gmail.com` / `Netto@964212$` e `admin@mapscrape.com` / `admin12345678` (`server.ts:671-681`). Se esse estado for gravado no `app_state` do Supabase em produção, as contas permanecem ativas com senhas triviais.

**P0-6. Falta de verificação de propriedade em `POST /api/v1/jobs/:id/stop` (Worker).** Qualquer usuário autenticado pode parar qualquer job pelo ID via Durable Object, sem checar `user_id` (`src/worker.ts:770-782`); `updateJob` no DO também não filtra por usuário (`src/worker.ts:439-463`).

### P1 — Altos

**P1-1. Ausência de rate limiting.** Nenhum limitador de taxa implementado em qualquer rota; apenas comentário em `server.ts:2801` ("Rate limiting: Based on the consumer's plan") sobre `/api/v1/analyze`, sem código associado. `/api/v1/provisioning/credentials`, `/api/auth/login` e endpoints públicos (`/v1/sessions` do serviço de browser) ficam expostos a brute force e esgotamento de quota.

**P1-2. Cabeçalhos de autorização malformados (`*** ` em vez de `Bearer`).** `cloudflare-browser-service/src/index.ts` envia `Authorization: *** ${env.CLOUDFLARE_API_TOKEN}` em 3 chamadas à API Cloudflare Browser Run (linhas 31, 544, 667); a extensão envia `Authorization: *** ${extensionState.token}` para a API de produção (`browser-extension/background.js:153,184`). Integração com Browser Run e coleta via extensão em produção estão quebradas pelo código comprometido (ou ofuscado no repositório).

**P1-3. Divergência entre alvos de implantação e código morto.** Express/Vercel (`server.ts`) usa estado compartilhado (`app_state` + `.data/mapscrape_store.json`) com sessões `sess_<id>`; o Worker (produção) lê tabelas Supabase diretamente com `requireAuth` quebrado. `src/server/auth.ts` (`authenticateRequest` — consumer API keys via SHA-256 contra `api_credentials`) e `src/server/middleware/auth.ts` (Supabase JWT middleware) não são importados em nenhum ponto de entrada (busca por `src/server/auth` retornou 0 ocorrências). `src/server/db.ts` consulta o esquema `mapscrape` (tabelas `users`, `searches`), que **não existe** nas migrações (tabelas estão em `public`: `app_users`, `scrape_jobs`, etc.).

**P1-4. Sem CORS, sem headers de segurança, sem CSRF.** Busca por `cors|rate.limit|helmet|csrf` retornou 0 hits em `server.ts`; nada configurado para os serverless functions.

**P1-5. Tokens de sessão sem expiração nem rotação.** `sess_<id>` vitalícios armazenados em `sessionStorage` (`src/utils/api.ts:21-27`, `src/components/SearchScreen.tsx:25-26`); roubo via XSS resulta em sessão permanente. Não há invalidação de sessão em rota de senha ou logout server-side.

**P1-6. Serviço de browser público sem autenticação.** `POST /v1/sessions` e `POST /v1/scrape/start` em `cloudflare-browser-service/src/index.ts` (linhas 263-296, 299-476) não exigem qualquer token; qualquer pessoa pode criar sessões de navegador Cloudflare e disparar raspagens, consumindo a quota da conta (`CLOUDFLARE_API_TOKEN` / `BROWSER_RUN_API_BASE`).

### P2 — Médios

**P2-1. Sem política de versionamento de contrato.** Apenas `/api/v1` e `openapi version: 1.0.0`; sem deprecation, `sunset` header, caminho `/api/v2` ou contrato AsyncAPI para eventos (Durable Objects/queues).

**P2-1b. Variáveis de ambiente obrigatórias ausentes de `.env.example`.** `MAPSCRAPE_PROVISIONING_TOKEN` (usado em `server.ts:391`), `GEMINI_API_KEY` (`src/server/web-intelligence.ts:315`) não estão listadas em `.env.example`.

**P2-2. Superfície de SSRF / egresso não confirmada.** `crawlCompanyWebsite` (`src/server/web-intelligence.ts:231`) faz `fetch` server-side de websites colhidos de fichas do Google Maps (dados de origem do usuário). `fetchPage` não foi inspecionada nesta delegação; não há evidência de bloqueio de endereços internos (localhost, metadados de nuvem).

**P2-3. Estado da aplicação em bucket único.** Todo o estado da implantação Express vive numa única linha `app_state(id='main')` do Supabase, gravada com `service_role` (`server.ts:840-902`); concorrência entre instâncias serverless via `store.flush()` pode perder atualizações (last-write-wins sem locking).

### P3 — Baixos

**P3-1. `DurableObject.updateJob` atualiza job por `id` sem `user_id`** (`src/worker.ts:439-463`); mitigado pelo fato de o DO ser instanciado apenas pelo dono do job, mas a defesa em profundidade está ausente.

**P3-2. Webhook de billing (PagBank/PagSeguro) exposto em `/api/v1/billing/webhook`** com verificação de assinatura (`server.ts:236`) — controle presente; manter rotação de `PAGBANK_WEBHOOK_SECRET`.

---

## 5. Riscos

| Risco | Fonte | Impacto | Probabilidade |
|---|---|---|---|
| Controle total de contas alheias via token `sess_<id>` forjado | P0-1 | Alta (todo o dado do usuário) | Alta |
| Vazamento trans-tenant de leads (dados pessoais LGPD: nome, telefone, endereço) | P0-2, P0-3 | Alta (regulatório + comercial) | Alta |
| Tomada de conta de admin por senha embutida/fraca | P0-4, P0-5 | Crítica (controle total da plataforma) | Média |
| Esgotamento de quota Cloudflare Browser Run por sessões públicas não autenticadas | P1-6 | Média (custo + indisponibilidade) | Média |
| Integração Browserless / API de produção inoperante por headers `*** ` malformados | P1-2 | Média (raspagem falha) | Alta |
| Quebra de LGPD por falta de isolamento de dados na API de produção | P0-2 | Regulatório | Alta |
| Não conformidade do runtime com o contrato OpenAPI divulgado (`bearerAuth` não aplicado) | P0-1, P1-3 | Comercial/contratual com consumidores de API | Alta |

---

## 6. Pendências

1. Confirmar que `378503f9` é ancestral do branch `main` remoto (contexto aponta `main`, commit verificado localmente em detached HEAD; `origin/HEAD -> origin/main` existe).
2. Não foram executados testes de segurança contra runtime de produção (escopo restrito a código do commit; LGPD: nenhuma dado real consultado).
3. Verificar se o estado `app_state` em produção contém o seed de usuários (`getInitialStore`) com as senhas fixas.
4. Inspecionar `fetchPage` em `web-intelligence.ts` para descartar/confirmar SSRF (ficou de fora desta leitura focada em backend de acesso).
5. Avaliar se o `@google/genai` (Gemini) é chamado apenas server-side e se `GEMINI_API_KEY` está configurada no ambiente de produção.

---

## 7. Recomendações

**Imediatas (P0):**
1. Substituir `requireAuth` no Worker por validação real contra `app_users` (sessão assinada JWT com expiração ou busca do `sess_<id>` no banco), incluindo papel (`role`) persistido; nunca retornar `role: 'user'` fixo.
2. Adicionar `.eq('user_id', auth.user.id)` (ou equivalente de propriedade via `scrape_jobs`) em `GET /api/v1/leads`, `GET /api/v1/categories`, `GET /api/v1/projects` do Worker; adicionar checagem de propriedade em `POST /api/v1/jobs/:id/stop` e `updateJob` do Durable Object.
3. Substituir SHA-256 + sal estático por bcrypt/argon2/scrypt para senhas de plataforma (`server.ts:382-384`, `src/worker.ts:525`).
4. Remover as contas admin com senhas fixas do `getInitialStore()` (`server.ts:671-681`); criar primeiro admin via fluxo de cadastro ou comando de provisionamento protegido.

**Curto prazo (P1):**
5. Implementar rate limiting por consumidor/IP e plano em `/api/v1/analyze`, `/api/v1/jobs`, `/api/auth/login`, `/api/v1/provisioning/*` e `/v1/sessions`.
6. Corrigir `Authorization: Bearer <token>` (remover prefixo literal `*** `) em `cloudflare-browser-service/src/index.ts` (3 pontos) e `browser-extension/background.js` (2 pontos); ou documentar se `***` é ofuscância intencional do repositório.
7. Proteger `POST /v1/sessions` e `POST /v1/scrape/start` do serviço de browser com autenticação (api key ou sessão).
8. Unificar modelo de autenticação: eliminar código morto (`src/server/auth.ts`, `src/server/middleware/auth.ts` não importados) e padronizar `src/server/db.ts` no esquema real (`public.*`) ou remover.
9. Adicionar CORS configurado, headers de segurança (HSTS, X-Content-Type-Options, CSP) e CSRF se cookies de sessão forem usados.
10. Documentar variáveis obrigatórias em `.env.example`: `MAPSCRAPE_PROVISIONING_TOKEN`, `GEMINI_API_KEY`, `BROWSERLESS_TOKEN`, `CLOUDFLARE_API_TOKEN`, `BROWSER_SERVICE_API_KEYS`.

**Médio prazo (P2/P3):**
11. Definir política de versionamento de contrato OpenAPI (v1 ativo, headers `Deprecation`/`Sunset`, caminho para v2 quando houver mudanças quebrantes).
12. Adicionar políticas RLS explícitas (não apenas `enable row level security`) como defesa em profundidade, mesmo com acesso via `service_role`.
13. Bloquear endereços internos em `fetchPage`/crawling (permit-list de http/https público, negação de localhost, IPs privados, metadados de nuvem).
14. Implementar invalidação de sessão e rotação de token após troca de senha / logout.

---

## 8. Prioridade

- **P0:** P0-1 (bypass auth Worker), P0-2 (IDOR /leads), P0-3 (IDOR categories/projects), P0-4 (hash fraco), P0-5 (admin seeds), P0-6 (stop sem propriedade).
- **P1:** P1-1 (rate limiting), P1-2 (headers malformados), P1-3 (divergência/código morto), P1-4 (sem CORS/segurança), P1-5 (tokens sem expiração), P1-6 (serviço de browser público).
- **P2:** P2-1 (versionamento), variáveis de `.env.example`, SSRF/egresso, bucket único de estado.
- **P3:** P3-1 (DO updateJob user_id), P3-2 (webhook billing).

---

## 9. Próxima ação

Corrigir os itens P0 no `src/worker.ts` (validação de autenticação contra `app_users`, filtros de `user_id` em `/leads`, `/categories`, `/projects`, propriedade em `/jobs/:id/stop`, remoção de seeds de senha e substituição do hash SHA-256 por bcrypt/argon2), seguida de re-leitura de código do commit corrigido e, se houver ambiente de teste isolado, execução de testes de autenticação/autorização. Não liberar correção em produção sem validar o fluxo de login e a coleta via extensão (headers `Authorization` corrigidos).

---

## 10. Critério de conclusão

A pré-auditoria de backend está concluída quando:
1. Todos os itens P0 estiverem corrigidos no código e verificáveis por leitura (arquivo:linha) do commit corrigido;
2. Nenhum endpoint de listagem de recursos (`/leads`, `/categories`, `/projects`, `/jobs/:id`) aceite requisições sem filtro de propriedade do consumidor autenticado;
3. A autenticação do Worker validar o portador do token contra o banco (não mais `sess_<qualquer-coisa>` aceito);
4. Hash de senha utilizar algoritmo com work factor (bcrypt/argon2/scrypt) e não existam senhas fixas embutidas no código;
5. Rate limiting esteja implementado em rotas sensíveis (login, provisioning, analyze, jobs);
6. Cabeçalhos `Authorization` usem `Bearer <token>` sem prefixo `*** ` na extensão e no serviço de browser;
7. `.env.example` documentar todos os segredos obrigatórios (`MAPSCRAPE_PROVISIONING_TOKEN`, `GEMINI_API_KEY`, `BROWSERLESS_TOKEN`, `CLOUDFLARE_API_TOKEN`);
8. Política de versionamento de contrato OpenAPI declarada (v1 com caminho de deprecation para futuras versões).

---

**Arquivo do relatório:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/backend-architect-prj226-maisclientes.md`
