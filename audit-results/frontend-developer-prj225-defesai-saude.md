# Relatório de Pré-Auditoria Frontend — PRJ-225 «DefesaI Saúde»

**Delegação:** frontend (perfil `frontend-developer`) — Agência Agency Agents  
**Projeto:** PRJ-225 «DefesaI Saúde» (id interno `proj-1796009907055`; auditoria vinculada `aud-1796009907603`)  
**Nome:** DefesaI Saúde  
**URL do app declarada:** https://saude.defesai.com.br/  
**URL do repo:** https://github.com/Tokenizaa/DefesaAi_new  
**Branch:** main (confirmada no GitHub; auditoria feita em HEAD detached)  
**Commit auditado:** `d1bfd7e1` (`feat(gateway): implement payment gateway abstraction layer with PagBank and GGPIXAPI adapters...`)  
**Linguagem:** TypeScript  
**Framework:** Cloudflare Workers / React 19 + Vite + Tailwind CSS (SPA) + Express backend (`server.ts`)  
**Avaliador:** subagent Hermes (frontend-developer)  
**Restrição LGPD:** apenas dados sintéticos; nenhum dado real de saúde ou pagamento foi usado nesta avaliação  

---

## 1. Maturidade (0-5)

**Maturidade: 3**

Justificativa baseada exclusivamente em evidência verificável do commit `d1bfd7e1`:

- **Pontos que sustentam o nível 3:** existe contexto de acessibilidade no padrão GOV.BR/eMAG (alto contraste, redimensionamento de fonte, atalhos Alt+1..4, skip links, ARIA), cliente de API centralizado com retry exponencial, timeout via AbortController e injeção de token de auth, organização por camadas (público/usuário/admin), TypeScript em todo o frontend, tipos de domínio centralizados, e banner de cookies com referência explícita à LGPD (Lei nº 13.709/2018).
- **Por que não é 4 nem 5 (níveis que exigem evidência verificável de excelência):** (i) os testes de frontend existem (`src/lib/api/tests/client.test.ts`) mas **vitest não é dependência** e não há script de teste nem config, então não executam; (ii) não há code splitting / lazy loading, não há service worker/PWA, não há orçamento de bundle nem medição de Core Web Vitals; (iii) dados sensíveis de pagamento (CPF, PAN, CVV) permanecem em estado de componentes React e o arquivo `src/lib/supabase.ts` contém credenciais em texto claro e CPF/CNH hardcoded; (iv) discrepância crítica: o app ao vivo em `https://saude.defesai.com.br/` é uma aplicação de saúde (contestação de negativa de plano), enquanto o repo é um gateway de pagamento de multas de trânsito ("Adeus Multa") — o frontend do repo **não consome** APIs de `saude.defesai.com.br`.

---

## 2. Evidências (arquivos e trechos do commit d1bfd7e1)

### 2.1 Acessibilidade (GOV.BR/eMAG)
`src/context/AccessibilityContext.tsx`
- `govbr_high_contrast` / `govbr_font_size` persistidos em `localStorage`; classe `high-contrast` no `<html>`; `document.documentElement.style.fontSize` ajustado por multiplicador (0.8–1.4).
- Atalhos de teclado Alt+1 (conteúdo), Alt+2 (menu), Alt+3 (busca), Alt+4 (rodapé), com `e.preventDefault()` e `scrollIntoView`.

```tsx
const handleKeyDown = (e: KeyboardEvent) => {
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    switch (e.key) {
      case '1': e.preventDefault(); const mainContent = document.getElementById('main-content'); ... break;
      case '2': e.preventDefault(); const mainMenu = document.getElementById('main-menu'); ... break;
      case '3': ... const mainSearch = document.getElementById('main-search'); ... break;
      case '4': ... const footer = document.getElementById('footer'); ... break;
    }
  }
};
window.addEventListener('keydown', handleKeyDown);
```

`src/components/ui/PrivateAccessibilityBar.tsx`
- Botões A− / A / A+ (`decreaseFontSize`, `resetFontSize`, `increaseFontSize`), botão de alto contraste, links de atalho com `<kbd>` e `aria-label`.

`src/components/layout/PublicLayout.tsx` (e `UserLayout.tsx`)
- `<main id="main-content" tabIndex={-1}>` alvo do skip link Alt+1; `PrivateAccessibilityBar` + `PrivateCookieBanner` renderizados em todas as páginas públicas.

### 2.2 Cliente de API e consumo de endpoints
`src/lib/api/client.ts`
- Instância padrão `api` com URL base relativa (mesma origem), retry até 3 vezes com backoff exponencial `2^attempt * 100ms`, timeout de 10s via `AbortController`, injeção de `Authorization: Bearer <token>` da sessão Supabase, validação de `content-type: application/json`.

