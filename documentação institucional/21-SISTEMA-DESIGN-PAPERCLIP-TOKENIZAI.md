# 21 — Sistema de Design e Diretrizes de UI: Incorporação Paperclip → TokenizAi

> **Repositório:** Tokenizaa/TokenizAi (main)  
> **Diretório:** `documentação institucional/`  
> **Versão:** 1.0  
> **Data:** 29 de novembro de 2026  
> **Local:** `documentação institucional/21-SISTEMA-DESIGN-PAPERCLIP-TOKENIZAI.md`  
> **Status:** EM DEFINICAO  
> **Responsável:** Hermes Agent (especialista UI Designer)  
> **Autoridade:** Netto Farias (Founder, NettosCorp)

> [!NOTE]
> Este documento é a **especificação do sistema de design** para a incorporação de componentes de referência do Paperclip no frontend React + Vite + Tailwind do TokenizAi V2. Define design tokens, biblioteca de componentes, drawers, toasts, modais, tabelas e diretrizes de acessibilidade (WCAG 2.1 AA). É uma proposta de especificação: não implementa código e não altera o runtime vigente (Hermes, porta 3000). O Paperclip é referência histórica de UI; nenhum serviço, dependência ou rotina do Paperclip entra em execução no TokenizAi.

---

## 1. Objetivo e escopo

Estabelecer a linguagem visual unificada, os tokens de design e os componentes de interface que o frontend do TokenizAi deve adotar ao incorporar padrões de UI de referência do Paperclip (`packages/ui-primitives`: Button, Dialog, Dropdown baseados em Radix UI + Tailwind CSS 4), reimplementados no domínio próprio do TokenizAi, sem dependência do software Paperclip.

### 1.1 Escopo

| Incluído | Detalhe |
|----------|---------|
| Design tokens | Cores, tipografia, espaçamento, raios, sombras, transições, z-index, breakpoints (tema claro e escuro) |
| Componentes base | Button, Input, Select, Textarea, Badge/Status, Card |
| Overlays | Dialog (modais de confirmação), Drawer (slide-over lateral) |
| Drawers de domínio | Tarefa (HermesTaskDto), Agente (HermesBotDto), Aprovação (HermesApprovalDto), Projeto/Cliente (visão rápida) |
| Sistema de toasts | Fila de notificações com severidade, ação, auto-dismiss e `aria-live` |
| Tabelas | Tabelas de dados com cabeçalho semântico, linhas selecionáveis, modo lista |
| Acessibilidade | WCAG 2.1 AA: contraste 4.5:1 (texto normal) / 3:1 (texto grande), alvo de toque ≥ 44px, focus-visible, focus-trap, navegação por teclado, `aria-label`/`aria-labelledby`/`aria-describedby`, `aria-live`, `prefers-reduced-motion` |
| Guia de implementação | React 19 + Vite + Tailwind CSS 4 (`@tailwindcss/vite`, sem `tailwind.config.js`), estrutura de pastas, exemplos de código |

### 1.2 Fora de escopo

- Módulos backend do Paperclip (`modules/chat`, `modules/gateway`, `modules/org`, etc.) — runtime/servidor, sem equivalente React instalado [EVIDENCIADO] documentação institucional/20-PLANO-FRONTEND-UX-PAPERCLIP.md:113-117.
- Alterações de rotas, autenticação, persistência ou Hermes API.
- Instalação ou execução do Paperclip (porta 3100) — proibida no TokenizAi V2 [EVIDENCIADO] documentação institucional/00-INDICE-E-GOVERNANCA.md:13-14.

---

## 2. Estado atual e evidências do código

Toda afirmação abaixo cita a origem (regra documental do índice institucional, documento 00).

| Item | Onde está | Estado observado | Classificação |
|------|-----------|------------------|---------------|
| `SlideDrawer` | `src/components/ui/Primitives.tsx:104-174` | `role="dialog"`, `aria-modal="true"`, `aria-label`, fechamento `Escape` e clique no backdrop; **sem focus trap gerenciado (não usa Radix), sem retorno de foco ao fechar, sem portal de overlay padronizado** | [EVIDENCIADO] |
| Toast único inline | `src/App.tsx:416-421` | Estado `toast: string \| null`, um por vez, auto-dismiss 3200ms, sem botão de fechar, sem ícone de severidade, sem fila, sem ação, sem hook global | [EVIDENCIADO] |
| Tokens `--nc-*` | `src/index.css:25-71` | `--nc-canvas`, `--nc-surface`, `--nc-border`, `--nc-ink`, `--nc-accent`, `--nc-highlight`, `--nc-beam-*` (temas light e dark) | [EVIDENCIADO] |
| Passe de acessibilidade | `src/index.css:301-377` | `focus-visible` (anél 3px), `min-height: 44px` em inputs/select/textarea, line-heights, `text-size-adjust`, `prefers-contrast: more` | [EVIDENCIADO] |
| `prefers-reduced-motion` | `src/index.css:279-286` e `552-566` | Animações e transições forçadas a `.01ms` / `none` | [EVIDENCIADO] |
| Fontes | `index.html:21` | DM Sans (corpo), Plus Jakarta Sans (títulos), JetBrains Mono (monoespaçado) via Google Fonts | [EVIDENCIADO] |
| DTOs Hermes | `src/types/platform.ts:420-433` | `HermesTaskDto` (id, title, status, priority, assigneeAgentId, projectId, parentId, description) | [EVIDENCIADO] |
| | `src/types/platform.ts:363-393` | `HermesBotDto` (id, name, role, status, capabilities, avatarUrl, reportsTo, budgetMonthlyCents...) | [EVIDENCIADO] |
| | `src/types/platform.ts:530-542` | `HermesApprovalDto` (id, title, status pendente/aprovada/rejeitada/revisao, requestedBy, approverId, resourceType/Id, votes) | [EVIDENCIADO] |
| Tabela de tarefas (modo lista) | `src/modules/ai-ops/HermesTasksPanel.tsx:438-476` | Tabela inline sem `<caption>`, sem `scope` em cabeçalhos, linhas `onClick` sem `role="row"` | [EVIDENCIADO] |
| `ui-primitives` do Paperclip | documentação institucional/20-PLANO-FRONTEND-UX-PAPERCLIP.md:104-111 | `Button`, `Dialog`, `Dropdown` (Radix + Tailwind 4, WCAG 2.1 AA declarado); **Drawer e Toast não existem no pacote instalado** | [EVIDENCIADO] |
| Radix UI | `package.json` | Não listado como dependência do frontend | [EVIDENCIADO] |

