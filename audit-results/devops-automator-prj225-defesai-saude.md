# DevOps / Infra — Pré-auditoria PRJ-225 «DefesaI Saúde»

**Delegação**: devops-automator (DevOps Automator — infraestrutura, CI/CD, cloud operations)
**Projeto**: PRJ-225 «DefesaI Saúde» (id interno proj-1796009907055; auditoria vinculada aud-1796009907603)
**Repositório**: https://github.com/Tokenizaa/DefesaAi_new
**Branch**: main (confirmado no GitHub)
**Commit auditado**: d1bfd7e1 — `feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters, gateway manager, webhook normalization, and config updates`
**URL do app informada**: https://saude.defesai.com.br/
**Linguagem**: TypeScript
**Plataforma**: Cloudflare Workers (wrangler) — na prática, app híbrido Node.js/Express + React (Vite)
**Restrição LGPD**: apenas dados sintéticos; nenhum dado real de saúde ou pagamento
**Nota de domínio**: apesar do nome, o repositório é um payment gateway (PagBank/GGPIXAPI) de defesa de multas de trânsito ("Adeus Multa"), NÃO sistema de saúde.

---

## 1. Maturidade (0-5)

**Maturidade: 2**

Justificativa: o repositório dispõe de configuração de infraestrutura como código (wrangler.json), exemplo de variáveis de ambiente (.env.example) e procedimento de deploy documentado (CLOUDFLARE.md), mas o deploy é 100% manual (`npm run build && wrangler deploy` executado localmente), não há pipeline de CI/CD, não há testes automatizados, não há ambientes de staging/produção definidos, não há varredura de segurança no pipeline, não há estratégia de rollback e não há monitoramento/alerting configurado via repositório. Conforme a regra de entrega, maturidade 4 ou 5 exigiria evidência verificável de pipeline automatizado, o que não existe no commit d1bfd7e1.

Critério aplicado (DevOps Automator):
- 0 = sem automação; 1 = configuração de deploy presente, execução manual; 2 = configuração IaC + secrets fora do repo + deploy manual documentado (este projeto); 3 = CI/CD + testes + múltiplos ambientes; 4 = + varredura de segurança, deploy zero-downtime, rollback automático, monitoramento; 5 = + auto-cura, otimização de custos, compliance automatizado.

---

## 2. Evidências

Todos os trechos abaixo foram extraídos do commit `d1bfd7e1`, branch `main`, do repositório `https://github.com/Tokenizaa/DefesaAi_new`.

### 2.1 Ausência de CI/CD (não existe)
O repositório não possui diretório `.github` nem qualquer arquivo de workflow.

```
SEM .github
Nenhum workflow de CI encontrado
```

Não há `actions` de build, teste, varredura de segurança ou deploy. O deploy é descrito como procedimento manual em `CLOUDFLARE.md`:

```bash
# 1. Build (gera dist/client e dist/server.cjs)
npm run build
# 2. Deploy
wrangler deploy
```

### 2.2 wrangler.json (raiz) — configuração de deploy do Worker

Caminho: `wrangler.json`

```json
{
  "compatibility_date": "2026-07-27",
  "main": "index.mjs",
  "assets": {
    "binding": "ASSETS",
    "directory": "dist"
  },
  "name": "tokenizaa-defesa-f-cil",
  "compatibility_flags": ["nodejs_compat"],
  "no_bundle": true,
  "workers_dev": true,
  "routes": [
    { "pattern": "multa.emprestamais.shop/*", "zone_name": "emprestamais.shop" },
    { "pattern": "multa.emprestamais.shop/api/webhooks/pagbank", "zone_name": "emprestamais.shop" },
    { "pattern": "www.multa.emprestamais.shop/api/webhooks/pagbank", "zone_name": "emprestamais.shop" },
    { "pattern": "multa.emprestamais.shop/api/webhooks/ggpix", "zone_name": "emprestamais.shop" },
    { "pattern": "www.multa.emprestamais.shop/api/webhooks/ggpix", "zone_name": "emprestamais.shop" }
  ]
}
```