```ts
export const api = new ApiClient('');
// retry + timeout + auth token in fetchWithRetry (linhas 25-101)
```

`src/App.tsx` (linhas 58-113)
- Consumo direto de `/api/cases` (GET) e `/api/cases/:id` (PUT) via `fetch` nativo.

`src/components/checkout/CheckoutView.tsx` (linhas 49-72, 82-99)
- Criação de PIX via `POST /api/payments/pix/create` enviando `caseId`, `amount: 97.0` e `customerCpf`; confirmação simulada via `POST /api/payments/pix/simulate-confirm`.

`src/components/checkout/CreditCardForm.tsx` (linhas 52-57, 158-177, 193-207)
- Inicializa SDK `window.PagSeguroDirectPayment.setSessionId(publicKey)` com `VITE_PAGBANK_PUBLIC_KEY`; tokeniza cartão via `createCardToken`; envia `cardToken`, `customerCpf`, `softDescriptor: 'DEFAI*RECURSO'` para `POST /api/payments/credit-card/create`.

### 2.3 Pagamento e dados sensíveis (LGPD/PCI)
`src/components/checkout/CreditCardForm.tsx` — estado do componente retém `cardNumber`, `cardCvv`, `cardCpf`, `cardHolderName`, `cardExpiry` em memória React; CVV com `type={showCvv ? 'text' : 'password'}` e botão de alternar visibilidade (`aria-label`).

`src/lib/supabase.ts` (linhas 22-50)
- `DEMO_USERS` com `passwordHash` em texto claro (`'123456'`, `'admin123'`) e dados pessoais (CPF, CNH, telefone) hardcoded no fonte.

`src/components/ui/PrivateCookieBanner.tsx`
- Consentimento LGPD com opções "Apenas Necessários" / "Aceitar e Continuar", persistido em `defesai_cookie_consent`, `role="region"`, `aria-label="Aviso de Privacidade e Cookies"`, citação à Lei nº 13.709/2018.

### 2.4 Estrutura e testes
`src/App.tsx` — roteamento por área (public / user / admin) com layouts `PublicLayout`, `UserLayout`, `AdminLayout`; imports estáticos de todos os componentes (sem code splitting).

`package.json` — scripts: `dev`, `build`, `start`, `preview`, `clean`, `lint` (`tsc --noEmit`). **Não há script de teste.**

`src/lib/api/tests/client.test.ts` — testes vitest do `ApiClient` (auth, métodos HTTP, retry, timeout, abort). Importa `vi from 'vitest'`.

`vite.config.ts` — apenas plugins `react()` e `@tailwindcss/vite`; sem config de teste, sem split de chunks, sem orçamento de performance.

`wrangler.json` — rotas Cloudflare para `multa.emprestamais.shop/*` e webhooks `/api/webhooks/pagbank`, `/api/webhooks/ggpix` (zona `emprestamais.shop`). Não há referência a `saude.defesai.com.br`.

### 2.5 Documentação de contexto no repo
- `FRONTEND_BACKEND_BOUNDARY.md`: frontend não armazena chaves privadas nem define status de pagamento sozinho; backend é fonte da verdade.
- `SECURITY_AUDIT.md`: declara "Zero segredos privados expostos no bundle do Vite" e LGPD (minimização, consentimento, trilha de auditoria).
- `ARCHITECTURE_GAPS.md`: segmentação frontend/backend/data; mitigações de segredos, RAG e idempotência de webhooks PagBank.
- `PRODUCTION_READINESS_AUDIT.md`: classifica Frontend & UX como READY com 0 P0/P1/P2 e 1 P3.

---

## 3. Pontos fortes

1. **Acessibilidade de nível GOV.BR/eMAG implementada:** skip links com atalhos Alt+1..4, alto contraste, redimensionamento de fonte, persistência de preferências, ARIA (`role="tablist"`, `aria-selected`, `aria-label`, `role="region"`), `<main id="main-content">` como alvo de navegação por teclado.
2. **Cliente de API robusto:** retry com backoff exponencial, timeout, autenticação Bearer via Supabase, tratamento de erros HTTP e resposta JSON forçada.
3. **Boa organização de camadas e roteamento:** separação clara pública / usuário / admin com layouts dedicados e tipos de domínio centralizados (`src/types`).
4. **Tokenização de cartão delegada ao PagBank SDK:** o frontend não envia PAN bruto para o próprio backend; envia apenas `cardToken`.
5. **Banner de cookies com base legal LGPD explícita** (Lei 13.709/2018) e opção de consentimento apenas para cookies essenciais.