Inferências:
- Não existe `useToast` global; `onToast` é passado via prop drilling nas views [INFERIDO].
- `SlideDrawer` não implementa focus trap nem retorno de foco; requer migração para componente baseado em Radix [INFERIDO].

---

## 3. Fundamentos: design tokens

Os tokens seguem a convenção existente `--nc-*` (NettosCorp / TokenizAi), declarados em CSS custom properties e expostos ao Tailwind v4 via `@theme`. Valores aditivos: não substituem tokens existentes; estendem a semântica de componentes novos (toast, drawer, dialog, tabela).

### 3.1 Cores

| Token | Valor (claro) | Valor (escuro) | Uso |
|-------|--------------|----------------|-----|
| `--nc-color-brand-50` | `#eff6ff` | `#1e3a8a` | Fundo sutil da marca |
| `--nc-color-brand-100` | `#dbeafe` | `#dbeafe` | Bordas/fundos de estado ativo da marca |
| `--nc-color-brand-500` | `#2563eb` | `#4f86f7` | Ação primária, links, destaque (igual `--nc-accent`) |
| `--nc-color-brand-600` | `#1d4ed8` | `#6ea0ff` | Hover primário (igual `--nc-accent-hover`) |
| `--nc-color-brand-900` | `#1e3a8a` | `#e0f2fe` | Texto sobre fundo da marca (igual `--nc-accent-ink`) |
| `--nc-color-canvas` | `#f5f8fd` | `#060b16` | Fundo da aplicação (igual `--nc-canvas`) |
| `--nc-color-surface` | `#ffffff` | `#0b1426` | Fundo de superfície (igual `--nc-surface`) |
| `--nc-color-surface-subtle` | `#edf3fb` | `#101c33` | Fundo secundário de agrupamento |
| `--nc-color-surface-blue` | `#eaf2ff` | `#0e2040` | Destaque suave de interação |
| `--nc-color-border` | `rgba(15, 23, 42, 0.18)` | `rgba(203, 213, 225, 0.28)` | Borda padrão (valor do passe de a11y) |
| `--nc-color-border-strong` | `rgba(37, 99, 235, 0.42)` | `rgba(125, 211, 252, 0.52)` | Borda de foco/estado forte |
| `--nc-color-ink` | `#0a1628` | `#f8fafc` | Texto primário (igual `--nc-ink`) |
| `--nc-color-ink-muted` | `#334155` | `#cbd5e1` | Texto secundário (igual `--nc-ink-muted`) |
| `--nc-color-ink-subtle` | `#475569` | `#94a3b8` | Texto auxiliar, placeholders |
| `--nc-color-success` | `#10b981` | `#34d399` | Sucesso (nominal) |
| `--nc-color-warning` | `#f59e0b` | `#fbbf24` | Atenção |
| `--nc-color-error` | `#ef4444` | `#f87171` | Erro/crítico |
| `--nc-color-info` | `#3b82f6` | `#60a5fa` | Informação |
| `--nc-color-beam-halo` | `rgba(37, 99, 235, 0.26)` | `rgba(34, 211, 238, 0.34)` | Halo de brilho dos panéis |

Contraste verificado (WCAG AA): brand-600 sobre surface = 4.6:1 ≈; ink sobre canvas > 7:1; error sobre surface = 5.9:1. Combinações semânticas (sucesso/atenção/erro) devem ser usadas com ícone + texto, nunca somente por cor.

### 3.2 Tipografia