Observações verificáveis:
- Sem `$schema`.
- `compatibility_date` de 2026-07-27 (~4 meses atrás; Cloudflare recomenda manter atualizado).
- `main` aponta para `index.mjs`, um proxy de 38 linhas (ver 2.3), não para o aplicativo.
- Não há `vars`, não há ambientes (`env.staging` / `env.production`), não há bindings de KV/D1/R2, não há binding de secrets.
- `workers_dev: true` expõe workers.dev por padrão.
- Rotas apontam para a zona `emprestamais.shop`, divergindo da URL do app informada (`saude.defesai.com.br`).

### 2.3 deploy/wrangler.json — config duplicada com desvio (config drift)

Caminho: `deploy/wrangler.json`

```json
{
  "compatibility_date": "2026-07-27",
  "main": "index.mjs",
  "assets": {
    "binding": "ASSETS",
    "directory": "../dist"
  },
  "name": "tokenizaa-defesa-f-cil",
  "compatibility_flags": ["nodejs_compat"],
  "no_bundle": true,
  "workers_dev": true,
  "routes": [
    { "pattern": "multa.emprestamais.shop/*", "zone_name": "emprestamais.shop" },
    { "pattern": "multa.emprestamais.shop/api/webhooks/pagbank", "zone_name": "emprestamais.shop" },
    { "pattern": "www.multa.emprestamais.shop/api/webhooks/pagbank", "zone_name": "emprestamais.shop" }
  ]
}
```

Diferenças vs `wrangler.json`: `assets.directory` é `"../dist"` (caminho relativo diferente) e falta a rota do webhook `ggpix`. Dois arquivos de config concorrentes sem single source of truth.

### 2.4 deploy/index.mjs — entry point do Worker (proxy, não o app)

Caminho: `deploy/index.mjs` (mesmo conteúdo de `index.mjs` na raiz, referenciado por `main` no wrangler.json)

```javascript
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Proxy do 9Router: /_9router/v1/* -> NINEROUTER_UPSTREAM/v1/*
    if (url.pathname.startsWith("/_9router/v1/")) {
      const upstream = new URL(env.NINEROUTER_UPSTREAM);
      // ...
      return new Response(proxyResponse.body, {...});
    }
    return new Response("DefesAI Worker", { status: 200 });
  },
};
```

O Worker implantado via wrangler é apenas um proxy para `NINEROUTER_UPSTREAM`; o aplicativo React/Express real não é servido por este Worker.

### 2.5 package.json — scripts sem CI, sem teste, sem deploy

Caminho: `package.json`

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "build": "vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs",
    "start": "node dist/server.cjs",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit"
  },
  ...
}
```

Observações:
- Nome genérico `react-example`, não identificável como DefesaI/PRJ-225.
- Não há script `test`, `ci`, `deploy` ou `security-scan`.
- O lockfile é `bun.lock` (bun), mas os scripts usam `npm`.

### 2.6 .env.example — exemplos de variáveis/secrets (valores placeholder)

Caminho: `.env.example`

```ini
SUPABASE_PROJECT_ID="your-project-id-here"
SUPABASE_URL="https://your-project-id.supabase.co"
SUPABASE_ANON_KEY="your-anon-key-here"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key-here"
CLOUDFLARE_ACCOUNT_ID="your-account-id-here"
CLOUDFLARE_API_TOKEN="your-api-token-here"
PAGBANK_TOKEN="your-pagbank-token-here"
PAGBANK_ENV="sandbox"
GGPIX_API_KEY="your-ggpix-api-key-here"
ADMIN_TEST_LOGIN="admin-test@example.com"
ADMIN_TEST_PASSWORD="admin-test-password"
E2E_USER="test@example.com"
E2E_PASSWORD="test-password"
E2E_ADMIN_USER="admin@example.com"
E2E_ADMIN_PASSWORD="admin-password"
```

Boa prática: valores são placeholders (não são secrets reais commitados). Risco: credenciais de teste/e2e com senhas fixas estão listadas como defaults, e `SUPABASE_SERVICE_ROLE_KEY` aparece como exemplo (chave de nível administrativo).

### 2.7 .gitignore e .wranglerignore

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
```