---

## 4. Problemas encontrados

1. **Discrepância entre o app declarado e o repositório:** o app `https://saude.defesai.com.br/` (ao vivo) é uma plataforma de saúde (contestação administrativa de negativa de plano de saúde), enquanto o repositório `DefesaAi_new` no commit `d1bfd7e1` é um gateway de pagamento (PagBank / GGPIXAPI) para o produto "Adeus Multa" (recursos de multas de trânsito). O frontend do repo consome endpoints relativos `/api/*` da própria origem, **não consome** APIs de `saude.defesai.com.br`.
2. **Testes de frontend não executáveis:** `src/lib/api/tests/client.test.ts` e `src/server/services/tests/settings-service.test.ts` importam `vitest`, mas `vitest` não consta em `package.json` (devDependencies), não há script `test` e não há `vitest.config.ts`. A documentação do próprio `src/lib/api/README.md` referencia `npm test` que não existe.
3. **Sem code splitting / lazy loading:** `src/App.tsx` importa estaticamente todos os componentes de todas as áreas; o bundle inicial inclui funcionalidades admin, comercial, marketing e knowledge que o usuário público não usa.
4. **Sem estratégia de performance web:** nenhum service worker/PWA, nenhum orçamento de bundle, nenhuma medição de Core Web Vitals (LCP/CLS/INP), pré-conexão apenas a fontes do Google em `index.html`.
5. **Sessão e dados sensíveis expostos:** `AuthContext` persiste sessão em `localStorage` (`defesai_auth_session_v1`) sem cookie `HttpOnly`/`Secure`; `CreditCardForm` retém `cardNumber`, `cardCvv`, `cardCpf` em estado React; `CheckoutView` envia `customerCpf` para `/api/payments/pix/create`.
6. **Credenciais e PII hardcoded:** `src/lib/supabase.ts` `DEMO_USERS` com `passwordHash` em texto claro e CPF/CNH (`123.456.789-00`, `05492817492`, etc.) no fonte.
7. **Contradição de auditoria interna:** `SECURITY_AUDIT.md` declara LGPD e "zero segredos no bundle", mas o próprio `supabase.ts` expõe senhas e dados pessoais hardcoded.

---

## 5. Riscos (incluindo LGPD e pagamento)

| # | Risco | Descrição | Impacto |
|---|-------|-----------|---------|
| R1 | **Incongruência app ↔ repo** | O app ao vivo (`saude.defesai.com.br`, saúde) não corresponde ao código auditado (gateway de pagamento de multas). Não é possível avaliar o consumo de APIs de `saude.defesai.com.br` a partir deste repo. | Alto — escopo da auditoria não bate com o entregável |
| R2 | **Dados de pagamento no frontend** | PAN, CVV, CPF e nome do titular residem em estado de componentes React antes da tokenização PagBank. CVV alternável em texto claro. | Alto — exposição de dados de cartão (escopo PCI DSS) e LGPD |
| R3 | **CPF trafegando no checkout** | `customerCpf` enviado ao endpoint PIX do próprio backend e ao endpoint de cartão. | Médio — dado sensível LGPD em tráfego |
| R4 | **Credenciais hardcoded** | `passwordHash` em texto claro e CPF/CNH em `src/lib/supabase.ts`. | Alto — comprometimento de contas demo e vazamento de PII no fonte |
| R5 | **Sessão em localStorage** | Token de auth acessível a qualquer script (XSS rouba sessão); ausência de cookie `HttpOnly`. | Médio — sequestro de sessão via XSS |
| R6 | **Testes não rodam** | Nenhuma suíte de teste frontend executável; regressões não detectadas automaticamente. | Médio — qualidade não verificável |
| R7 | **Sem orçamento/monitoramento de performance** | Não há métrica de Core Web Vitals; não é possível afirmar LCP < 2.5s, CLS < 0.1, etc. | Médio — experiência e SEO |
| R8 | **Dependência de variáveis de ambiente expostas** | `VITE_PAGBANK_PUBLIC_KEY` lida via `import.meta.env` no cliente (chave pública do PagBank, aceitável, mas sem validação de ausência falha silenciosamente). | Baixo |

---

## 6. Pendências