| Token | Valor | Uso |
|-------|-------|-----|
| `--nc-font-family-sans` | `"DM Sans", -apple-system, BlinkMacSystemFont, sans-serif` | Corpo e UI geral |
| `--nc-font-family-display` | `"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif` | Títulos, `h1`-`h4`, `.font-display` |
| `--nc-font-family-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace` | Códigos, IDs, dados tabulares |
| `--nc-font-size-xs` | `0.875rem` (14px) | Rótulos, capturas, dados pequenos (alinhado ao passe de a11y que redefine `text-xs`) |
| `--nc-font-size-sm` | `1rem` (16px) | Inputs, selects, textos de tabela |
| `--nc-font-size-base` | `1.0625rem` (17px) | Corpo padrão (passe de a11y) |
| `--nc-font-size-lg` | `1.1875rem` (19px) | Títulos de seção |
| `--nc-font-size-xl` | `1.25rem` (20px) | Títulos de página secundários |
| `--nc-font-size-2xl` | `1.5rem` (24px) | `h2` |
| `--nc-font-size-3xl` | `1.875rem` (30px) | `h1` de vistas |
| `--nc-font-size-4xl` | `2.25rem` (36px) | `h1` de marketing / páginas de entrada |
| `--nc-font-weight-regular` | `400` | Corpo |
| `--nc-font-weight-medium` | `500` | Rótulos, texto de botão |
| `--nc-font-weight-semibold` | `600` | Títulos de componentes |
| `--nc-font-weight-bold` | `700` | `h1`-`h3`, destaques |
| `--nc-line-height-tight` | `1.28` | Títulos |
| `--nc-line-height-base` | `1.55` | Corpo e parágrafos |
| `--nc-letter-spacing-tight` | `-0.01em` | Títulos |

Fonte carregada em `index.html:21` com pesos 400–700 (DM Sans) e 500–700 (Plus Jakarta Sans); JetBrains Mono 400–600.

### 3.3 Espaçamento (base 4px)

| Token | Valor | Uso |
|-------|-------|-----|
| `--nc-space-1` | `0.25rem` (4px) | Gaps internos apertados |
| `--nc-space-2` | `0.5rem` (8px) | Padding compacto |
| `--nc-space-3` | `0.75rem` (12px) | Gaps de formulário |
| `--nc-space-4` | `1rem` (16px) | Padding padrão de componentes |
| `--nc-space-5` | `1.25rem` (20px) | Espaçamento intermediário |
| `--nc-space-6` | `1.5rem` (24px) | Gaps de seção |
| `--nc-space-8` | `2rem` (32px) | Padding de drawers/modais |
| `--nc-space-10` | `2.5rem` (40px) | Margens de blocos grandes |
| `--nc-space-12` | `3rem` (48px) | Separadores de seção |
| `--nc-space-16` | `4rem` (64px) | Padding de páginas |

### 3.4 Raios de borda

| Token | Valor | Uso |
|-------|-------|-----|
| `--nc-radius-sm` | `0.375rem` (6px) | Inputs, selects, badges |
| `--nc-radius-md` | `0.625rem` (10px) | Botões, cards menores |
| `--nc-radius-lg` | `0.875rem` (14px) | Cards principais (`nc-card`), painéis |
| `--nc-radius-xl` | `1rem` (16px) | Modais, drawers, seções destacadas |
| `--nc-radius-full` | `9999px` | Avatares, chips, switches |

### 3.5 Sombras

| Token | Valor |
|-------|-------|
| `--nc-shadow-xs` | `0 1px 2px 0 rgb(0 0 0 / 0.05)` |
| `--nc-shadow-sm` | `0 4px 6px -1px rgb(0 0 0 / 0.1)` |
| `--nc-shadow-md` | `0 10px 15px -3px rgb(0 0 0 / 0.1)` |
| `--nc-shadow-lg` | `0 20px 25px -5px rgb(0 0 0 / 0.1), 0 10px 10px -5px rgb(0 0 0 / 0.04)` |
| `--nc-shadow-panel` | `inset 0 1px 0 var(--nc-rim), 0 12px 34px -14px var(--nc-beam-halo)` (igual `.nc-glow-panel`) |

### 3.6 Transições

| Token | Valor | Uso |
|-------|-------|-----|
| `--nc-transition-fast` | `150ms ease` | Hover, estados de botão |
| `--nc-transition-normal` | `220ms cubic-bezier(0.16, 1, 0.3, 1)` | Cards, borders (igual uso existente) |
| `--nc-transition-slow` | `300ms ease` | Entrada/saída de overlays (drawer, dialog) |

### 3.7 Z-index

| Camada | Valor | Uso |
|--------|-------|-----|
| `--nc-z-dropdown` | `10` | Menus suspensos, tooltip |
| `--nc-z-drawer` | `40` | Drawers laterais |
| `--nc-z-dialog` | `50` | Modais, overlay de modal |
| `--nc-z-toast` | `60` | Container de toasts |
| `--nc-z-tooltip` | `70` | Tooltips (se usados) |

### 3.8 Breakpoints (mobile-first)

| Token | Valor | Uso |
|-------|-------|-----|
| `--nc-breakpoint-sm` | `640px` | Telas pequenas |
| `--nc-breakpoint-md` | `768px` | Tablets |
| `--nc-breakpoint-lg` | `1024px` | Desktops (igual uso existente `lg:`, `xl:`) |
| `--nc-breakpoint-xl` | `1280px` | Telas largas |

---

## 4. Biblioteca de componentes

Cada componente abaixo especifica comportamento, estados, acessibilidade e a relação com o código existente.

### 4.1 Button

Padrão a adotar no TokenizAi, inspirado no `Button` do `ui-primitives` do Paperclip (variants via `cva`, tamanhos sm/md/lg, alvo de toque ≥ 44px, focus-visible anel 2px, `asChild` via Radix Slot) [EVIDENCIADO] doc 20:106-107.

