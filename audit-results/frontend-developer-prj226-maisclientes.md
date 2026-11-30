# Pré-Auditoria Frontend — PRJ-226 MaisClientes v3.2 / MapScrape

**Projeto**: PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
**Nome**: MaisClientes v3.2 / MapScrape
**Commit auditado**: 378503f9 (`docs(scraper): document browser reconnect and recovery boundary`)
**Branch**: `main` (confirmado: `remotes/origin/HEAD -> origin/main`)
**Repo**: https://github.com/Tokenizaa/MaisClientes-v3.2
**App URL**: https://mais-clientes-v2.vercel.app/
**API URL**: https://maisclientes-api.olfnetto.workers.dev
**Especialista**: Frontend Developer (frontend-developer)
**Domínio**: frontend — React 19 no Vercel, browser-extension, componentes, acessibilidade, performance frontend, consumo de APIs
**Restrição LGPD**: apenas dados sintéticos para demonstrações

---

## 1. Maturidade (0-5)

**Maturidade: 3**

Justificativa: o frontend é uma SPA React 19 funcional, tipada em TypeScript, com estilização Tailwind, navegação responsiva (sidebar móvel + grid desktop), alguns atributos ARIA, `data-testid` para E2E, estados de carga e notificações ao usuário, além de uma extensão Chrome Manifest V3 com content script e background worker. Entretanto, não há evidência verificável de: suíte de testes unitários/frontend (vitest ausente, apenas `node --test` para backend e um E2E Playwright que exige credenciais vivas), auditoria de acessibilidade (WCAG 2.1 AA, axe-core ou eslint-plugin-jsx-a11y ausentes), orçamento de bundle / code splitting, monitoramento de Core Web Vitals, cabeçalhos de segurança (CSP), ou tratamento centralizado de erros (error boundaries). Maturidade 4 ou 5 exigiria evidência verificável de testes de frontend com cobertura, conformidade a11y auditada e orçamento de performance — none encontrados no commit 378503f9.

---

## 2. Evidências

### 2.1 Stack e build
| Item | Evidência |
|------|-----------|
| React 19 | `package.json` linha 32-33: `"react": "^19.0.1"`, `"react-dom": "^19.0.1"` |
| Tailwind CSS v4 | `package.json` linha 20: `"@tailwindcss/vite": "^4.3.3"`; `vite.config.ts` linha 8: `plugins: [react(), tailwindcss()]` |
| Vite build | `package.json` linha 9: `"build": "vite build"`; `vite.config.ts` |
| TypeScript | `package.json` linha 47: `"typescript": "^7.0.2"`; `tsconfig.json` presente |
| Supabase JS | `package.json` linha 19: `"@supabase/supabase-js": "^2.118.0"` |
| Implantação Vercel | `vercel.json` configura funções `api/[...path].ts` e `api/v1/[...path].ts` (maxDuration 300s, 1024 MB) |
| Linguagens | TypeScript 85.8%, PLpgSQL 7.5% (contexto da tarefa) |

### 2.2 Arquitetura do frontend (React)
- `src/main.tsx` — bootstrap da app, criação do cliente Supabase, **monkey-patch global de `window.fetch`** para injetar `Authorization: Bearer <token>` a partir de `sessionStorage` (`mapscrape_api_key` / `mapscrape_session_token`), render via `createRoot`.
- `src/App.tsx` (762 linhas) — componente raiz "god component": gerencia autenticação, jobs, places, polling de progresso (intervalo 2s), navegação por tabs e renderização condicional de 15+ telas.
- `src/components/` — 22 componentes: `Sidebar`, `SearchScreen`, `ResultsScreen`, `ExportScreen`, `HistoryScreen`, `DashboardScreen`, `KanbanScreen`, `LeadDetailsModal`, `AuthScreen`, `BillingScreen`, `CredentialsScreen`, `PrivacyScreen`, `ProfileScreen`, `ProjectsScreen`, `LogsScreen`, `ScrapeEvolutionHUD`, `ScrapeResultCards`, `ClientSideScrapeScreen`, `ExtensionScrapeScreen`, `AmbientBackground`, `HolographicGridOverlay`, `BusinessIntelligenceSection`, `WebIntelligenceModalSection`.

