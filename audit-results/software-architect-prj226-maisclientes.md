# Pré-auditoria de Arquitetura de Software — PRJ-226 «MaisClientes v3.2 / MapScrape»

**Subagent:** software-architect (delegação de pré-auditoria — Agência Agency Agents)
**Projeto:** PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Repositório:** https://github.com/Tokenizaa/MaisClientes-v3.2
**Branch:** main (confirmado via `git branch -a` → `* main`, `remotes/origin/HEAD -> origin/main`)
**Commit auditado:** 378503f92a41a1d5b6964008e294351c374db884 (`git rev-parse HEAD` — único commit do clone raso)
**Mensagem do commit:** `docs(scraper): document browser reconnect and recovery boundary`
**URLs:** App https://mais-clientes-v2.vercel.app/ | API https://maisclientes-api.olfnetto.workers.dev
**Linguagens:** TypeScript (~86%), PL/pgSQL (~7,5%)
**Evidence base:** clone local do commit 378503f9 em `/tmp/mc-repo` (leitura direta de arquivos; nenhum dado de produção consultado; apenas dados sintéticos/estrutura de código).

---

## 1. Maturidade (0-5)

**Nota: 2**

Justificativa: o código apresenta estrutura real (modelo de domínio tipado em `src/shared/types.ts`, migrações SQL com RLS habilitado, separação Worker / extensão / frontend, Durable Object com boundary de sessão, contrato OpenAPI e tabela de auditoria), mas **não há evidência verificável de governança arquitetural** exigida para maturidade 4 ou 5: não existem ADRs (decision records) no repo, a autenticação do Worker que a extensão chama é falsificável, a lógica de negócio está duplicada em dois runtimes, a cobertura de testes é mínima (3 testes de unidade) e o próprio `ARCHITECTURE.md` admite endpoints de produção com erro 1101. Não há evidência verificável de camadas com direção de dependência protegida, nem de testes que cubram auth, rotas, Durable Object ou o Worker. Maturidade 2 = componentes definidos, mas sem padrões documentados e aplicados com evidência.

---

## 2. Evidências (arquivos e trechos do commit 378503f9)

### 2.1 Duplo runtime com lógica sobreposta
- `api/v1/[...path].ts` → reexporta `vercelHandler` de `src/server/vercelHandler.ts` (linha 1-3), que inicializa `createApp()` de `server.ts` (linha 2) → impl Express com ~4.159 linhas.
- `src/worker.ts` (944 linhas, `wrangler.toml` `main = "src/worker.ts"`) → Cloudflare Worker com Durable Object `ScraperSession` vinculado via `SESSION_PROXY` (`wrangler.toml` linhas 9-11, 24-26).
- Ambos implementam jobs, lugares, auth e scraping: `src/worker.ts` (worker, `maisclientes-api.olfnetto.workers.dev`) e `server.ts` (Vercel, `mais-clientes-v2.vercel.app`). Duplicação de regra de negócio em dois runtimes = risco de divergência de comportamento e manutenção dupla.

### 2.2 Autenticação fraca e falsificável no Worker (API chamada pela extensão)
`src/worker.ts`:
- `requireAuth` (linhas 101-110): aceita qualquer token que comece com `sess_` e usa o sufixo diretamente como `userId`, sem assinatura, expiração ou verificação contra banco.
  ```ts
  function requireAuth(req: Request, env: Env): { user: UserProfile } | Response {
    const auth = req.headers.get('authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    if (!token) return error('Autenticação necessária.', 401);
    const userId = token.startsWith('sess_') ? token.slice(5) : null;
    if (!userId) return error('Token inválido.', 401);
    return { user: { id: userId, email: '', name: '', role: 'user', created_at: '' } };
  }
  ```
- Login emite `token = sess_${data.id}` (linha 528); senha comparada com `sha256(password + '_mapscrape_salt')` (linha 525), hash estático sem fator de trabalho.
- `PATCH /api/v1/jobs/:id` (linhas 743-767) filtra por `.eq('user_id', auth.user.id)` — isolamento apenas aplicacional, contornável dadas as falhas de auth acima.
- `POST /api/v1/scrape/collect` (linhas 869-940) insere `user_id: auth.user.id` sem verificar se o `jobId` pertence ao usuário.

`browser-extension/background.js`:
- `API_BASE = 'https://maisclientes-api.olfnetto.workers.dev'` (linha 8); envia `Authorization: Bearer <extensionState.token>` (linhas 152-153) obtido do login da plataforma, armazenado em `chrome.storage.local` (`mapscrape_token`).