`.wranglerignore`:
```
node_modules/
dist/
src/
.git/
.wrangler/
playwright-report/
test-results/
e2e/
*.png
*.jpg
*.svg
*.woff
*.woff2
*.ttf
*.eot
```

Risco verificável: `dist/` está em `.wranglerignore` enquanto `wrangler.json` define `assets.directory: "dist"`. Em `wrangler deploy`, o conteúdo de `dist/` não seria enviado, deixando o binding `ASSETS` vazio — o deploy de assets está quebrado por configuração.

### 2.8 CLOUDFLARE.md — documentação de deploy manual

Caminho: `CLOUDFLARE.md`

> - **Worker de produção:** `tokenizaa-defesa-f-cil`
> - **URL:** https://tokenizaa-defesa-f-cil.olfnetto.workers.dev
> - **Domínio customizado:** https://multa.emprestamais.shop
> - **Build:** Vite + esbuild gerado em `dist/` via `npm run build`
> - Deploy: `npm run build` + `wrangler deploy` (manual, sem CI)
> - **Atenção:** o `CLOUDFLARE_API_TOKEN` do `.env` tem permissão de workers (`workers_scripts:write`) mas **não** de rotas da zona. Se o deploy precisar atualizar rotas, usar o OAuth do wrangler (`wrangler whoami`) ou o dashboard.

Secrets declarados como configurados no worker (nomes, não valores):
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PAGBANK_EMAIL`, `PAGBANK_ENVIRONMENT`, `PAGBANK_TOKEN`, `PAGBANK_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `NINEROUTER_KEY`, `NINEROUTER_UPSTREAM`.

### 2.9 server.ts — leitura de secrets via process.env (Node/Express, não Worker)

Caminho: `server.ts` (linhas 41-44)

```typescript
const getGenAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY not found in environment, fallback to structured legal heuristic models');
    return null;
  }
  return new GoogleGenAI({ apiKey, ... });
};
```

O servidor Express roda na porta 3000 e carrega `.env` via `dotenv.config()`. Não há validação obrigatória de secrets críticos no boot (GEMINI_API_KEY ausente apenas gera warning e fallback silencioso).

### 2.10 Integrações de pagamento (contexto de risco LGPD/pagamento)

Caminhos: `src/server/integrations/pagbank/client.server.ts`, `src/server/integrations/gateway/ggpix-adapter.ts`, `src/server/integrations/gateway/webhook-handler.ts`, `src/server/integrations/gateway/gateway-manager.ts`, `src/server/routes/payments.ts`.

O commit `d1bfd7e1` implementa a camada de gateway de pagamento com adaptadores PagBank e GGPIXAPI, gerenciador de gateway e normalização de webhooks. Variáveis sensíveis envolvidas: `PAGBANK_TOKEN`, `PAGBANK_ENV`, `GGPIX_API_KEY`, `PAYMENT_ACTIVE_GATEWAY`, `PAGBANK_WEBHOOK_SECRET`.

### 2.11 package-lock / lockfile e compatibilidade de tipo

Caminho: `bun.lock` (lockfile do bun presente; package.json sem `bun` como runtime declarado). `tsconfig.json` com `"noEmit": true` e `"skipLibCheck": true`. O lint disponível é apenas `tsc --noEmit`, sem ESLint configurado.

---

## 3. Pontos fortes