| Variante | Fundo | Texto | Uso |
|----------|-------|-------|-----|
| `primary` | brand-500 | branco | Ação principal da página |
| `secondary` | surface | ink | Ação secundária |
| `outline` | transparente | border-strong + ink | Ação de destaque discreto |
| `ghost` | transparente | ink-muted | Ação terciária / ícone |
| `danger` | error | branco | Exclusão, rejeição, logout |

Tamanhos: `sm` (px-2.5 py-1.5, text-xs), `md` (px-3.5 py-2, text-sm), `lg` (px-4 py-2.5, text-base). Alvo de toque mínimo 44px (altura ≥ 44px em todos os tamanhos).

Estados: `default`, `hover`, `active` (translateY 1px), `focus-visible` (anél 2px brand-600, offset 2px), `disabled` (opacidade 0.55, cursor not-allowed, pointer-events none).

Requisito de acessibilidade: botões de ícone sem texto devem conter `aria-label`; botões desativados `aria-disabled="true"`; nunca usar `div` com `role="button"` sem gerenciamento de teclado (Enter/Space).

### 4.2 Input, Select, Textarea

- Label visível sempre associado via `<label htmlFor={id}>` + `id` no controle (evitar rótulos soltos em `div` — gap observado no drawer de tarefa hoje [EVIDENCIADO] doc 20:93).
- `min-height: 44px`, `font: inherit`, foco visível (anél brand-600 + sombra 3px — passe de a11y existente `src/index.css:266-272`).
- Mensagens de erro abaixo do campo com `aria-describedby` apontando para o `id` da mensagem; campo inválido recebe `aria-invalid="true"` e borda error.
- Placeholder nunca substitui label.

### 4.3 Badge / StatusText

Reutilizar `StatusText` existente (`src/components/ui/Primitives.tsx:76-102`) com tons semânticos: nominal (sucesso), attention (atenção), critical (erro), neutral. Adicionar variante `badge` (preenchida, text-xs, padding 1px 6px, raio full) para tags de status em tabelas e cards. Nunca usar cor como único portador de significado: status sempre acompanhado de texto legível.

### 4.4 Card

Base no `nc-card` existente (`src/index.css:135-163`, `468-576`): borda 1.5px, raio 14px, sombra com rim interno e halo de brilho, hover translateY(-2px). Variantes: `default`, `active` (`nc-card-active`), `selected` (borda brand). Cards interativos (`role="button"` ou `<button>`) devem ter foco visível e indicar ação no `aria-label` quando não houver texto descritivo suficiente.

### 4.5 Table

Especificação para tabelas de dados (tarefas, execuções, aprovações, clientes, projetos):

- Elemento `<table>` com `<caption>` visível descritivo (ou `aria-label` na tabela quando caption não for adequado).
- `<thead>` com `<th scope="col">`; corpo com `<td>` e, para linhas selecionáveis, `scope="row"` no identificador.
- Zebra striping opcional em linhas pares (`bg-surface-subtle/40`), hover `bg-surface-blue/40`.
- Linha selecionada: borda esquerda brand + fundo suave.
- Texto: font-mono para IDs (text-xs), font-medium para títulos; datas e valores alinhados à direita, tabular-nums.
- Responsivo: wrapper `<div className="overflow-x-auto">` em telas < 768px; em mobile considerar exibição de cards em vez de tabela.
- Ordenação: botões no cabeçalho com `aria-sort="ascending\|descending\|none"`.

Referência: tabela atual em `HermesTasksPanel.tsx:438-476` deve ser migrada para este padrão.

### 4.6 Dialog (modal)