`server.ts` (Vercel):
- `resolveUserFromRequest` (linhas 1514-1548): resolve por `id === token`, `sess_${id}`, API-key hash em estado em memória, e fall back a admin seedado em não-produção (linha 1545-1547).
- `hashPassword` (linhas 382-384): `sha256(pass + '_mapscrape_salt')` — sem fator de trabalho, sal estático.
- `hashApiKey` (linhas 386-388): SHA-256 simples, sem sal; comparação em memória (linha 1521). `timingSafeEqual` só para token de provisionamento (linhas 394-397).

### 2.3 Estado em memória compartilhado no Express (concorrência serverless)
`server.ts`:
- `createApp` (linha 2109): `await store.initialize();` e rotas usam `store.getState()` / `store.persist()` / `store.flush()` (ex. registro linha 2139-2159). Estado compartilhado entre instâncias serverless do Vercel com flush assíncrono para Supabase → condições de corrida e leituras obsoletas entre instâncias.
- `generateInitialPlaces` (linha 406): dados fictícios ("Clínica Médica Santa Helena" etc.) gerados no caminho de negócio.

### 2.4 Banco de dados / RLS efetivamente vazio
`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`:
- RLS habilitado em todas as tabelas públicas (linhas 68-75), mas `revoke all ... from anon, authenticated` (linhas 76-77) e **nenhuma política `CREATE POLICY`** nesta migração.
- Acesso server-side exclusivamente via `SUPABASE_SERVICE_ROLE_KEY` (que ignora RLS): `src/server/db.ts` `getSupabase()` (linhas 14-38) e `src/worker.ts` `getDb` (linhas 70-77).
- Somente uma migração posterior contém `create policy`: `20261101160000_share_global_places_between_users.sql`. Isolamento de dados feito apenas por filtros `user_id` na aplicação (contornável com auth fraca).
- Tabela de auditoria existe: `public.audit_logs` (linhas 56-62 da migração) + `src/server/audit-log.ts`.

### 2.5 Raspagem (frágil e acoplada à fonte)
`src/worker.ts` `runScrapingLoop` (linhas 245-437): CDP via WebSocket ao Browserless, `Runtime.evaluate` com script embutido que consulta `a[href*="/maps/place/"]`, hardcoded `state: 'SP'`, `address: '${location}, Brasil'` (linhas 341-349). Seletores acoplados ao DOM do Google Maps; sujeito a bloqueio/ToS da fonte.
`browser-extension/content.js`: extração client-side do mesmo tipo (`a[href*="/maps/place/"]`, regex de telefone e nota) com scroll automático (linhas 33-62).
`manifest.json` (browser-extension): `host_permissions` incluem `https://maisclientes-api.olfnetto.workers.dev/*` e domínios do Google Maps (linhas 12-17).

### 2.6 Testes — cobertura mínima
- `src/server/scraper/normalizer.test.ts`, `src/shared/scrape-progress.test.ts`, `src/server/web-intelligence.test.ts` (3 testes de unidade, rodados por `npm test`).
- `supabase/tests/atomic_scrape_candidate_persistence.sql` e `scrape_job_atomic_persistence.sql` (2 testes SQL).
- `tests/commercial_e2e.test.mjs` (e2e comercial separado).
- **Não há testes de auth, rotas da API, Durable Object, Worker ou Express.** `git rev-list --count HEAD` = 1 (clone raso do commit auditado).