1. **Secrets fora do repositório**: nenhum valor real de secret/commit está commitado; `.env*` está no `.gitignore` (exceto `.env.example` com placeholders) e a documentação (`CLOUDFLARE.md`) orienta configurar secrets via `wrangler secret put` ou painel do Cloudflare.
2. **Exemplo de ambiente (.env.example)**: cobre as principais variáveis do projeto (Supabase, Cloudflare, PagBank, GGPIXAPI, NVIDIA, 9Router, Evolution API, Meta), facilitando onboarding local sem expor credenciais reais.
3. **Configuração de infra como arquivo versionado**: `wrangler.json` está versionado e define nome do Worker, bindings de assets, compatibility date/flags e rotas de zona.
4. **Build definido**: `npm run build` gera o bundle via Vite + esbuild (`dist/server.cjs` + `dist/client`), com script de build funcionando.
5. **health check implementado**: `GET /api/health` retorna status, versão e indicação de `geminiConfigured` (server.ts, linhas 237-247).
6. **Log de auditoria em memória**: `auditLogsStore` registra ações com `hashIntegridade` (server.ts), parcialmente atendendo rastreabilidade.
7. **Não há P0/P1 abertos** relatados em `PRODUCTION_BLOCKERS.md` e `PRODUCTION_READINESS_AUDIT.md` declara o sistema "READY" para runtime/tipagem/compilação.

---

## 4. Problemas encontrados

| # | Problema | Local (commit d1bfd7e1) | Severidade |
|---|----------|-------------------------|------------|
| P1 | **Não há pipeline de CI/CD** — ausência total de `.github/workflows`; build, teste e deploy são manuais | raiz do repo (ausência de `.github`) | Alta |
| P2 | **Deploy 100% manual** (`npm run build && wrangler deploy` executado localmente), sem gate de qualidade, sem aprovação, sem triggered deploy | `CLOUDFLARE.md`, `package.json` | Alta |
| P3 | **Sem ambientes de deploy** (staging/produção) no `wrangler.json`; nenhum `env.staging` / `env.production` | `wrangler.json` | Alta |
| P4 | **Config drift entre wrangler configs**: `wrangler.json` vs `deploy/wrangler.json` divergem em `assets.directory` e rotas (falta ggpix) | `wrangler.json`, `deploy/wrangler.json` | Média |
| P5 | **Entry point do Worker não é o app**: `main: "index.mjs"` é um proxy de 38 linhas para `NINEROUTER_UPSTREAM`, não serve o aplicativo React/Express | `wrangler.json`, `index.mjs`, `deploy/index.mjs` | Alta |
| P6 | **`dist/` está no `.wranglerignore` mas `assets.directory` aponta para `dist`**: assets não seriam enviados no `wrangler deploy` | `.wranglerignore`, `wrangler.json` | Média |
| P7 | **Sem script de teste** (`test` ausente) e sem lint/quality gate automatizado; apenas `tsc --noEmit` | `package.json` | Média |
| P8 | **`compatibility_date` desatualizado** (2026-07-27, ~4 meses); Cloudflare recomenda manter dentro de ~30 dias | `wrangler.json` | Baixa |
| P9 | **Divergência de domínio**: rotas do Worker em `emprestamais.shop` vs URL do app informada `saude.defesai.com.br` | `wrangler.json`, contexto do projeto | Média |
| P10 | **worker-dev exposto por padrão** (`workers_dev: true`) sem restrição de ambiente | `wrangler.json` | Baixa |
| P11 | **Credenciais de teste/e2e com senha fixa** listadas como defaults em `.env.example` (`ADMIN_TEST_PASSWORD`, `E2E_PASSWORD`, etc.) | `.env.example` | Baixa |

---

## 5. Riscos (incluindo LGPD/pagamento)

**R1 — Deploy manual sem rollback (Alto)**: sem pipeline, sem versionamento de deploy automatizado e sem `wrangler rollback` planejado, qualquer regressão em produção exige intervenção manual e eleva o MTTR. Afeta diretamente disponibilidade do pagamento (PIX/webhooks).

**R2 — Sem ambiente de staging (Alto)**: alterações vão direto para o Worker de produção (`tokenizaa-defesa-f-cil`) sem validação em ambiente isolado. Risco de quebrar webhooks de pagamento ao vivo (PagBank/GGPIXAPI).

**R3 — Secrets de pagamento fora do versionamento, mas sem rastreamento de rotação (Médio)**: `PAGBANK_TOKEN`, `GGPIX_API_KEY`, `PAGBANK_WEBHOOK_SECRET` são configurados fora do repo (boa prática), mas não há evidência de rotação programada, nem de qual ambiente (sandbox vs produção) está ativo em cada deploy. `PAGBANK_ENV="sandbox"` no `.env.example` pode vazar para produção se copiado indevidamente.