### 2.3 Consumo de API
`src/utils/api.ts` — wrapper `apiFetch` com injeção automática de Bearer token e `cache: 'no-store'`:
```
export async function apiFetch(input, init = {}) {
  const token = getAuthToken(); // sessionStorage: mapscrape_api_key || mapscrape_session_token
  ...
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers, cache: init.cache || 'no-store' });
}
```
Pontos de consumo verificáveis:
- `App.tsx` linha 82: `apiFetch('/api/auth/me', ...)`
- `App.tsx` linha 169: `apiFetch('/api/v1/jobs', ...)` (validação de chave de API)
- `App.tsx` linha 265: `apiFetch('/api/v1/leads?...')` (listagem de leads paginada)
- `App.tsx` linha 298: `apiFetch('/api/v1/jobs/${jobId}', ...)` (polling de progresso)
- `App.tsx` linha 395: `apiFetch('/api/v1/jobs', { method: 'POST', ... })` (início de coleta)
- `App.tsx` linha 471: `apiFetch('/api/v1/jobs/${jobId}/stop', { method: 'POST' })` (interrupção)
- `SearchScreen.tsx` linha 23-30: `accountFetch` — **duplicação de lógica de fetch** (não reaproveita `apiFetch`)
- `SearchScreen.tsx` linhas 97-104: `accountFetch('/api/v1/projects')` e `/api/v1/categories`

### 2.4 Browser Extension (Manifest V3)
- `browser-extension/manifest.json` — Manifest v3, permissões `storage`, `tabs`, `scripting`, `activeTab`; `host_permissions` para `www.google.com/maps/*`, `maisclientes-api.olfnetto.workers.dev/*`; service worker `background.js`; content script `content.js` em `google.com/maps/*`; popup `popup.html`.
- `browser-extension/content.js` — loop de coleta no Google Maps: `extractPlacesFromPage()` faz `document.querySelectorAll('a[href*="/maps/place/"]')` e parse de `innerText` com regex para telefone e avaliação; `collectionLoop` com scroll de 800px e intervalos fixos (3s / 3500ms); envia lotes via `chrome.runtime.sendMessage`.
- `browser-extension/background.js` — `API_BASE = 'https://maisclientes-api.olfnetto.workers.dev'` (linha 8); `sendPlacesBatch()` POSTa para `${API_BASE}/api/v1/scrape/collect` com Bearer token; `updateJobStatus()` PATCH `${API_BASE}/api/v1/jobs/${jobId}`; erros de rede são **engolidos silenciosamente** (linha 163: "Não lançar erro para não interromper a coleta").
- `browser-extension/popup.js` / `popup.html` — UI da extensão: formulário (segmento, localização, limite), indicador de conexão (dot verde/vermelho), criação de job via `POST /api/v1/jobs`, polling de status a cada 3s, botão "Abrir Google Maps" via `chrome.tabs.create`.

### 2.5 Tipos de dados (TypeScript)
- `src/shared/types.ts` — `PlaceRecord` (66+ campos, incluindo `web_intelligence`, `accessibility_attributes`, `popular_times`, `reviews`), `ScrapeJob`, `ScrapeStartPayload`, `ExportCsvPayload`, `EXPORTABLE_FIELDS` (52 campos exportáveis com label/descrição), `WebIntelligenceRecord`, `OpportunityRecord`, `ContactInteraction`.

### 2.6 Testes
- `package.json` linha 14: `"test": "node --import tsx --test src/server/scraper/normalizer.test.ts src/shared/scrape-progress.test.ts src/server/web-intelligence.test.ts"` — **apenas backend**.
- `tests/commercial_e2e.test.mjs` — Playwright E2E (12 testes) que requer `E2E_BASE_URL`, `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_ALLOW_DESTRUCTIVE_TESTS=true`. Cobre: login, abertura de ficha de lead, 4 abas da ficha, inteligência comercial, pipeline Kanban, criação/movimentação de oportunidade, registro de contato, persistência após reload, responsividade mobile (375x812), exclusão.
- Não há `vitest`, `@testing-library/react`, `jest`, nem testes de componentes frontend.