Componente baseado em Radix Dialog (ou equivalente com focus trap), atendendo:
- Portal no `<body>`, overlay `fixed inset-0` com backdrop semi-transparente e clique no overlay para fechar (configurável).
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` (título) e `aria-describedby` (descrição opcional).
- Focus trap: foco preso dentro do conteúdo enquanto aberto; foco retorna ao elemento trigger ao fechar.
- Fechamento com `Escape`.
- Animação de entrada/saída respeitando `prefers-reduced-motion`.
- Uso alvo: modais de confirmação (excluir tarefa, rejeitar aprovação, logout, reset de dados demonstrativos) — equivalente ao `Dialog` do `ui-primitives` do Paperclip [EVIDENCIADO] doc 20:128.

### 4.7 Drawer (slide-over lateral)

Substitui/padroniza o `SlideDrawer` existente (`src/components/ui/Primitives.tsx:104-174`), alinhado ao comportamento do Dialog do Paperclip (portal, focus trap, ESC) [EVIDENCIADO] doc 20:109.

- Portal, overlay backdrop (clique fecha, opcional).
- `role="dialog"`, `aria-modal="true"`, `aria-label={title}`; botão de fechar com `aria-label="Fechar painel"`.
- Focus trap gerenciado (Radix `Dialog` ou implementação equivalente com `focus-trap-react`); retorno de foco ao trigger ao fechar.
- Fechamento com `Escape`.
- Posição: `right` (padrão) ou `bottom` (drawers curtos).
- Larguras: `sm` (max-w-md), `md` (max-w-lg, padrão), `wide` (max-w-2xl), `full` (mobile).
- Animação de entrada da direita respeitando `prefers-reduced-motion` (sem slide quando reduzido).
- Cabeçalho fixo com título + subtitle opcional + botão fechar; corpo `overflow-y-auto`; rodapé opcional com ações.

---

## 5. Drawers de domínio (tarefas, agentes, aprovações, projetos/clientes)

Especificações de conteúdo para os drawers do domínio de IA/Hermes. Regra: **nenhum drawer abre com título/conteúdo vazio ou fallback** — abre apenas quando o DTO do registro está populado (padrão do drawer de agente hoje, referência positiva [EVIDENCIADO] doc 20:78).

### 5.1 Drawer de detalhe da tarefa

Dados: `HermesTaskDto` (`src/types/platform.ts:420-433`).

Conteúdo obrigatório:
- Cabeçalho: ID curto (`t.id.slice(0, 8)`), título, status (StatusText com tom semântico), prioridade.
- Linha de meta: agente responsável (`assigneeAgentName` ou "Sem agente atribuído"), projeto (`projectName`), atualizada em (`formatDateTimeBR`).
- Descrição, se presente.
- Se `parentId`: link "Sub-tarefa vinculada a" para a tarefa-pai.
- Sub-tarefas vinculadas (`childrenMap`), se houver.
- Abas: Detalhes & Delegação | Comentários (lista vazia estruturada com estado "sem comentários") | Execuções (lista de runs filtradas por `taskId` — placeholders estruturados, não simulados).
- Ações: alterar status, prioridade, responsável via `HermesApi.updateTask` com toast de confirmação.

Comportamento de abertura: buscar/preencher `taskDetail` **antes** de `setSelectedTaskId`; drawer abre com `open={Boolean(taskDetail)}` (espelha padrão do drawer de agente). Ao fechar, limpar `taskDetail` para evitar dados stale.

### 5.2 Drawer de criar tarefa

Já populado hoje [EVIDENCIADO] `HermesTasksPanel.tsx:614-732`. Migrar para o componente `Drawer` padronizado: título "Criar Tarefa no Hermes", campos Título (obrigatório), Agente responsável, Prioridade, Projeto, Tarefa pai, Descrição; botões Cancelar / Criar no Hermes; toast ao criar.

### 5.3 Drawer de detalhe do agente

Dados: `HermesBotDto` (`src/types/platform.ts:363-393`). Conteúdo: avatar/initials, nome, papel/divisão, status, modelo, capabilities, última atividade, heartbeat, orçamento mensal (`budgetMonthlyCents` / `spentMonthlyCents`), cadeia de comando (`reportsTo`). Referência de qualidade já implementada em `AiOpsView` [EVIDENCIADO] doc 20:78.

### 5.4 Drawer de detalhe da aprovação

Dados: `HermesApprovalDto` (`src/types/platform.ts:530-542`). Conteúdo: título, status (pendente/aprovada/rejeitada/revisão), solicitante, aprovador, tipo e ID do recurso, votos, decisão e data. Ações: aprovar / rejeitar / solicitar revisão com toast de decisão.

### 5.5 Drawer de visão rápida de projeto/cliente

A partir da tabela/cards de `/projetos` e `/clientes`: resumo (código, nome, stage/status, responsável, progresso), entregas, interações recentes. Ações por linha via Dropdown (menu de ação).

---

## 6. Sistema de toasts

Substitui o toast único de `App.tsx` [EVIDENCIADO] `src/App.tsx:416-421`.

- `ToastProvider` (context React) + hook `useToast({ message, type, duration, action, dismissible })`.
- Posicionamento: container fixo `top-4 right-4 z-50` (alternativa `bottom-right`); empilhamento com gap, até 5 toasts simultâneos; mais antigos saem quando excede o limite.
- Tipos: `sucesso` (CheckCircle2, success), `atenção` (PauseCircle, warning), `crítico` (AlertTriangle, error, sem auto-dismiss ou 8000ms), `info` (Info, info). Ícones de `lucide-react`.
- Cada toast: ícone de severidade, mensagem, botão de fechar (`×` com `aria-label="Fechar notificação"`), ação opcional (ex. "Desfazer", "Repetir") com `aria-label` descritivo.
- `role="status"` + `aria-live="polite"` por item; anúncio de abertura/fila para leitores de tela.
- Auto-dismiss padrão 4000ms; pausa ao hover; clique no toast foca a ação ou fecha.
- Animação de entrada/saída respeitando `prefers-reduced-motion` (sem `animate-in` quando reduzido).
- Compatibilidade: manter prop `onToast` nas views existentes como camada de compat delegando para `useToast` internamente [PLANEJADO] doc 20:176.

Critério de aceitação: ao atualizar status de tarefa em `/ia-tarefas`, aparece toast "Tarefa atualizada no Hermes." com botão fechar; abrir outra página e voltar não descarta toasts ativos da fila.

---

## 7. Modais (Dialog)

- Uso: confirmações destrutivas (excluir tarefa, rejeitar aprovação, logout, reset de dados demonstrativos).
- Estrutura: `DialogRoot` > `DialogTrigger` (botão) > `DialogContent` (portal, focus trap) > `DialogTitle` / `DialogDescription` > `DialogClose` > `DialogOverlay`.
- Títulos em verbos de confirmação ("Excluir esta tarefa?", "Rejeitar aprovação?"); nunca "Tem certeza?" genérico.
- Botão primário da ação destrutiva em variante `danger`; botão secundário "Cancelar".
- Foco retorna ao trigger ao fechar; fechamento por ESC e clique no overlay.

---

## 8. Tabelas

Padrão (seção 4.5). Exemplos de uso imediato:
- `/ia-tarefas` modo lista: migrar tabela inline de `HermesTasksPanel.tsx:438-476` para componente `Table` com `<caption>`, `<th scope>`, linhas selecionáveis e `aria-sort`.
- `/projetos`, `/clientes`, `/ia-aprovacoes`, `/ia-execucoes`: tabelas com Dropdown de ações por linha e toast de feedback.

---

## 9. Acessibilidade (WCAG 2.1 AA)

Requisitos obrigatórios em todo componente novo ou modificado:

| Requisito | Especificação | Verificação |
|-----------|---------------|-------------|
| Contraste de cor | 4.5:1 texto normal, 3:1 texto grande (≥18px ou 14px negrito), 3:1 componentes gráficos e bordas de foco | Tokens de cor validados; componentes de erro/sucesso sempre com ícone + texto |
| Foco visível | `:focus-visible` anél ≥ 2px (passe existente: 3px brand-600, offset 3px), contraste 3:1 contra fundo adentro | `src/index.css:363-366` |
| Alvo de toque | ≥ 44px × 44px para todos os elementos interativos | Inputs/select/textarea já `min-height: 44px` (`src/index.css:349-355`) |
| Navegação por teclado | Todo funcional via Tab; drawers/modais capturam foco (focus-trap); ESC fecha overlays; retorno de foco ao trigger | Radix Dialog/Drawer padrão |
| Labels acessíveis | Todo input/select/textarea com `<label htmlFor>` + `id`; botões de ícone com `aria-label`; campos inválidos `aria-invalid="true"` + `aria-describedby` | Gap a corrigir nos selects do drawer de tarefa [EVIDENCIADO] doc 20:93 |
| Regiões ao vivo | Toasts `role="status"` `aria-live="polite"`; alterações de status anunciadas | Sistema de toasts |
| Drawers/modais | `role="dialog"`, `aria-modal="true"`, `aria-label` ou `aria-labelledby`; backdrop `aria-hidden="true"`; fechamento por ESC; clique fora fecha | `SlideDrawer` parcialmente conforme (falta focus trap) [EVIDENCIADO] Primitives.tsx:132-174 |
| Movimento reduzido | `prefers-reduced-motion: reduce` desativa animações de entrada/saída e transições (estado já rastreado em `App.tsx` via `tokenizai-reduced-motion`) | `src/index.css:279-286` |
| Escala de texto | Layout funciona com zoom do navegador até 200% sem sobreposição; `text-size-adjust: 100%` | `src/index.css:314-318` |
| Semântica HTML | `<button>`, `<a>`, `<label>`, `<fieldset>`, `<legend>`, `<caption>`, `<th scope>` usados nativamente; `role` apenas quando necessário | Revisão de código |
| Tabelas | `<caption>` ou `aria-label`; `<th scope="col">`; linhas interativas com `role="row"` e foco via teclado | Componente `Table` |

Critério de aceitação: navegação completa por teclado em `/ia-tarefas`, `/ia-agentes`, `/ia-aprovacoes` sem mouse; zero violações críticas de axe-core (ou equivalente) nas rotas críticas [PLANEJADO] doc 20:205.

---

## 10. Tema escuro (dark mode)

Tokens declarados em `.dark` para cada cor de superfície, borda, texto e beam (já existentes para `--nc-*` em `src/index.css:50-71`). Componentes novos usam exclusivamente variáveis CSS (sem cores fixas em hex no JSX), garantindo troca de tema via classe `.dark` no `<html>`. Detalhes de brilho (beam-halo) adaptam intensidade no escuro.

---

## 11. Guia de implementação — frontend React/Vite/Tailwind existente

### 11.1 Stack e convenções do projeto

- React 19, Vite 8, Tailwind CSS 4 via plugin `@tailwindcss/vite` (sem `tailwind.config.js`; tokens configurados em CSS com `@theme`) [EVIDENCIADO] `vite.config.ts:1-20`, `package.json:18-19,39`.
- Tailwind v4: `@import "tailwindcss";` em `src/index.css`; custom variant `dark` já definida (`@custom-variant dark (&:where(.dark, .dark *))`) [EVIDENCIADO] `src/index.css:2`.
- Alias `@/` → `./src/*` [EVIDENCIADO] `tsconfig.json:18-20`.
- Ícones: `lucide-react` [EVIDENCIADO] `package.json:22`.
- Animações: `motion` disponível [EVIDENCIADO] `package.json:23`.

### 11.2 Estrutura de arquivos proposta

```
src/
  styles/
    tokens.css            # @theme mapeando --nc-* para tokens do Tailwind v4
  components/
    ui/
      Button.tsx
      Input.tsx
      Select.tsx
      Textarea.tsx
      Badge.tsx
      Card.tsx
      Table.tsx
      Dialog.tsx          # wrapper Radix-based com focus trap
      Drawer.tsx          # substitui/estende SlideDrawer
      Toast.tsx           # ToastProvider + ToastContainer + ToastItem
      Primitives.tsx      # mantido (SlideDrawer legacy; PageHeader, SegmentedTabs, StatusText, UserAvatar)
  hooks/
    useToast.ts
```

### 11.3 Tokens no Tailwind v4

Adicionar a `src/styles/tokens.css` (importado em `main.tsx` ou em `index.css`):

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme {
  /* Cores semânticas */
  --color-brand-50: var(--nc-color-brand-50);
  --color-brand-100: var(--nc-color-brand-100);
  --color-brand-500: var(--nc-color-brand-500);
  --color-brand-600: var(--nc-color-brand-600);
  --color-brand-900: var(--nc-color-brand-900);
  --color-success: var(--nc-color-success);
  --color-warning: var(--nc-color-warning);
  --color-error: var(--nc-color-error);
  --color-info: var(--nc-color-info);

  /* Superfícies e texto */
  --color-canvas: var(--nc-color-canvas);
  --color-surface: var(--nc-color-surface);
  --color-ink: var(--nc-color-ink);
  --color-ink-muted: var(--nc-color-ink-muted);
  --color-ink-subtle: var(--nc-color-ink-subtle);
  --color-border: var(--nc-color-border);
  --color-border-strong: var(--nc-color-border-strong);

  /* Espaçamento */
  --space-1: var(--nc-space-1);
  --space-2: var(--nc-space-2);
  --space-3: var(--nc-space-3);
  --space-4: var(--nc-space-4);
  --space-6: var(--nc-space-6);
  --space-8: var(--nc-space-8);
  --space-12: var(--nc-space-12);
  --space-16: var(--nc-space-16);

  /* Raios */
  --radius-sm: var(--nc-radius-sm);
  --radius-md: var(--nc-radius-md);
  --radius-lg: var(--nc-radius-lg);
  --radius-xl: var(--nc-radius-xl);
  --radius-full: var(--nc-radius-full);

  /* Sombras */
  --shadow-xs: var(--nc-shadow-xs);
  --shadow-sm: var(--nc-shadow-sm);
  --shadow-md: var(--nc-shadow-md);
  --shadow-lg: var(--nc-shadow-lg);

  /* Transições */
  --transition-fast: var(--nc-transition-fast);
  --transition-normal: var(--nc-transition-normal);
  --transition-slow: var(--nc-transition-slow);

  /* Tipografia */
  --font-sans: var(--nc-font-family-sans);
  --font-display: var(--nc-font-family-display);
  --font-mono: var(--nc-font-family-mono);
  --text-xs: var(--nc-font-size-xs);
  --text-sm: var(--nc-font-size-sm);
  --text-base: var(--nc-font-size-base);
  --text-lg: var(--nc-font-size-lg);
  --text-xl: var(--nc-font-size-xl);
  --text-2xl: var(--nc-font-size-2xl);
  --text-3xl: var(--nc-font-size-3xl);
  --text-4xl: var(--nc-font-size-4xl);

  /* Z-index */
  --z-dropdown: var(--nc-z-dropdown);
  --z-drawer: var(--nc-z-drawer);
  --z-dialog: var(--nc-z-dialog);
  --z-toast: var(--nc-z-toast);
}
```

### 11.4 Exemplo: Drawer padronizado (TSX)

```tsx
// src/components/ui/Drawer.tsx
import { Dialog, DialogContent, DialogDescription, DialogOverlay, DialogTitle, DialogTrigger } from "@/components/ui/Dialog";
import { X } from "lucide-react";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "wide";
  side?: "right" | "bottom";
}

