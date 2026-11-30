# Pré-Auditoria DevOps/Infra — PRJ-226 MaisClientes v3.2 / MapScrape

**Projeto**: PRJ-226 «MaisClientes v3.2 / MapScrape» (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Repositório**: https://github.com/Tokenizaa/MaisClientes-v3.2
**Branch auditado**: main (confirmado via GitHub — único branch local, além de remotes/origin/HEAD → origin/main)
**Commit auditado**: 378503f9 — `docs(scraper): document browser reconnect and recovery boundary` (13/11/2026, 36 commits no branch)
**App**: https://maisclientes-v2.vercel.app/ | **API**: https://maisclientes-api.olfnetto.workers.dev (Worker v18672b8a)
**Especialista**: devops-automator (Agency Agents — divisão engineering, DevOps/infra)
**Domínio da delegação**: CI/CD, wrangler (Cloudflare Workers/Durable Objects), Vercel Functions/deploy, variáveis de ambiente e secrets, ambientes de deploy, pipelines de implantação.
**Restrição LGPD**: apenas dados sintéticos em qualquer demonstração; nenhuma dado real coletado nesta avaliação.
**Artefato analisado**: clone do repositório no commit 378503f9 (`/home/lg/.hermes/cache/scratch/maisclientes`), leitura direta de arquivos do commit.

---

## 1. Maturidade (0-5): 1

**Maturidade 1/5 — Configuração de infraestrutura presente, mas deploy 100% manual e sem automação.**

Critério aplicado (especialista devops-automator): maturidade 4 ou 5 exige evidência verificável (arquivos e trechos de código do repo/commit 378503f9). O commit contém arquivos de configuração estática (`wrangler.toml`, `vercel.json`) mas não há:

- nenhum diretório `.github/workflows` (ou Jenkinsfile, GitLab CI, Azure Pipelines, CircleCI);
- nenhum script de CI acionado por push/PR;
- nenhum pipeline de deploy de produção ou staging;
- nenhum teste ou lint executado automaticamente;
- nenhum rollback automatizado, nenhuma estratégia blue-green/canary;
- nenhum monitoramento ou alerting como código.

Logo, não há evidência que suporte maturidade ≥ 2 em CI/CD/implantação automatizada. A implantação atual é manual (`wrangler deploy` executado localmente, registrado em `ARCHITECTURE.md`) e o estado de produção não é reproduzível a partir do repositório.

---

## 2. Evidências

Todos os caminhos e trechos referem-se ao commit `378503f9` do branch `main`.

### 2.1 Ausência de CI/CD (prova negativa)
Execução de `find` sobre o clone do commit 378503f9 retornou zero resultados para `.github`, `*workflow*`, `Jenkinsfile`, `.gitlab-ci.yml`, `circle.yml`, `azure-pipelines.yml`. Não existe diretório `.github` na raiz do repositório.

### 2.2 Cloudflare Workers — wrangler.toml (raiz)
`/home/lg/.hermes/cache/scratch/maisclientes/wrangler.toml`:

```toml
name = "maisclientes-api"
main = "src/worker.ts"
compatibility_date = "2026-11-10"
compatibility_flags = ["nodejs_compat"]

[vars]
APP_NAME = "maisclientes"

[[durable_objects.bindings]]
name = "SESSION_PROXY"
class_name = "ScraperSession"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["ScraperSession"]

[env.production]
name = "maisclientes-api"
compatibility_date = "2026-11-10"

[env.production.vars]
APP_NAME = "maisclientes"

[[env.production.durable_objects.bindings]]
name = "SESSION_PROXY"
class_name = "ScraperSession"

[[env.production.migrations]]
tag = "v1"
new_sqlite_classes = ["ScraperSession"]
```

Observações: apenas `APP_NAME` em `[vars]` (segretos não armazenados no código — correto); `[env.production]` existe mas é espelho do ambiente padrão (sem variáveis de produção diferenciadas); `compatibility_date` estático; nenhuma configuração de deploy, preview, rollback ou ambiente de staging.

### 2.3 Cloudflare Browser Service — wrangler.toml (worker separado)
`/home/lg/.hermes/cache/scratch/maisclientes/cloudflare-browser-service/wrangler.toml`:

```toml
name = "nettos-browser-service"
main = "src/index.ts"
compatibility_date = "2026-11-04"
compatibility_flags = ["nodejs_compat"]
workers_dev = true

[[durable_objects.bindings]]
name = "SESSION_PROXY"
class_name = "BrowserSessionProxy"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["BrowserSessionProxy"]

[assets]
directory = "../dist"
binding = "ASSETS"

[vars]
BROWSER_RUN_API_BASE = "https://api.cloudflare.com/client/v4"
DEFAULT_SESSION_TTL_MS = "600000"
MAX_SESSION_TTL_MS = "1200000"

# Configure secrets before deployment:
# wrangler secret put CLOUDFLARE_ACCOUNT_ID
# wrangler secret put CLOUDFLARE_API_TOKEN
# wrangler secret put BROWSER_SERVICE_API_KEYS
```

Observações: secrets declarados apenas como comentários de instrução (`wrangler secret put` fora do código); `workers_dev = true`; serve assets do `../dist`; sem ambiente de produção configurado no arquivo.

### 2.4 Vercel Functions — vercel.json
`/home/lg/.hermes/cache/scratch/maisclientes/vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "functions": {
    "api/[...path].ts": {
      "maxDuration": 300,
      "memory": 1024
    },
    "api/v1/[...path].ts": {
      "maxDuration": 300,
      "memory": 1024
    }
  }
}
```

Observações: apenas configuração de timeout (300s) e memória (1024 MB) das funções serverless; sem `build`, `env`, `rewrites`, `redirects`, nem definição de ambientes (preview/production) no arquivo.

### 2.5 Vercel API handlers (delegam para Express app compartilhada)
`api/[...path].ts`:
```ts
import vercelHandler from '../src/server/vercelHandler.js'
export default vercelHandler
```
`api/v1/[...path].ts` idêntico (aponta para `../../src/server/vercelHandler.js`).

### 2.6 package.json — scripts (sem CI, sem deploy)
`/home/lg/.hermes/cache/scratch/maisclientes/package.json` (trecho):

```json
{
  "name": "react-example",
  "version": "0.0.0",
  "scripts": {
    "dev": "tsx dev-server.ts",
    "start": "tsx dev-server.ts",
    "build": "vite build",
    "gcp-build": "npm run build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit",
    "test": "node --import tsx --test src/server/scraper/normalizer.test.ts src/shared/scrape-progress.test.ts src/server/web-intelligence.test.ts",
    "test:e2e": "node tests/commercial_e2e.test.mjs"
  }
}
```

Observações: não há script `deploy`, `ci` ou `test:ci`; `lint` e `test` existem mas não são executados por qualquer pipeline; `test:e2e` requer `E2E_BASE_URL`, `E2E_EMAIL`, `E2E_PASSWORD` e `E2E_ALLOW_DESTRUCTIVE_TESTS=true`. `name = "react-example"` é resíduo do template de origem.

### 2.7 Secrets e .gitignore
`.env.example` (apenas placeholders, nenhum valor real):
```
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
CLOUDFLARE_API_TOKEN="your-api-token"
BROWSERLESS_TOKEN="your-browserless-api-token"
...
```
`.gitignore`:
```
node_modules/
build/
dist/
coverage/
.DS_Store
*.log
.env*
!.env.example
.data/
```
→ Boa prática: nenhum `.env` real é commitado; `.env.example` mantido como referência.

### 2.8 Worker principal — src/worker.ts (trechos relevantes)
`/home/lg/.hermes/cache/scratch/maisclientes/src/worker.ts`:
- Linhas 8-16: interface `Env` exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`; opcionais `BROWSERLESS_TOKEN`, `BROWSER_SERVICE_URL`, `MAPSCRAPE_API_KEY`.
- Linha 213: `wss://production-sfo.browserless.io?token=${encodeURIComponent(token)}` (conexão hardcoded ao Browserless SFO quando há token).
- Linhas 657-731: criação de job dispara Durable Object `ScraperSession` e aguarda conclusão com polling de 5s (até 60 ciclos = 5min) dentro da própria requisição HTTP — risco de timeout de função serverless.
- Linhas 856-866: endpoint `/api/v1/scraper/settings` expõe se `BROWSERLESS_TOKEN` está configurado.

### 2.9 Testes E2E — tests/commercial_e2e.test.mjs
- Exige `E2E_BASE_URL`, `E2E_EMAIL`, `E2E_PASSWORD` e lança erro se `E2E_ALLOW_DESTRUCTIVE_TESTS !== 'true'` (linhas 9-14). Suíte de 12 testes Playwright contra a URL da aplicação. Não há integração com pipeline.

### 2.10 Scripts de operações
- `scripts/criar-admin.ts` (linhas 21-23): credenciais fixas em código — `ADMIN_EMAIL = 'olfnetto@gmail.com'`, `ADMIN_PASSWORD = 'Netto@964212$'`, `ADMIN_NAME = 'Administrador Geral'`.
- `scripts/provision-consumer.mjs`: provisiona `MAPSCRAPE_API_KEY` via APIs do Vercel (`VERCEL_TOKEN`, `VERCEL_PROJECT_ID`) ou Cloudflare (`wrangler secret put`) — script operacional manual, não pipeline.

### 2.11 ARCHITECTURE.md (evidência de deploy manual)
- "wrangler deploy (worker) ✅ Passou" — deploy efetuado manualmente.
- Worker produzido: `https://maisclientes-api.olfnetto.workers.dev` (versão `18672b8a`).
- Endpoints `POST /api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `GET /api/v1/scraper/settings` retornam erro 1101 no runtime do Cloudflare Workers (limitação conhecida documentada).
- DNS CNAME pendente para `cdp.maisclientes.defesai.com.br` (túnel cloudflared).

---

## 3. Pontos fortes

1. **Nenhum segredo real no repositório**: `.env*` é ignorado pelo `.gitignore` (exceto `.env.example`) e `.env.example` contém apenas placeholders (`your-project-id`, `your-api-token`, etc.).
2. **wrangler.toml não armazena secrets em `[vars]`**: apenas `APP_NAME`; credenciais (`BROWSERLESS_TOKEN`, `SUPABASE_*`, `CLOUDFLARE_*`) devem ser injetadas via `wrangler secret put` (fora do código).
3. **Separação de ambiente no Worker**: `[env.production]` definido no `wrangler.toml` (embora espelho do padrão, permite segmentação futura).
4. **Durable Objects com migração versionada**: `migrations` com `tag = "v1"` e `new_sqlite_classes` (tanto no worker raiz quanto no `cloudflare-browser-service`).
5. **Funções serverless com timeout adequado ao scraping**: `vercel.json` define `maxDuration: 300` e `memory: 1024` para `api/[...path].ts` e `api/v1/[...path].ts`.
6. **E2E suíte guardada por variáveis de ambiente**: não executa acidentalmente (exige `E2E_ALLOW_DESTRUCTIVE_TESTS=true`).
7. **Deploy documentado com versão do Worker**: `ARCHITECTURE.md` registra `wrangler deploy` executado e versão `18672b8a` do Worker publicado.
8. **Health check público**: `GET /api/v1/health` verifica conectividade com Supabase (base para monitoramento futuro).

---

## 4. Problemas encontrados

| # | Problema | Local / evidência | Severidade |
|---|----------|-------------------|------------|
| P0-1 | **Zero CI/CD**: ausência total de `.github/workflows` (ou qualquer CI) | `find` no clone do commit 378503f9 sem resultados | Crítico |
| P0-2 | **Deploy 100% manual**: `wrangler deploy` executado localmente, sem pipeline | `ARCHITECTURE.md`; ausência de scripts de deploy | Crítico |
| P0-3 | **Nenhum ambiente de deploy configurado**: sem staging, sem promotion de produção, sem gates | `wrangler.toml` (espelho), `vercel.json` (sem env) | Crítico |
| P0-4 | **Sem rollback automatizado**: reversão de versão do Worker/Vercel não é parte de nenhum processo | Nenhum arquivo de rollback | Crítico |
| P1-1 | **Testes e lint não rodados automaticamente**: `npm test`, `npm run lint` existem no `package.json` mas não há CI que os execute | `package.json` scripts | Alto |
| P1-2 | **Credenciais fixas em script de setup**: `scripts/criar-admin.ts` default `ADMIN_PASSWORD='Netto@964212$'` / `ADMIN_EMAIL='olfnetto@gmail.com'` | `scripts/criar-admin.ts` linhas 21-23 | Alto |
| P1-3 | **E2E destrutivo com credenciais**: cria/exclui oportunidades; exige flag, mas credenciais/defaults via variáveis de ambiente não são protegidas por pipeline | `tests/commercial_e2e.test.mjs` linhas 4-14 | Alto |
| P2-1 | **Produção sem evidência de configuração de secrets**: não há como verificar do repo se `BROWSERLESS_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_API_TOKEN` estão configurados no Worker/Vercel em produção | ausência de evidência de `wrangler secret` / Vercel env | Médio |
| P2-2 | **Timeout de função serverless**: polling de até 5 min dentro da requisição HTTP do Worker para aguardar scraping via Durable Object | `src/worker.ts` linhas 687-711 | Médio |
| P2-3 | **Erros 1101 conhecidos em produção**: `/api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id`, `GET /api/v1/scraper/settings` quebrados no Workers runtime | `ARCHITECTURE.md` linhas 94-109 | Médio |
| P2-4 | **DNS pendente**: CNAME `cdp.maisclientes.defesai.com.br` → túnel cloudflared não configurado | `ARCHITECTURE.md` + commit `f7875f60` | Médio |
| P3-1 | **Compatibilidade estática**: `compatibility_date = "2026-11-10"` sem renovação automatizada | `wrangler.toml` | Baixo |
| P3-2 | **Metadados do pacote desatualizados**: `name: "react-example"` (resíduo do template) | `package.json` linha 2 | Baixo |
| P3-3 | **Sem varredura de dependências/secrets**: nenhum `npm audit`, Dependabot, gitleaks/trufflehog configurado | ausência de arquivos de segurança | Baixo |

---

## 5. Riscos

- **P0 — Indisponibilidade prolongada em produção**: deploy manual sem rollback; qualquer regressão no `wrangler deploy` ou push no Vercel demora a ser revertida (sem automação, sem health check gate).
- **P0 — Secrets fora de controle/auditoria**: credenciais de produção injetadas fora do repositório sem evidência de rotação, backup ou revisão; perda de acesso ao token do Worker ou do Vercel bloqueia deplops.
- **P1 — Alterações sem gate de qualidade**: push direto em `main` sem CI que valide lint/testes/build; risco de merge de código que não compila ou quebra testes.
- **P1 — Vazamento de credenciais**: senha e email fixos em `scripts/criar-admin.ts` (commitado); se o script for executado em ambiente errado, cria admin com senha previsível.
- **P2 — Detecção tardia de falhas**: sem monitoramento/alerting da API (`maisclientes-api.olfnetto.workers.dev`) nem do frontend Vercel; indisponibilidade só é percebida por usuários.
- **P2 — Migração Durable Object sem reversão documentada**: migrations `v1` aplicadas sem estratégia de rollback de schema.
- **P3 — Nome do pacote e metadados inconsistentes** ("react-example") geram confusão em artefatos de build/implantção.

---

## 6. Pendências

1. Criar pipeline de CI (GitHub Actions recomendado) que rode `lint` (`tsc --noEmit`), `test` e `build` (`vite build`) em todo push e PR para `main`.
2. Criar pipeline de CD de produção com aprovação manual: `wrangler deploy --env production` e `vercel --prod`, com health check (`GET /api/v1/health`) como gate.
3. Implementar rollback automatizado (reversão de versão do Worker Cloudflare e rollback de implantação Vercel) acionado por falha de health check.
4. Configurar secrets de produção fora do código: `wrangler secret put` (BROWSERLESS_TOKEN, SUPABASE_SERVICE_ROLE_KEY, CLOUDFLARE_API_TOKEN, etc.) no Worker; variáveis de ambiente sensíveis no projeto Vercel.
5. Separar ambientes de deploy (staging/produção) no Vercel e no wrangler (`[env.production]` diferenciado).
6. Remover credenciais fixas de `scripts/criar-admin.ts`; tornar email/senha obrigatórios via variáveis de ambiente.
7. Configurar monitoramento e alerta do endpoint de health check e dos erros do Worker.
8. Documentar runbook de deploy, rollback e resposta a incidentes.
9. Corrigir ou mitigar os erros 1101 documentados em `ARCHITECTURE.md` antes de colocar pipeline em produção.
10. Adicionar varredura de dependências (`npm audit --audit-level high`) e varredura de secrets (gitleaks/trufflehog ou Dependabot secrets scanning).

---

## 7. Recomendações (padrão DevOps Automator)

1. **CI pipeline (`.github/workflows/ci.yml`)**: checkout → setup Node/bun → `npm ci` → `npm run lint` → `npm run test` → `npm run build`; rodar em push/PR para `main` e branches de release.
2. **CD pipeline (`.github/workflows/cd.yml`)**: deploy em staging a cada merge em `main`; deploy em produção com aprovação manual (`environment: production`); health check como passo de validação; rollback automático se o health check falhar.
3. **Segurança no pipeline**: `npm audit --audit-level high` (falha em nível crítico/alto), Dependabot para atualizações de dependência, varredura de secrets (gitleaks/trufflehog) como passo de CI — confirmar que `.env` nunca é commitado (`.gitignore` já o impede).
4. **Secrets management**: rotacionar `BROWSERLESS_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_API_TOKEN` e `MAPSCRAPE_API_KEY`; armazenar exclusivamente em Vercel Project Environment Variables e `wrangler secret`; nunca em `.env` commitado nem em scripts.
5. **Ambientes**: definir `preview` e `production` no Vercel; no wrangler, diferenciar `[env.production]` de variáveis padrão (ex. URLs de Supabase diferentes por ambiente).
6. **Observabilidade**: monitorar `GET /api/v1/health` (uptime + latência) com alerta; coletar erros do Cloudflare Workers (Logpush/Logpull ou Workers Analytics) e alertar em taxa de erro > 5%.
7. **Rollback testado**: procedimento documentado e executado em teste (reverter `wrangler deploy` via `wrangler versions rollback` ou equivalente; Vercel instant rollback).
8. **Padronizar `package.json`**: renomear de `react-example` para `maisclientes` ou `@nettoscorp/mapscrape`, adicionar scripts `ci` e `deploy` documentados.
9. **Durable Objects**: documentar estratégia de migração reversa para `v1` e futuras versões.
10. **Correções funcionais prévias ao CD**: resolver erro 1101 em `/api/v1/scrape/collect`, `PATCH /api/v1/jobs/:id` e `GET /api/v1/scraper/settings` (documentado em `ARCHITECTURE.md`) antes de automatizar deploys.

---

## 8. Prioridade (P0-P3)

- **P0**: Ausência de CI/CD e deploy manual de produção (implantação não reproduzível, sem rollback, sem gate de qualidade).
- **P0**: Secrets de produção sem evidência de configuração, rotação ou gerenciamento a partir do repositório.
- **P1**: Credenciais fixas em `scripts/criar-admin.ts`.
- **P1**: Testes/lint/build não executados automaticamente (sem gate de qualidade em PRs).
- **P2**: Sem monitoramento/alerting da API e do Worker Cloudflare.
- **P2**: Estratégia de migração reversa de Durable Objects não documentada; erros 1101 conhecidos em produção.
- **P3**: `package.json` name desatualizado (`react-example`); `compatibility_date` estático no `wrangler.toml`.

---

## 9. Próxima ação

Implantar o pipeline mínimo de CI no GitHub Actions (`.github/workflows/ci.yml`) que execute `lint`, `test` e `build` em todo push/PR para `main`, e configurar os secrets de produção (Vercel Environment Variables + `wrangler secret put`) antes de habilitar qualquer deploy automatizado. Posteriormente estender com CD de produção com aprovação, health check gate e rollback automatizado.

---

## 10. Critério de conclusão

- [ ] Repositório com `.github/workflows/ci.yml` funcionando: `lint` (`tsc --noEmit`), `test` e `build` verdes em push e PR para `main` (evidência: runs do GitHub Actions).
- [ ] Pipeline de deploy de produção documentado e reproduzível (`.github/workflows/cd.yml` ou equivalente): `wrangler deploy --env production` e/ou `vercel --prod` com aprovação manual.
- [ ] Rollback de produção testado (reversão de versão do Worker Cloudflare e implantação Vercel).
- [ ] Secrets de produção configurados fora do código com comprovante de funcionamento do endpoint `GET /api/v1/health` em produção.
- [ ] Varredura de secrets no histórico do commit 378503f9 limpa (nenhum segredo real em `.env` ou commits).
- [ ] Maturidade reavaliada ≥ 3 com evidências verificáveis (arquivos e trechos de código).

---

**Especialista**: devops-automator — Agency Agents, divisão engineering (DevOps/infra, CI/CD, Cloudflare Workers, Vercel)
**Data da avaliação**: 30/11/2026
**Status**: pré-auditoria concluída — relatório entregue