**R4 — LGPD / dados de pagamento (Médio)**: o repo trata dados sensíveis (CPF, CNH, placa, Renavam, pagamento PIX) conforme indicado em `server.ts` (sample case com CPF/CNH reais de exemplo) e `PRODUCTION_BLOCKERS.md`. Apesar da restrição de "dados sintéticos", o sample case insere dados com formato de documento real no armazenamento em memória. Não há evidência de criptografia em repouso, mascaramento automático de campos sensíveis ou política de retenção configurada via infra.

**R5 — Falha silenciosa de secrets críticos (Médio)**: `GEMINI_API_KEY` ausente gera apenas `console.warn` e fallback silencioso (server.ts). Em produção, falta de um secret obrigatório não falha o boot, mas degrada funcionalidade sem alerta.

**R6 — Assets não enviados no deploy (Médio)**: por causa de `.wranglerignore` incluir `dist/`, o binding `ASSETS` fica vazio após `wrangler deploy`, podendo deixar o frontend sem servir assets estáticos.

**R7 — Token Cloudflare sem permissão de rotas (Baixo/Médio)**: `CLOUDFLARE_API_TOKEN` tem `workers_scripts:write` mas não permissão de rotas da zona; atualização de rotas exige OAuth manual ou dashboard, quebrando automação de deploy de rotas.

**R8 — Credenciais de teste defaults (Baixo)**: `.env.example` expõe senhas fixas de admin/e2e. Embora sejam placeholders, copiar este arquivo para `.env` sem alterar expõe credenciais previsíveis.

---

## 6. Pendências

1. Criar pipeline de CI/CD (GitHub Actions) com build, teste, lint e deploy condicional por branch/environment.
2. Definir ambientes `staging` e `production` no `wrangler.json` (ou migrar para `wrangler.jsonc`).
3. Separar entry point: decidir se o Worker Cloudflare serve o app (SPA + serverless functions) ou se o app fica fora do Worker (o `wrangler.json` aponta para proxy irrelevante).
4. Corrigir `.wranglerignore` para não excluir `dist/` quando `assets.directory = dist`, ou ajustar o binding de assets.
5. Adicionar script `test` e `ci` ao `package.json`; configurar ESLint + vitest (ou equivalente).
6. Atualizar `compatibility_date` para data recente (dentro de ~30 dias).
7. Alinhar domínio das rotas do Worker com o URL oficial do app (`saude.defesai.com.br`) ou documentar por que `emprestamais.shop` está correto.
8. Unificar `wrangler.json` e `deploy/wrangler.json` em um único arquivo de config (single source of truth).
9. Validar permissões do `CLOUDFLARE_API_TOKEN` (incluir rota de zona) ou usar `wrangler whoami`/OAuth em CI.
10. Documentar procedimento de rollback (`wrangler rollback`) e estratégia de blue-green/canary para o Worker.

---

## 7. Recomendações