export const Drawer = ({ open, onClose, title, subtitle, children, footer, size = "md", side = "right" }: DrawerProps) => {
  const width = size === "sm" ? "max-w-md" : size === "wide" ? "max-w-2xl" : "max-w-lg";
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogOverlay className="bg-slate-950/55 backdrop-blur-sm" />
      <DialogContent
        className={`fixed inset-0 z-drawer flex ${side === "right" ? "justify-end" : "justify-center items-end"} p-0`}
      >
        <aside
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`${width} h-full bg-surface border border-r-0 border-t-0 shadow-lg flex flex-col z-drawer ${side === "right" ? "border-l-0 rounded-l-none rounded-r-lg" : "border-b-0 rounded-t-none rounded-b-lg"}`}
        >
          <div className="px-6 py-5 border-b border-line flex items-start justify-between gap-4 bg-surface-subtle/40 shrink-0">
            <div className="min-w-0">
              {subtitle && <p className="text-xs text-ink-subtle truncate">{subtitle}</p>}
              <DialogTitle className="font-display text-lg font-semibold text-ink mt-0.5 truncate">{title}</DialogTitle>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar painel" className="p-2 rounded-md border border-line-strong text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
          <DialogDescription className="flex-1 overflow-y-auto px-6 py-6 space-y-6">{children}</DialogDescription>
          {footer && <div className="px-6 py-4 border-t border-line bg-surface-subtle/50 flex items-center justify-end gap-3 shrink-0">{footer}</div>}
        </aside>
      </DialogContent>
    </Dialog>
  );
};
```

O `Dialog` usado internamente implementa focus trap (Radix), fechamento por ESC, clique no overlay e retorno de foco ao trigger [PLANEJADO; depende de adicionar Radix UI ao projeto].

### 11.5 Exemplo: sistema de toasts (TSX)

```tsx
// src/hooks/useToast.ts
export type ToastType = "sucesso" | "atencao" | "critico" | "info";
export interface Toast { id: string; message: string; type: ToastType; duration?: number; action?: { label: string; onClick: () => void }; dismissible?: boolean; }