### 2.7 Documentação de contrato (ponto positivo)
- `docs/openapi.yaml` (OpenAPI 3.1.0, `servers` → Vercel produção; `security: bearerAuth`) e `public/openapi.yaml` espelho.
- `ARCHITECTURE.md` descreve o design (duas modalidades de scraping, camadas compartilhadas `normalizer.ts`) e **admite falhas em produção**: `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `GET /api/v1/scraper/settings` retornam erro 1101 (Worker threw exception) no runtime Cloudflare.

### 2.8 Ausência de ADRs (gap de governança)
Busca por arquivos `*adr*` no commit: nenhum resultado. Não existe diretório `docs/adr/` nem decision records com status/contexto/consequências, contrariamente ao padrão esperado para arquitetura. A única documentação de decisão é descritiva (`ARCHITECTURE.md`), não um registro de decisão com rastreabilidade.

---

## 3. Pontos fortes

1. **Separação de preocupações por mecanismo de execução:** remote (Durable Object + CDP/Browserless), extensão do navegador (Manifest V3, content script), e client-side, compartilhando normalização (`normalizer.ts`), validação, deduplicação por `source_url` e a mesma API/Supabase (`ARCHITECTURE.md`).
2. **Contrato de API documentado:** `docs/openapi.yaml` (OpenAPI 3.1) com tags de domínio (Health, Projects, Categories, Jobs, Leads, Provisioning).
3. **Esquema relacional definido e versionado:** 18 migrações SQL em `supabase/migrations/` com índices, constraints, chaves estrangeiras `ON DELETE CASCADE/SET NULL` e tabela de auditoria (`audit_logs`).
4. **Camada de normalização compartilhada:** `src/shared/types.ts` (`PlaceRecord`, `ScrapeJob`, `WebIntelligenceRecord`, `OpportunityRecord`) e `src/server/scraper/normalizer.ts` com testes de unidade.
5. **Durable Object como boundary de sessão de scraping:** `ScraperSession` em `src/worker.ts` encapsula estado do loop (start/stop/status via `ctx.storage`), evitando lógica de sessão espalhada.
6. **RLS habilitado em todas as tabelas públicas** (mesmo que atualmente sem políticas efetivas — evita acesso anon por acidente).

---

## 4. Problemas encontrados

1. **Lógica de negócio duplicada em dois runtimes** (Cloudflare Worker `src/worker.ts` + Express `server.ts`/`vercelHandler.ts`): mesmo domínio (jobs, places, auth, scraping) implementado duas vezes; risco de divergência entre `maisclientes-api.olfnetto.workers.dev` e `mais-clientes-v2.vercel.app`.
2. **Autenticação do Worker falsificável:** `requireAuth` confia em prefixo `sess_` sem verificar assinatura/expiração; qualquer atacante pode se passar por qualquer usuário (`Bearer sess_<id>`).
3. **Hash de senha e API key fracos:** SHA-256 com sal estático (`_mapscrape_salt`), sem fator de trabalho (bcrypt/argon2/scrypt), vulnerável a rainbow table/força bruta.
4. **Estado em memória compartilhado entre instâncias serverless** (`store.getState/persist/flush` em `server.ts`): condições de corrida e leituras obsoletas em ambiente serverless (Vercel).
5. **RLS efetivamente vazio:** tabelas com RLS habilitado mas sem políticas; todo acesso usa `SUPABASE_SERVICE_ROLE_KEY` (bypassa RLS). Isolamento de dados só na aplicação, contornável com o item 2.
6. **Nenhum ADR registrado:** decisões arquiteturais não documentadas com status/contexto/consequências; sem rastreabilidade de por que o design está como está.
7. **Cobertura de testes insuficiente:** apenas 3 testes de unidade + 2 SQL; zero testes de auth, rotas, Worker, Durable Object ou integração de API.
8. **Endpoints reconhecidamente quebrados em produção:** `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `GET /api/v1/scraper/settings` retornam erro 1101 no Cloudflare Workers (`ARCHITECTURE.md`, seção "Limitação Conhecida").
9. **Raspagem acoplada ao DOM do Google Maps** (seletores hardcoded, `state: 'SP'`, endereço fixo `, Brasil`) e dependente de token Browserless; sujeita a quebra por mudança da fonte e restrições de ToS.
10. **Dados fictícios no caminho de negócio:** `generateInitialPlaces` (`server.ts:406`) gera estabelecimentos de exemplo que podem vazar para respostas da API.

---

## 5. Riscos

| Risco | Impacto | Probabilidade | Fonte de evidência |
|-------|---------|---------------|--------------------|
| Usurpação de identidade / IDOR via token `sess_<id>` falsificado | Alta (acesso a dados de outros usuários) | Alta | `src/worker.ts:101-110,528`; `browser-extension/background.js:152-153` |
| Quebra de confidencialidade por vazamento de `SUPABASE_SERVICE_ROLE_KEY` (RLS sem políticas) | Alta (exposição total do BD) | Média | `supabase/migrations/20261030072036.sql:68-77`; `src/server/db.ts:14-38` |
| Divergência silenciosa entre as duas APIs (worker vs Vercel) | Média (inconsistência de dados/funcionalidade) | Média | `src/worker.ts` vs `server.ts:2109+` |
| Corrupção de estado por corrida em store serverless compartilhado | Média (jobs/places inconsistentes) | Média | `server.ts:2109-2160` |
| Quebra do scraper por mudança de DOM/ToS do Google Maps ou perda do `BROWSERLESS_TOKEN` | Média (interrupção da coleta) | Média | `src/worker.ts:245-437`; `ARCHITECTURE.md` erro 1101 |
| Senhas/API keys expostas a força bruta (hash fraco) | Média | Média | `server.ts:382-388`; `src/worker.ts:525` |
| Não-conformidade LGPD (dados pessoais de estabelecimentos/contatos coletados sem evidência de base legal/análise de impacto) | Legal/Reputacional | Não avaliada (informação não fornecida no contexto) | Coleta de telefones/endereços em `PlaceRecord` |

---

## 6. Pendências