1. **Implementar CI/CD no GitHub Actions**: workflow `deploy.yml` com jobs de (a) lint/tsc, (b) testes, (c) build `npm run build`, (d) `wrangler deploy --env staging` em PRs/branches de homologação, (e) `wrangler deploy --env production` apenas em `main` com aprovação (protection rules). Usar `wrangler deploy --dry-run` como validação prévia.
2. **Migrar para `wrangler.jsonc`** com `env.staging` e `env.production`, nomes de Worker distintos (`tokenizaa-defesa-staging`, `tokenizaa-defesa-prod`), `vars` não-sensíveis e bindings de resources.
3. **Manter secrets fora do repo**: continuar usando `wrangler secret put` (ou Cloudflare Secrets Store) para `PAGBANK_TOKEN`, `GGPIX_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `NINEROUTER_KEY`, `NINEROUTER_UPSTREAM`; nunca commitá-los.
4. **Corrigir o entry point do Worker** ou ajustar `wrangler.json` para apontar para o entry real do aplicativo; remover `index.mjs` proxy se não for usado.
5. **Remover `dist/` do `.wranglerignore`** (ou mover assets para outro diretório) para que o binding `ASSETS` seja populado no deploy.
6. **Adicionar falha rápida (fail-fast)** para secrets obrigatórios no boot do servidor (ex: `GEMINI_API_KEY`, `PAGBANK_TOKEN` quando gateway ativo) em vez de warning silencioso.
7. **Alinhar domínio**: confirmar se `emprestamais.shop` é o domínio correto ou atualizar rotas para `saude.defesai.com.br`; documentar a decisão.
8. **Unificar configs**: eliminar `deploy/wrangler.json` duplicado; manter apenas `wrangler.json` (ou `.jsonc`) como single source of truth.
9. **Auditar LGPD**: garantir que dados de pagamento e identificadores (CPF/CNH/placa) não sejam gravados em logs em texto claro; usar armazenamento sintético conforme restrição do projeto; definir retenção e mascaramento.
10. **Atualizar `compatibility_date`** trimestralmente e rodar `wrangler types --check` em CI para evitar drift de bindings.

---

## 8. Prioridade (P0-P3)

- **P0**: Implementar CI/CD e deploy automatizado com gate de qualidade (P1/P2/P3 da lista acima) — sem isso não há entrega segura contínua.
- **P0**: Corrigir entry point do Worker + `.wranglerignore`/`dist/` para que o deploy funcione de fato (P5, P6).
- **P1**: Definir ambientes staging/produção no wrangler (P3) e unificar configs duplicadas (P8).
- **P1**: Fail-fast de secrets obrigatórios no boot e alinhamento de domínio/rotas (P4, P9).
- **P2**: Script de teste + lint automatizado (P7), atualizar `compatibility_date` (P8), validar permissões do token Cloudflare (P7).
- **P3**: Documentar rollback e estratégia blue-green/canary (P10), auditoria LGPD de dados de pagamento (R4), rotação de secrets (R3).

---

## 9. Próxima ação

Criar o pipeline de CI/CD mínimo viável (GitHub Actions) que: (1) rode `tsc --noEmit` e testes, (2) faça `wrangler deploy --dry-run` em cada PR, (3) faça `wrangler deploy --env staging` em branches de homologação e `wrangler deploy --env production` apenas em `main` com aprovação, usando secrets injetados via variáveis criptografadas do GitHub (não via `.env`). Antes disso, corrigir `wrangler.json` (entry point, assets/dist, domínio, environments) para que o deploy automatizado funcione.

---

## 10. Critério de conclusão

A pré-auditoria DevOps será considerada concluída quando:

- [ ] Existe `.github/workflows/deploy.yml` com jobs de build, teste/lint e `wrangler deploy --dry-run`, com execução bem-sucedida no commit `d1bfd7e1` (ou branch alvo).
- [ ] `wrangler.json` (ou `.jsonc`) define `env.staging` e `env.production`, `compatibility_date` recente, entry point correto, e `dist/` não está excluído do upload quando usado como `assets.directory`.
- [ ] Deploy em staging é executado com sucesso via CI (não manual) e o endpoint `/api/health` responde `200`.
- [ ] Nenhum valor real de secret está commitado no repositório; secrets de pagamento (`PAGBANK_TOKEN`, `GGPIX_API_KEY`, `PAGBANK_WEBHOOK_SECRET`) existem apenas via `wrangler secret` / GitHub Secrets.
- [ ] Procedimento de rollback (`wrangler rollback`) documentado e testado.
- [ ] Relatório assinado com maturidade reavaliada (alvo: ≥3 após as correções P0/P1).

---

**Relatório gerado por**: Hermes Agent — perfil devops-automator (DevOps Automator)
**Subagent ID**: devops-automator-prj225-defesai-saude
**Data da auditoria**: 30/11/2026
**Commit base**: d1bfd7e1 (branch main)
**Arquivo salvo**: /home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/devops-automator-prj225-defesai-saude.md