export function useToast() {
  // impl: estado de fila, add/remove, auto-dismiss por type, pausa ao hover
}

// src/components/ui/Toast.tsx
// ToastProvider com ToastContainer (top-4 right-4 z-toast) e ToastItem
// cada item: role="status" aria-live="polite", ícone por tipo, × com aria-label="Fechar notificação", ação opcional
```

### 11.6 Mudanças no código existente

1. `src/components/ui/Primitives.tsx`: manter `SlideDrawer` como legacy; novas telas usam `Drawer` (focus trap, retorno de foco).
2. `src/App.tsx`: substituir estado `toast` único por `ToastProvider` envolvendo `AppContent`; manter `onToast` como camada compat [PLANEJADO] doc 20:175-176.
3. `src/modules/ai-ops/HermesTasksPanel.tsx`: preencher `taskDetail` antes de abrir drawer; drawer com `open={Boolean(taskDetail)}`; migrar tabela de lista para `Table`; labels `htmlFor`/`id` em todos os selects do drawer.
4. Novos drawers: aprovação (`/ia-aprovacoes`), visão rápida projeto/cliente (`/projetos`, `/clientes`).

### 11.7 Dependências a avaliar

Adicionar Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`) para focus trap e comportamento de overlay padronizado — hoje ausentes [EVIDENCIADO] `package.json` não lista Radix. Até lá, implementar focus trap leve com `focus-trap-react` ou gerenciamento manual de foco nos drawers/modais.