### 2.7 Acessibilidade (sinais encontrados, não auditados)
- `index.html` linha 2: `<html lang="pt-BR" class="dark">`
- `SearchScreen.tsx`: `aria-label="Selecionar projeto existente"`, `aria-label="Selecionar categoria do projeto"`, `htmlFor` em labels, `required` em inputs.
- `App.tsx` linha 609: `aria-label="Abrir menu lateral"` no botão de menu mobile.
- E2E testa `section[role="dialog"]`, `button[aria-label="Fechar ficha do lead"]`, `select[aria-label="Mover para etapa"]`.
- Sem `axe-core`, sem `eslint-plugin-jsx-a11y`, sem declaração de contraste reduzido / `prefers-reduced-motion`.

---

## 3. Pontos Fortes

1. **Stack moderna e coerente**: React 19 + TypeScript + Tailwind CSS v4 + Vite, com build funcionando no Vercel. Código tipado (`src/shared/types.ts` com modelos ricos de `PlaceRecord`, `ScrapeJob`, `WebIntelligenceRecord`).
2. **Navegação responsiva**: sidebar que se adapta a grid desktop (`lg:grid-cols-[18rem_minmax(0,1fr)]`) e menu hambúrguer mobile (`aria-label="Abrir menu lateral"`) em `App.tsx`.
3. **Wrapper de API centralizado**: `apiFetch` em `src/utils/api.ts` injeta Bearer token automaticamente e define `cache: 'no-store'`, reduzindo chamadas autenticadas sem token.
4. **Estados de UX tratados**: loaders (`Loader2 animate-spin`), botões desabilitados durante coleta (`disabled:opacity-50`), notificações de sucesso/erro/info (`appNotification` em `App.tsx`), validação de formulário em `SearchScreen.tsx` (`validationError`).
5. **Browser Extension completa Manifest V3**: content script para Google Maps, background worker para encaminhamento à API, popup com indicador de conexão e status de coleta, `host_permissions` restritas aos domínios necessários.
6. **E2E com cobrir de fluxos críticos**: `tests/commercial_e2e.test.mjs` valida login, lead details, Kanban bidirecional, persistência após reload e responsividade mobile.
7. **Tratamento de falhas de API**: `App.tsx` linha 303-318 trata 404/401/403 no polling e encerra o intervalo; `handleStartScrape` (linha 395-453) trata content-type não-JSON e mensagens de erro do servidor.
8. **Hooks modernos**: `useCallback`, `useRef`, `useEffect` com cleanup (remoção de `progressPollRef`, `unsubscribe` do Supabase, `window.removeEventListener('pagehide', ...)`).

---

## 4. Problemas Encontrados

### 4.1 Ausência de suíte de testes frontend
Não há `vitest`, `@testing-library/react` ou equivalente nas `devDependencies`. O script `test` do `package.json` cobre apenas backend (`normalizer.test.ts`, `scrape-progress.test.ts`, `web-intelligence.test.ts`). Não existem testes de componentes, hooks ou renderização. **Evidência**: `package.json` linhas 14-15; ausência de `vitest.config.ts` para frontend (apenas `vitest.config.ts` raiz parece existir mas sem testes de componentes).

### 4.2 Duplicação de lógica de fetch
`SearchScreen.tsx` define `accountFetch` (linhas 23-30) que duplica `apiFetch` de `src/utils/api.ts` (injeção de token de `sessionStorage`, `cache: 'no-store'`). Além disso, `main.tsx` (linhas 27-50) faz monkey-patch global de `window.fetch`. Três camadas diferentes de consumo HTTP sem unificação.

### 4.3 Componente raiz monolítico ("god component")
`src/App.tsx` tem 762 linhas e acumula: autenticação Supabase, gerenciamento de jobs/places, polling de progresso, navegação por tabs, criação/interrupção de coleta, notificações, `pagehide` listener. Viola separação de preocupações e dificulta manutenção e teste.

### 4.4 Sem code splitting / lazy loading
Todas as telas são importadas estaticamente em `App.tsx` (linhas 8-26). Não há `React.lazy` ou `Suspense`. O bundle inicial carrega toda a aplicação, incluindo telas raramente usadas (Billing, Credentials, Privacy).

### 4.5 Polling agressivo e sem backoff
`subscribeToJobStream` em `App.tsx` (linha 379) faz `setInterval(..., 2000)` — polling de 2 segundos contínuo enquanto a coleta roda, sem backoff exponencial, sem uso de SSE/WebSocket despite o comentário no código ("Serverless instances do not share in-memory SSE clients").

