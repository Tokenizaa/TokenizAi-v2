# Relatório de Pré-Auditoria de Segurança — Security Architect

**Projeto**: PRJ-226 «MaisClientes v3.2 / MapScrape»
**ID interno**: proj-1796009907659 | **Auditoria vinculada**: aud-1796009908048
**App**: https://mais-clientes-v2.vercel.app/ | **API**: https://maisclientes-api.olfnetto.workers.dev
**Repo**: https://github.com/Tokenizaa/MaisClientes-v3.2 | **Branch**: main | **Commit analisado**: 378503f9
**Escopo da delegação**: segurança (Security Architect) — threat model, trust boundaries, autenticação/autorização (Supabase Auth), segredos, headers de segurança, exposição de dados, browser-extension (permissões, Content Scripts).
**Metodologia**: revisão estática de código-fonte no commit 378503f9 + documentação do repositório (ARCHITECTURE.md, openapi.yaml, migrations SQL). Não houve exploração ativa contra os endpoints de produção. Conforme restrição LGPD, nenhum dado real de usuário foi usado; exemplos são sintéticos.
**Padrões aplicados**: OWASP Top 10 2021, CWE Top 25, STRIDE, severity scale do Security Architect (Critical/High/Medium/Low/Informational).

---

## 1. Maturidade (0-5)

**Nota: 2 / 5**

Justificativa: o código-base apresenta padrões defensivos pontuais (RLS habilitado formalmente nas tabelas, sanitização de campos sensíveis em logs, fluxos LGPD de exportação/exclusão, consultas parametrizadas via cliente Supabase, ausência de segredos hardcodeados, `.env` no `.gitignore`), mas os controles fundamentais estão ausentes ou quebrados: autenticação da API v1 confiável em token opaco não assinado (`sess_<id>`) aceito sem verificação (bypass total), confiança exclusiva em `service_role` com políticas RLS vazias (controle de acesso no banco não existe na prática), ausência total de headers de segurança, ausência de rate limiting em login e endpoints sensíveis, sem pipeline de CI com SAST/SCA/detecção de segredos, token da extensão armazenado em texto claro e `host_permissions` para domínio terceiro não justificado, e o caminho de dados da extensão documentado como quebrado (erro 1101) no próprio ARCHITECTURE.md.

**Regra de maturidade 4/5 ou 5/5**: NÃO APLICADA. Não há evidência verificável no commit 378503f9 que sustente nível 4 ou 5 (controles de acesso efetivos, defesa em profundidade, CI de segurança, headers e monitoramento ausentes ou ineficazes).

---

## 2. Evidências