1. Confirmar branch e variáveis de ambiente de produção (o contexto não informou o branch; foi confirmado `main` via GitHub; `.env` locais não devem ser commitados — verificar se `.env` está em `.gitignore`).
2. Recuperar documentação detalhada do repo (READMEs de `browser-extension/`, `cloudflare-browser-service/`, `docs/`) já acessíveis no commit.
3. Definir base legal e tratado de processamento para dados coletados (LGPD) — fora do escopo técnico desta delegação, mas listado como risco.
4. Validar qual endpoint é o "canônico" (worker vs Vercel) para clientes e extensão.

---

## 7. Recomendações

1. **Unificar o ponto de entrada da API.** Escolher um runtime canônico para a API v1 e desacoplar o outro (ou fazê-lo proxy/delegate), evitando duplicação de regras de negócio. Justificativa: redução de superfície de manutenção e divergência (regra de arquitetura: "uma plataforma, uma API").
2. **Substituir a autenticação do Worker.** Usar JWT assinado (Supabase Auth/JWT ou chave simétrica) com verificação de assinatura e expiração; nunca confiar em prefixo de token como identidade. Aplicar `.eq('user_id', ...)` somente após identidade verificada.
3. **Fortalecer armazenamento de credenciais.** bcrypt/argon2-scrypt para senhas; API keys com sal por chave + hash de trabalho limitado; rotação e revogação.
4. **Implementar RLS efetivo.** Criar políticas `CREATE POLICY` por `user_id` em `scrape_jobs`, `places`, etc.; reduzir dependência de `service_role`; usar `anon` + JWT para camada cliente quando aplicável.
5. **Eliminar estado compartilhado em memória no Express.** Usar Supabase/banco como fonte da verdade ou cache distribuído (Redis/Upstash) com locks otimistas; remover `generateInitialPlaces` do caminho de produção.
6. **Criar ADRs.** Registrar decisões (duplo runtime, auth, RLS, scraper remoto vs extensão) usando o template do Software Architect (Status, Context, Decision, Consequences).
7. **Ampliar testes.** Testes de auth, rotas da API, Durable Object (`start`/`stop`/`status`), Worker e integração Supabase; meta de cobertura que dê evidência para maturidade 4.
8. **Tratar endpoints em erro 1101.** Corrigir ou desativar `scrape/collect`, `PATCH /jobs/:id`, `scraper/settings` no Worker até que estejam funcionando em produção.
9. **Isolar o scraper da fonte.** Anticorrupção layer entre extração DOM e modelo de domínio; normalização já existe (`normalizer.ts`) — expandir para tradução robusta de seletores do Google Maps.
10. **Revisar LGPD.** Mapear dados pessoais coletados, definir base legal e garantir uso apenas de dados sintéticos em demonstrações (restrição já informada no contexto).

---

## 8. Prioridade (P0-P3)

- **P0:** Autenticação falsificável do Worker (item 2) — permite usurpação de qualquer usuário.
- **P0:** RLS efetivamente vazio + uso irrestrito de `SUPABASE_SERVICE_ROLE_KEY` (item 5).
- **P1:** Duplicação de lógica entre runtimes (item 1).
- **P1:** Hash de senha/API key fraco (item 3) e estado serverless compartilhado (item 4).
- **P2:** Ausência de ADRs (item 6), testes insuficientes (item 7), endpoints quebrados 1101 (item 8), acoplamento ao DOM do Google Maps (item 9).
- **P3:** Dados fictícios no caminho de negócio (item 10), revisão LGPD (item 10).

---

## 9. Próxima ação

Executar uma sessão de modelagem de ameaças e definição do runtime canônico da API v1, seguida da criação do **ADR-001 (unificação da API e escolha do runtime)** e do **ADR-002 (modelo de autenticação e autorização)** com evidência de implementação (JWT assinado + RLS com políticas). Recomenda-se começar pelo endpoint `POST /api/v1/jobs` e `PATCH /api/v1/jobs/:id`, que são o ponto de entrada da extensão e estão entre os com erro 1101 reconhecido.

---

## 10. Critério de conclusão

A pré-auditoria estará concluída quando:

- [ ] Exista pelo menos um ADR aceito (formato: Status/Context/Decision/Consequences) cobrindo unificação de runtime e autenticação.
- [ ] A autenticação do Worker valide assinatura/expiração do token (não apenas prefixo `sess_`).
- [ ] RLS tenha políticas `CREATE POLICY` por `user_id` nas tabelas `scrape_jobs` e `places`, com acesso cliente via `anon`/JWT e não exclusivamente `service_role`.
- [ ] Haja testes automatizados cobrindo auth, criação de job, atualização de job e coleta de lugares (integração com banco de teste ou mock de Supabase).
- [ ] Os endpoints `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id` e `GET /api/v1/scraper/settings` estejam funcionando em produção (sem erro 1101) ou explicitamente desativados/documentados como obsoletos.
- [ ] O relatório esteja salvo em `audit-results/software-architect-prj226-maisclientes.md` e revisado pelo time de engenharia.

---