### 4.6 Tokens armazenados em `sessionStorage`
`mapscrape_api_key`, `mapscrape_session_token` e `mapscrape_user` ficam em `sessionStorage` (ex.: `App.tsx` linha 57, 67-68, 167). Vulnerável a roubo via XSS; não há `httpOnly` cookies nem refresh token rotation no cliente.

### 4.7 Sem cabeçalhos de segurança (CSP)
`vercel.json` configura apenas duração/memória das funções. Não há `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` nem `referrer-policy`. A extensão roda injeção de script em `google.com/maps/*`.

### 4.8 Extensão: scraping frágil e erros silenciosos
`content.js` extrai dados via `innerText` + regex de telefone/avaliação (linhas 46-62), quebrando se o Google Maps alterar o DOM. `background.js` engole erros de rede ao enviar lotes (linha 163-164: "Não lançar erro para não interromper a coleta"), mas não há retry, fila de retry nem persistência local de lotes falhados.

### 4.9 Sem error boundaries
Não há `ErrorBoundary` React. Um erro de render em qualquer tela derruba toda a SPA.

### 4.10 Sem orçamento de bundle / monitoramento de performance
Não há `vite-bundle-analyzer`, `performance budget`, Lighthouse CI, nem medição de Core Web Vitals (LCP, FID, CLS) no build ou CI.

### 4.11 Version do TypeScript suspeita
`package.json` declara `"typescript": "^7.0.2"` — a versão estável atual do TypeScript é 5.x; "^7.0.2" não existe no npm público. Pode ser erro de digitação ou fork privado; gera incerteza sobre tooling de tipo.

### 4.12 Nenhuma evidência de conformidade LGPD na UI
Não há aviso de coleta de dados, termos de uso, ou mecanismo de consentimento visível nos componentes de frontend analisados. A extensão coleta dados de estabelecimentos do Google Maps (potencialmente dados pessoais de MEIs/autônomos) sem fluxo de consentimento claro.

---

## 5. Riscos

| Risco | Impacto | Probabilidade | Evidência-base |
|-------|---------|---------------|----------------|
| Quebra da extensão por mudança no DOM do Google Maps | Alto | Alta | `content.js` usa `querySelectorAll('a[href*="/maps/place/"]')` + `innerText` regex |
| Roubo de token de API via XSS (sessionStorage) | Alto | Média | Tokens em `sessionStorage` (`App.tsx`, `api.ts`) |
| Falha silenciosa de envio de lotes na extensão | Médio | Média | `background.js` linha 163-164 engole erros sem retry |
| Polling de 2s esgota rate limits da API / custo serverless | Médio | Média | `App.tsx` linha 379 `setInterval(..., 2000)` |
| Sem detecção de regressões de acessibilidade | Médio | Alta | Nenhuma ferramenta a11y instalada |
| Bundle inicial grande afeta LCP em 3G | Médio | Média | Sem code splitting; todas as telas importadas estaticamente |
| Dados pessoais coletados sem consentimento (LGPD) | Alto | Baixa/Média | Nenhum fluxo de consentimento na UI; contexto LGPD não informado |
| Typescript "^7.0.2" não resolvível / build quebrado | Médio | Baixa | `package.json` linha 47 |

---

## 6. Pendências

1. Instalar e configurar vitest + @testing-library/react para componentes frontend.
2. Auditoria de acessibilidade WCAG 2.1 AA (axe-core, eslint-plugin-jsx-a11y, testes de teclado e leitor de tela).
3. Implementar code splitting (`React.lazy`/`Suspense`) por tela.
4. Substituir polling fixo de 2s por backoff exponencial ou SSE/WebSocket.
5. Migrar armazenamento de token para mecanismo mais seguro (httpOnly cookie via backend ou chave criptografada).
6. Adicionar cabeçalhos de segurança (CSP, X-Frame-Options) no `vercel.json` ou middleware.
7. Adicionar error boundaries React.
8. Unificar `accountFetch`, `apiFetch` e o interceptor de `main.tsx` em um único cliente HTTP.
9. Adicionar retry/fila de lotes falhados na extensão (`background.js`).
10. Criar orçamento de bundle e Lighthouse CI no pipeline.
11. Esclarecer restrição LGPD e adicionar fluxo de consentimento/aviso de coleta na UI se houver dados pessoais.
12. Verificar versão correta do TypeScript (`^7.0.2` parece incorreto).