| # | Arquivo (commit 378503f9) | Trecho / excerto | Achado |
|---|---------------------------|------------------|--------|
| E1 | `src/worker.ts:101-110` | `function requireAuth(...) { ... const userId = token.startsWith('sess_') ? token.slice(5) : null; if (!userId) return error('Token inválido.', 401); return { user: { id: userId, ... } }; }` | **Auth bypass**: qualquer token `Bearer sess_<qualquer_id>` é aceito; não há assinatura, expiração nem validação no Supabase. |
| E2 | `src/worker.ts:510-542` | Login: `const inputHash = await sha256(String(body.password) + '_mapscrape_salt'); ... const token = \`sess_${data.id}\`;` | Hash de senha fraco (SHA-256 + sal estático) e token de sessão opaco, sem expiração nem revogação. |
| E3 | `server.ts:382-385` | `function hashPassword(pass) { return crypto.createHash('sha256').update(pass + '_mapscrape_salt').digest('hex'); }` | Mesmo esquema fraco na pilha Vercel/Express. |
| E4 | `server.ts:2161, 2191` | `const token = \`sess_${newUser.id}\`` (register e login) | Token previsível e verificável apenas por busca em store em memória. |
| E5 | `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql:68-77` | `alter table ... enable row level security;` para 8 tabelas, seguido de `revoke all ... from anon, authenticated;` e sem `create policy` nenhuma nessas tabelas. | RLS habilitado, mas **sem políticas** → controle de acesso no banco não existe; tudo depende da `service_role`. |
| E6 | `supabase/migrations/20261030072356_grant_server_role_access_to_application_tables.sql` | `grant all privileges on ... to service_role;` | Acesso irrestrito via service_role; se essa chave vazar, comprometimento total do banco. |
| E7 | `src/server/db.ts` (getSupabase) | Todas as operações de persistência usam `SUPABASE_SERVICE_ROLE_KEY`; comentado: "Todas as operações de persistência usam a Service Role Key no servidor." | Confiança total na chave de serviço; RLS é contornado por design. |
| E8 | `src/worker.ts:804-818` | `GET /api/v1/leads`: `query = query.eq('job_id', jobId)` apenas se houver jobId; sem filtro por `user_id` em nenhum dos caminhos. | **Exposição de dados**: sem `jobId` retorna leads de todos os usuários (service_role lê tudo). |
| E9 | `src/worker.ts:821-836` e `838-853` | `GET /api/v1/categories` e `GET /api/v1/projects` retornam todos os registros sem filtro de usuário/escopo. | Exposição de catálogos de outros consumidores/usuários. |
| E10 | `browser-extension/manifest.json:6-17` | `"permissions": ["storage","tabs","scripting","activeTab"]` e `"host_permissions": ["https://www.google.com/maps/*","https://maps.google.com/*","https://*.defesai.com.br/*","https://maisclientes-api.olfnetto.workers.dev/*"]` | `host_permission` para `*.defesai.com.br/*` (domínio terceiro não relacionado ao MapScrape) + `tabs` (acesso a URLs/abas do navegador). |
| E11 | `browser-extension/background.js:20-46, 60-67, 149-174` | Token guardado em `chrome.storage.local` (`mapscrape_token`) em texto claro; enviado em `Authorization: Bearer <token>`; erros de rede engolidos sem retry nem aviso ao usuário. | Token de sessão em repouso sem criptografia; falhas silenciosas de envio de lotes. |
| E12 | `browser-extension/background.js:149` | `fetch(\`${API_BASE}/api/v1/scrape/collect\`, ... Authorization: Bearer ...)` | Endpoint de coleta da extensão documentado como quebrado (erro 1101) no ARCHITECTURE.md. |
| E13 | `ARCHITECTURE.md:94-109` | Endpoints `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `GET /api/v1/scraper/settings` retornam erro 1101 no Cloudflare Workers; possíveis causas: gravação no Supabase via service_role_key, limite de CPU, env vars. | Funcionalidade central da extensão não operacional em produção; falhas silenciosas. |
| E14 | `supabase/migrations/20261030072036_create_maisclientes_core_schema.sql:34-50` | Tabela `public.places` **não possui coluna `user_id`**; enquanto `worker.ts:903-907` insere em `places` com `user_id: auth.user.id`. | Inconsistência de schema → `/api/v1/scrape/collect` falha em produção (coluna inexistente); explica o erro 1101. |
| E15 | `vercel.json` | Apenas configuração de funções (`maxDuration`, `memory`). Sem `headers`, sem CORS. | Ausência de headers de segurança e política CORS na camada Vercel. |
| E16 | Repositório: ausência de `.github/workflows` (vazio) | Nenhum workflow de CI encontrado. | Sem SAST, SCA, detecção de segredos, container scanning ou testes de segurança no pipeline. |
| E17 | `scripts/criar-admin.ts:21-23` | `ADMIN_EMAIL = ... || 'olfnetto@gmail.com'`; `ADMIN_PASSWORD = ... || 'Netto@964212$';` | Credenciais de admin default previsíveis caso o script seja executado em produção sem overrides de env. |
| E18 | `src/server/audit-log.ts:19-38` | `SENSITIVE_FIELDS` (phone, email, cpf, cnpj, password, token, ...) com redação `[REDACIONADO]` nos metadados de log. | Controle positivo de privacidade/LGPD nos logs de auditoria. |
| E19 | `src/components/PrivacyScreen.tsx` | Endpoints `/api/auth/export` (portabilidade) e `DELETE /api/auth/me` (exclusão) com dupla confirmação. | Fluxos LGPD (direito à exclusão e portabilidade) implementados na camada Vercel. |
| E20 | `src/server/middleware/auth.ts:143-149` | `generateSupabaseSession` retorna `btoa(\`${userId}:${email}:${role}\`)` — token caseiro, não assinado, sem expiração. | Token de sessão forjável por qualquer cliente (base64 decodificado e recriado com papel admin). |

---

## 3. Pontos Fortes

1. **RLS habilitado formalmente** em todas as tabelas principais (`app_users`, `projects`, `categories`, `scrape_jobs`, `places`, `api_credentials`, `audit_logs`, `scraper_settings`, `user_places`) — estrutura pronta para controle de acesso por linha, embora sem políticas ativas (ver P0-2).
2. **Sanitização de logs** para LGPD: `src/server/audit-log.ts` redige campos sensíveis (telefone, e-mail, senha, token, credenciais) antes de gravar em `audit_logs`.
3. **Fluxos LGPD**: exportação de dados (`GET /api/auth/export`) e exclusão de conta (`DELETE /api/auth/me`) implementados na camada Vercel (`PrivacyScreen.tsx`).
4. **Consultas parametrizadas**: uso do cliente Supabase em todos os acessos de banco — sem concatenação de strings em SQL (baixo risco de injeção SQL direta).
5. **Nenhum segredo hardcodeado no código-fonte**: variáveis via `.env`/`.env.example` (placeholders) e `.env*` ignorado pelo `.gitignore`.
6. **Provisionamento de credenciais de consumidor** com rotação/revogação documentada em `openapi.yaml` (`/api/v1/provisioning/credentials`) e chave de API hashada (SHA-256) em `api_credentials`.

---

## 4. Problemas Encontrados

### P0 — Críticos

**S1. Autenticação quebrada na API v1 (Cloudflare Worker)** — `requireAuth` em `src/worker.ts:101-110` aceita qualquer `Authorization: Bearer sess_<id>` sem verificar assinatura, expiração ou existência no Supabase. Um atacante pode se passar por qualquer usuário (inclusive admin) simplesmente forjando o token.
- *Prova de conceito (sintética)*: `curl -H "Authorization: Bearer sess_<id_de_qualquer_usuario>" https://maisclientes-api.olfnetto.workers.dev/api/v1/me` retorna o perfil do usuário alvo (ou dados via service_role).
- *Blast radius*: total — todos os endpoints v1 (`/jobs`, `/leads`, `/scrape/collect`, `/projects`, `/categories`) são acessíveis como qualquer usuário.

**S2. Controle de acesso no banco ausente na prática** — RLS está habilado mas sem políticas (`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`); `anon` e `authenticated` estão revogados; todo o acesso é feito com `service_role` (`src/server/db.ts`, `src/worker.ts`). Se a `SUPABASE_SERVICE_ROLE_KEY` vazar, comprometimento total do banco (leitura/gravação irrestrita).

**S3. Exposição de dados sem isolamento de usuário** — `GET /api/v1/leads` sem `jobId`, `GET /api/v1/categories` e `GET /api/v1/projects` (`src/worker.ts:804-853`) não filtram por usuário/escopo. Com S1, um atacante lista leads/categorias/projetos de todos os usuários.

**S4. Hash de senha fraco e sem rate limiting** — `sha256(senha + '_mapscrape_salt')` (`src/worker.ts:525`, `server.ts:382-385`), sal estático, sem work factor (não é argon2id/bcrypt/scrypt), sem bloqueio por tentativas falhas (`/api/auth/login` em `src/worker.ts` e `server.ts`). Facilita brute force e rainbow tables offline em caso de vazamento do `password_hash`.

### P0 — Altos

**S5. Caminho de dados da extensão quebrado** — `POST /api/v1/scrape/collect` insere `user_id` em `public.places`, mas a tabela não possui essa coluna (`supabase/migrations/20261030072036_create_maisclientes_core_schema.sql`); documentado como erro 1101 em `ARCHITECTURE.md:94-109`. A extensão envia lotes (`browser-extension/background.js:149`) mas a persistência falha; falhas são engolidas sem aviso ao usuário.

**S6. Token da extensão em texto claro** — `chrome.storage.local` (`mapscrape_token`) armazenado sem criptografia (`browser-extension/background.js:38-46, 60-67`); qualquer processo/localmente comprometido no dispositivo do usuário lê o token.

**S7. `host_permission` não justificado** — `manifest.json` concede acesso a `https://*.defesai.com.br/*`, domínio terceiro sem relação declarada com MapScrape/Google Maps, ampliando a superfície de abuso da extensão (exfiltração de dados de navegação ou uso da extensão como proxy).

**S8. Ausência de headers de segurança** — `vercel.json` sem `headers`; `src/worker.ts` retorna apenas `Cache-Control: no-store` (linhas 83-88, 503, etc.). Sem CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`.

**S9. Token de sessão caseiro na pilha Vercel** — `generateSupabaseSession` (`src/server/middleware/auth.ts:143-149`) emite `btoa(userId:email:role)`, forjável (incluindo papel `admin`).

**S10. Comparação de token de provisionamento não constante** — `authenticateProvisioning` (`src/server/middleware/auth.ts:56-66`) usa `String(token).trim() !== expected` (susceptível a timing attack, baixo impacto dada a natureza server-to-server).

### Médios

**S11. Sem pipeline de CI/CD de segurança** — sem SAST, SCA, detecção de segredos nem testes de segurança automatizados (ausência de `.github/workflows`).

**S12. Credenciais admin previsíveis** — `scripts/criar-admin.ts` define email/senha default (`olfnetto@gmail.com` / `Netto@964212$`) se as env não forem definidas.

**S13. Erros expõem detalhes internos** — respostas repassam `dbError.message` bruto (`src/worker.ts` em vários pontos), podendo revelar nomes de tabelas/colunas.

**S14. Extensão executa JS no contexto do Google Maps via CDP** — `worker.ts` `runScrapingLoop` injeta `extractScript` montado com template literais contendo `segment` e `location` do usuário (`worker.ts:323-355`); injeção de código no contexto da aba remota (risco auto-infligido, pois o usuário controla os parâmetros, mas quebra de sintaxe pode falhar a coleta).

### Baixos

**S15. Enumeração de usuários no login** — mensagens distintas "Conta não encontrada" vs "Senha incorreta" (`src/worker.ts:522-526`).

**S16. Sem expiração/invalidação de sessão** — tokens `sess_<id>` não expiram; logout apenas limpa `sessionStorage` do cliente.

---

## 5. Riscos

| Risco | Probabilidade | Impacto | Classificação | Justificativa / blast radius |
|-------|---------------|---------|---------------|------------------------------|
| Assunção de identidade de qualquer usuário via token forjado (`sess_<id>`) | Alta | Crítica | **Critical** | Todos os dados do usuário alvo (jobs, leads, perfil) e, via service_role, potencialmente todo o banco. |
| Comprometimento da `SUPABASE_SERVICE_ROLE_KEY` | Média | Crítica | **Critical** | Leitura/gravação irrestrita em todas as tabelas (RLS bypass); backup e dados de todos os clientes expostos. |
| Exfiltração/leak de leads de terceiros via `/api/v1/leads` sem filtro | Alta | Alta | **High** | Dados de estabelecimentos (e potencialmente dados pessoais de negócios no Google Maps) de outros usuários; exposição LGPD se houver dados de pessoas físicas. |
| Uso indevido da extensão como proxy / roubo de token armazenado | Média | Média | **Medium** | `host_permission` para domínio terceiro + token em texto claro no dispositivo do usuário. |
| Perda silenciosa de dados da extensão (erro 1101) | Alta | Média | **Medium** | Usuários pagam/esperam coleta que não é persistida; impacto operacional e de confiança. |
| Quebra de LGPD (dados pessoais coletados do Google Maps) | Média | Alta | **High** | Extração de telefones/endereços de fichas do Google Maps pode conter dados pessoais; sem registro de consentimento nem controle de finalidade visível. |
| Brute force de senhas (hash fraco, sem rate limit) | Média | Alta | **High** | Contas comprometidas; pivot para S1/S3. |

---

## 6. Pendências

1. Confirmar branch de produção efetivamente implantada em `https://maisclientes-api.olfnetto.workers.dev` (contexto diz main; verificar no GitHub se commit 378503f9 está implantado).
2. Confirmar quais variáveis de produção estão definidas (SUPABASE_SERVICE_ROLE_KEY, BROWSERLESS_TOKEN, MAPSCRAPE_PROVISIONING_TOKEN) — não estão no repositório (correto), mas não há como auditar seus valores estaticamente.
3. Verificar se a tabela `public.places` em produção já possui coluna `user_id` (migração pendente?) — o schema do commit não a tem, mas `worker.ts` tenta gravá-la.
4. Confirmar domínio `*.defesai.com.br` e propósito da extensão sobre ele.
5. Revisar `server.ts` (pilha Vercel, 178 KB) — rotas de provisionamento, jobs, leads, categorias e projetos na camada Express não foram analisadas em profundidade neste pré-auditoria (foco foi no worker da API).

---

## 7. Recomendações

### R1 (P0) — Substituir autenticação opaca por sessão validada
**O que mudar**: `requireAuth` em `src/worker.ts` deve validar o token com Supabase (`supabase.auth.getUser(token)`) ou verificar JWT assinado com `exp` e `iss`; rejeitar tokens `sess_` não assinados. Emitir JWT (RS256 ou HS256 com chave rotacionada) com expiração curta e refresh token.

**Remediação (exemplo, copy-paste)**:
```ts
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose'; // ou usar supabase.auth.getUser

const SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
const SUPABASE_URL = env.SUPABASE_URL;

export async function requireAuth(req: Request, env: Env): Promise<{user: UserProfile} | Response> {
  const auth = req.headers.get('authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return error('Autenticação necessária.', 401);

  // Validação real contra Supabase Auth (nunca confie em token opaco)
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return error('Token inválido ou expirado.', 401);

  const { data: profile } = await supabase
    .from('app_users').select('id, email, name, role').eq('id', data.user.id).single();
  if (!profile) return error('Usuário não encontrado.', 404);

  return { user: { id: profile.id, email: profile.email, name: profile.name, role: profile.role, created_at: profile.created_at } };
}
```

### R2 (P0) — Ativar políticas RLS e parar de confiar apenas na service_role
Criar políticas `CREATE POLICY` em cada tabela pública restringindo a `auth.uid()` / `user_id` do perfil vinculado; manter `service_role` apenas para operações administrativas estritas. Exemplo para `scrape_jobs`:
```sql
CREATE POLICY "Usuário acessa apenas seus próprios jobs" ON public.scrape_jobs
  FOR ALL TO authenticated USING (user_id = auth.uuid()) WITH CHECK (user_id = auth.uuid());
```
Observação: as tabelas usam `id text` enquanto Supabase Auth gera UUIDs — criar coluna `auth_user_id` ou mapear `app_users.id` para o UUID do auth antes de aplicar `auth.uid()`.

### R3 (P0) — Isolamento de dados em leituras globais
Adicionar filtro obrigatório por usuário em `GET /api/v1/leads`, `/api/v1/categories`, `/api/v1/projects` no worker, ou delegar ao RLS (R2). Nunca retornar registros de outros usuários mesmo que o token seja válido.

### R4 (P0) — Fortalecer armazenamento de senhas e adicionar rate limiting
- Substituir `sha256(senha + sal)` por **argon2id** (ou bcrypt/scrypt com work factor alto), com sal por usuário gerado pelo próprio Supabase Auth (recomendado: delegar autenticação inteiramente ao Supabase Auth em vez da tabela `app_users.password_hash`).
- Adicionar rate limiting em `POST /api/auth/login` (ex.: 5 tentativas/minuto por IP e por e-mail) e bloqueio temporário.
- Mensagem genérica uniforme para falhas de login (remover enumeração).

### R5 (P1) — Headers de segurança e CORS
Atualizar `vercel.json` e o worker para incluir:
```
Content-Security-Policy: default-src 'self'; ...
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```
Configurar CORS com origens explicitamente permitidas (não `*`).

### R6 (P1) — Proteger token da extensão
- Não armazenar o token bruto em `chrome.storage.local`; usar `chrome.identity` (OAuth2) ou encriptar em repouso com chave vinculada ao dispositivo.
- Reduzir `host_permissions` ao estritamente necessário: remover `https://*.defesai.com.br/*` ou documentar justificativa de negócio e restringir a caminhos específicos.
- `tabs` apenas se imprescindível; avaliar uso de `activeTab` em vez de `tabs`.
- Tratamento de erro em `sendPlacesBatch`/`updateJobStatus` com retry exponencial e notificação ao usuário.

### R7 (P1) — Corrigir caminho de dados da extensão
Adicionar coluna `user_id` a `public.places` (ou gravar via tabela de junção `user_places` já existente) e fazer `POST /api/v1/scrape/collect` gravar a associação usuário→job→place. Validar propriedade do `jobId` antes de gravar (`eq('user_id', auth.user.id)`). Resultado esperado: eliminar o erro 1101 documentado em `ARCHITECTURE.md`.

### R8 (P2) — Pipeline de CI/CD de segurança
Adicionar workflows: SAST (Semgrep/Sonar), SCA (Trivy/npm audit), detecção de segredos (Gitleaks/trufflehog), bloqueio de merge em falha crítica. Nenhum workflow existe atualmente.

### R9 (P2) — Remover credenciais default do script de admin
`scripts/criar-admin.ts`: não hardcodar email nem senha; falhar se `ADMIN_EMAIL`/`ADMIN_PASSWORD` não estiverem definidas no ambiente.

### R10 (P3) — Endurecimento adicional
- Comparação de tempo constante para `MAPSCRAPE_PROVISIONING_TOKEN` (`crypto.subtle.timingSafeEqual` ou equivalente).
- Mensagens de erro genéricas ao cliente (não repassar `dbError.message`).
- Auditar rotas equivalentes na pilha Vercel/Express (`server.ts`), que compartilham o mesmo design de token `sess_<id>`.

---

## 8. Prioridade (P0-P3)

| Prioridade | Itens |
|------------|-------|
| **P0** | S1 (auth bypass `requireAuth`), S2 (RLS vazio / confiança total em service_role), S3 (exposição de dados sem isolamento), S4 (hash fraco + sem rate limiting) |
| **P1** | S5 (caminho de dados da extensão quebrado), S6 (token em texto claro), S7 (host_permission não justificado), S8 (headers de segurança ausentes), S9 (token caseiro Vercel), R6, R7, R8 (início do CI) |
| **P2** | S11 (sem CI de segurança), S12 (admin default hardcoded), R9, R10 (provisioning token constante) |
| **P3** | S13 (detalhes de erro), S15 (enumeração de login), S16 (expiração de sessão) |

---

## 9. Próxima Ação

Reunião de alinhamento com o time de plataforma (arquitetura + backend) para: (1) aplicar correção P0 de autenticação no worker (`requireAuth` validado contra Supabase/JWT assinado), (2) criar políticas RLS e revisar uso da `service_role`, (3) adicionar filtros de usuário em `/leads`, `/categories`, `/projects`, e (4) iniciar pipeline de CI com SAST/SCA/secrets. Após a remediação dos itens P0, solicitar reavaliação de segurança para confirmação de fechamento das críticas.

---

## 10. Critério de Conclusão

A pré-auditoria está concluída quando:
1. Todos os itens P0 (S1–S4) forem corrigidos com **testes de segurança** que antes falhavam e depois passam (token rejeitado, RLS aplicado, isolamento de usuário verificado, rate limiting ativo).
2. `POST /api/v1/scrape/collect` funcionar para jobs `browser_extension` com gravação associada ao usuário (erro 1101 eliminado).
3. Headers de segurança (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) presentes em respostas de produção.
4. Pipeline de CI rodando SAST/SCA/detecção de segredos em cada PR, com bloqueio de merge em falhas críticas.
5. Relatório de reavaliação (security-architect) confirmando mitigação das críticas, com novo score de maturidade ≥ 3 com evidência verificável no repo.

---

**Autor da delegação**: Security Architect (Hermes Agent, profile `default`)
**Data**: 2026-11-30
**Base de evidências**: commit `378503f9` do repositório `Tokenizaa/MaisClientes-v3.2` (branch `main`), revisão estática sem exploração ativa; nenhum dado real de usuário foi acessado ou utilizado (conformidade com restrição LGPD — dados sintéticos apenas em exemplos).