1. Confirmar qual repositório efetivamente contém o frontend de `https://saude.defesai.com.br/` (os repos `DefesaI-Saude-app` e `Defesai-Saude` retornam 404 segundo o contexto; o repo auditado é um payment gateway, não o app de saúde).
2. Instalar/configurar `vitest` e adicionar script `test` para que os testes existentes em `src/lib/api/tests/` e `src/server/services/tests/` executem.
3. Implementar code splitting / lazy loading por rota/área (`admin`, `commercial`, `marketing`, `knowledge`).
4. Remover `DEMO_USERS`, senhas e CPF/CNH hardcoded de `src/lib/supabase.ts`; migrar para segredos do backend / variáveis de ambiente.
5. Migrar sessão de auth de `localStorage` para cookie `HttpOnly; Secure; SameSite=Strict` (ou adicionar CSRF).
6. Revisar manuseio de dados de pagamento no frontend: minimizar retenção de PAN/CVV em estado React; garantir que apenas o token PagBank circule; não logar dados de cartão.
7. Adicionar medição de Core Web Vitals e orçamento de bundle (Vite `build.rollupOptions.output.manualChunks`).
8. Esclarecer/documentar qual backend o frontend deve consumir (origem relativa vs. `https://saude.defesai.com.br/`).

---

## 7. Recomendações

- **Acessibilidade:** manter e expandir o padrão GOV.BR/eMAG já implementado; adicionar testes automatizados de acessibilidade (axe-core) e foco visível em todos os componentes interativos.
- **Pagamento/LGPD:** manter tokenização via PagBank SDK; eliminar retenção de CVV/PAN em estado React sempre que possível; aplicar mascaramento de CPF em telas; garantir que webhooks de pagamento sejam validados por HMAC no backend (já indicado em `ARCHITECTURE_GAPS.md`).
- **Testes:** instalar `vitest` + `@testing-library/react`, adicionar script `test` e `test:cov`, integrar ao CI.
- **Performance:** code splitting por rota, service worker (PWA) para offline do diagnóstico, métricas RUM de Core Web Vitals, otimização de imagens (WebP/AVIF) e limitar pré-conexão a domínios realmente usados.
- **Segurança:** Content-Security-Policy, remoção de segredos/PII do fonte, cookies de sessão `HttpOnly`, validação de `VITE_PAGBANK_PUBLIC_KEY` ausente.
- **Escopo:** alinhar o repo auditado com o app `https://saude.defesai.com.br/` antes de qualquer avaliação de consumo de APIs desse app.

---

## 8. Prioridade (P0-P3)

- **P0:** Discrepância app ↔ repo (definir qual código é o frontend de `saude.defesai.com.br`).
- **P0:** Remoção de senhas hardcoded e PII (CPF/CNH) de `src/lib/supabase.ts`.
- **P1:** Dados de pagamento no frontend (PAN/CVV/CPF) — minimização e não-retenção.
- **P1:** Sessão em `localStorage` → cookie `HttpOnly` + CSRF.
- **P2:** Testes frontend executáveis (vitest + script de teste + CI).
- **P2:** Code splitting / lazy loading e orçamento de bundle.
- **P2:** Métricas de Core Web Vitals e monitoramento de performance.
- **P3:** PWA/service worker, testes automatizados de acessibilidade, CSP.

---

## 9. Próxima ação

Reabrir a delegação com o repositório correto do frontend de `https://saude.defesai.com.br/` (ou confirmar que o escopo é efetivamente o gateway de pagamento de `DefesaAi_new`), então executar a segunda ação: instalar `vitest`, rodar a suíte de testes de `src/lib/api/tests/client.test.ts` e validar a acessibilidade da barra GOV.BR/eMAG com uma auditoria automatizada (axe-core) nas rotas públicas.

---

## 10. Critério de conclusão

A pré-auditoria frontend será considerada concluída quando:
1. Ficar confirmado o repositório (e commit) que efetivamente serve `https://saude.defesai.com.br/` e o consumo de suas APIs puder ser avaliado, **ou** o escopo for formalmente redefinido para o gateway de pagamento de `DefesaAi_new`.
2. Os testes de frontend existirem, serem executáveis e passarem (`npm test` com cobertura reportada).
3. Não houver senhas, tokens de pagamento ou PII (CPF/CNH) hardcoded no fonte do frontend.
4. Acessibilidade GOV.BR/eMAG (skip links Alt+1..4, alto contraste, redimensionamento de fonte) verificada com evidência automatizada nas rotas públicas.
5. Relatório atualizado com as evidências de execução dos itens acima e maturidade reavaliada.

---

**Arquivo de saída:** `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/frontend-developer-prj225-defesai-saude.md`  
**Commit auditado:** `d1bfd7e1`  
**Subagent:** Hermes — perfil `frontend-developer` (delegação Agência Agency Agents / PRJ-225)