---

## 7. Recomendações

### Imediatas (P0)
- **Unificar consumo de API**: remover `accountFetch` duplicado em `SearchScreen.tsx` e o monkey-patch de `window.fetch` em `main.tsx`; usar exclusivamente `apiFetch` de `src/utils/api.ts`.
- **Adicionar testes de componentes frontend**: vitest + @testing-library/react cobrindo `SearchScreen`, `AuthScreen`, `ResultsScreen` e fluxo de validação de formulário.
- **Adicionar lint de acessibilidade**: `eslint-plugin-jsx-a11y` no pipeline e revisar atributos `aria-label`, `htmlFor`, `role` existentes.

### Curto prazo (P1)
- **Code splitting**: envolver telas em `React.lazy()` com `<Suspense fallback>` em `App.tsx`.
- **Backoff de polling**: substituir `setInterval(..., 2000)` por intervalo adaptativo (aumentar após N erros consecutivos, pausar quando fora de foco via `visibilitychange`).
- **Error boundaries**: criar `ErrorBoundary` envolvendo cada tela principal e exibir fallback com "Recarregar".
- **Cabeçalhos de segurança**: adicionar `content-security-policy` no `vercel.json` ou middleware Vercel.
- **Extensão**: adicionar `chrome.storage.local` como fila de retry para lotes que falharem; exibir erro ao usuário no popup em vez de silenciar.

### Médio prazo (P2)
- **Monitoramento de performance**: integrar Lighthouse CI / web-vitals no CI; orçamento de bundle < 250 KB gzipped no initial load.
- **Segurança de token**: avaliar migrar para token em memória + refresh via endpoint seguro; evitar `sessionStorage` puro.
- **LGPD**: adicionar banner de consentimento e política de privacidade vinculada; documentar base legal da coleta de dados do Google Maps.

### Longo prazo (P3)
- **PWA / service worker**: offline-first para leitura de leads já coletados.
- **WebSocket/SSE** para progresso de coleta em tempo real em vez de polling.

---

## 8. Prioridade (P0-P3)

| Item | Prioridade |
|------|------------|
| Unificar cliente HTTP (remover duplicações) | P0 |
| Testes unitários de componentes frontend | P0 |
| Lint de acessibilidade (eslint-plugin-jsx-a11y) | P0 |
| Code splitting por tela | P1 |
| Backoff de polling / pausa em background | P1 |
| Error boundaries | P1 |
| Cabeçalhos de segurança (CSP etc.) | P1 |
| Retry de lotes na extensão | P1 |
| Segurança do token (httpOnly cookie) | P2 |
| Monitoramento de performance / orçamento de bundle | P2 |
| Fluxo de consentimento LGPD | P2 |
| PWA / service worker | P3 |
| WebSocket/SSE para progresso | P3 |

---

## 9. Próxima Ação

Executar o `lint` (`tsc --noEmit`) e instalar `vitest` + `@testing-library/react` para escrever os primeiros testes de componente de `SearchScreen.tsx` (validação de formulário e chamada de `apiFetch` com mock), priorizando P0. Em paralelo, abrir issue para auditoria de acessibilidade WCAG 2.1 AA e revisar a versão do TypeScript (`^7.0.2`) no `package.json`.

---

## 10. Critério de Conclusão

A pré-auditoria frontend será considerada concluída quando:

- [ ] Relatório entregue com evidências verificáveis de arquivos e trechos do commit 378503f9.
- [ ] `tsc --noEmit` executado sem erros novos no frontend.
- [ ] Pelo menos 1 suíte de testes de componente frontend rodando (vitest + @testing-library) com cobertura de `SearchScreen` ou `AuthScreen`.
- [ ] Checklist de acessibilidade (WCAG 2.1 AA) executado manualmente ou via axe nas telas principais.
- [ ] Plano de correção P0/P1 aceito pela equipe de frontend.

---

**Arquivo de saída**: `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/frontend-developer-prj226-maisclientes.md`