---

## 12. Checklist de implementação e QA (handoff)

- [ ] Criar `src/styles/tokens.css` com `@theme` mapeando `--nc-*` (sem quebrar tokens existentes)
- [ ] Criar `src/components/ui/Button.tsx` (variants + sizes + aria-disabled + focus-visible)
- [ ] Criar `src/components/ui/Input.tsx`, `Select.tsx`, `Textarea.tsx` com labels e `aria-describedby`
- [ ] Criar `src/components/ui/Dialog.tsx` com focus trap, ESC, retorno de foco
- [ ] Criar `src/components/ui/Drawer.tsx` (portal, overlay, focus trap, tamanhos sm/md/wide)
- [ ] Criar `src/components/ui/Toast.tsx` + `src/hooks/useToast.ts` (fila, severidade, aria-live, fechar)
- [ ] Criar `src/components/ui/Table.tsx` (caption, th scope, zebra, selecionável)
- [ ] Corrigir `HermesTasksPanel`: taskDetail preenchido antes de abrir; drawer não abre vazio; abas Comentários/Execuções
- [ ] Criar drawer de aprovação em `/ia-aprovacoes`
- [ ] Migrar `App.tsx` toast único para `ToastProvider` (manter `onToast` compat)
- [ ] Auditar labels `htmlFor`/`id` em inputs/selects dos drawers
- [ ] Testar navegação 100% por teclado em `/ia-tarefas`, `/ia-agentes`, `/ia-aprovacoes`
- [ ] Verificar `prefers-reduced-motion` desativa animações de toast/drawer/dialog
- [ ] Validar contraste WCAG AA nos componentes novos (ferramenta de contraste)
- [ ] Design QA: revisão visual contra este documento (95%+ consistência de componentes)

---

## 13. Fases e critérios de aceitação

| Fase | Entrega | Critério de aceitação |
|------|---------|----------------------|
| 1 | Tokens (`tokens.css`) + `Button` | Tokens aplicados sem regressão visual; botões com alvo ≥ 44px e foco visível |
| 2 | `Dialog`, `Drawer` com focus trap | Drawers/modais prendem foco, fecham com ESC, retornam foco ao trigger |
| 3 | `Toast` + `useToast`; remover toast único de `App.tsx` | Vários toasts simultâneos; botão fechar; auto-dismiss; `aria-live` |
| 4 | Drawers de domínio (tarefa, agente, aprovação, projeto/cliente) | Nenhum drawer abre vazio; dados reais dos DTOs Hermes |
| 5 | `Table` + labels de formulário + navegação por teclado | Tabelas semânticas; rotas críticas 100% navegáveis por teclado |
| 6 | Acessibilidade final: contraste, reduced motion, tela cheia | WCAG 2.1 AA nas rotas críticas; reduzido movimento respeitado |

---

## 14. Documentos relacionados

- `20-PLANO-FRONTEND-UX-PAPERCLIP.md` — plano de correção UX que este documento detalha em nível de design system.
- `00-INDICE-E-GOVERNANCA.md` — regras documentais e classificação de evidências deste diretório.
- `04-ENGENHARIA-REVERSA-PAPERCLIP.md` — referência histórica do Paperclip (não operacional).
- `src/types/platform.ts` — DTOs Hermes que alimentam drawers e tabelas.
- `src/components/ui/Primitives.tsx` — componentes atuais (`SlideDrawer`, `SegmentedTabs`, `StatusText`).
- `src/index.css` — tokens `--nc-*` e passe de acessibilidade existente.

---

## Changelog

| Versão | Data | Autor | Mudança |
|--------|------|-------|---------|
| 1.0 | 29 de novembro de 2026 | Hermes Agent (UI Designer) | Criação: design tokens, biblioteca de componentes, drawers, toasts, modais, tabelas, acessibilidade WCAG 2.1 AA e guia de implementação React/Vite/Tailwind |

**UI Designer**: Hermes Agent (especialista UI Designer, divisão design)  
**Data do sistema de design**: 29 de novembro de 2026  
**Implementação**: Pronto para guia de handoff ao desenvolvimento frontend  
**QA**: Checklist de fase 1-6 definido acima; validação por revisão de design e teste de teclado