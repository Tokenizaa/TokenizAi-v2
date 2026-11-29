# 20 — Plano de Correção UX Frontend: incorporação de componentes Paperclip

**Produto**: TokenizAi V2 (frontend React + Vite, `src/`)
**Referência**: Paperclip instalado (`packages/ui-primitives`, `modules/`) no monorepo pai
**Autor**: Frontend Developer (especialista Agency)
**Status**: Plano — pendente de implementação
**Norma de acesso**: WCAG 2.1 AA; Radix UI como base de comportamento (foco, teclado, overlay, focus trap)

---

## 1. Objetivo e escopo

Analisar o frontend React do TokenizAi v2 (`src/`, `App.tsx`, rotas, componentes), comparar com o frontend/UI do Paperclip instalado (`packages/ui-primitives`, `modules/`), identificar quais componentes Paperclip devem ser incorporados (painel de controle/drawer, drawers, toasts, drawers de tarefas e agentes), mapear rotas e produzir este plano de correção UX com foco em:

1. **Toasts visíveis** — sistema de notificação em fila, substitui o toast único inline de `App.tsx`.
2. **Drawers populados** — drawer de detalhes de tarefa aberto vazio hoje; drawer de agente populado como referência positiva.
3. **Estado preservado na navegação** — filtros, seleção, abas de drawer, grupos expandidos da sidebar e scroll não devem se perder ao trocar de rota.
4. **Acessibilidade** — WCAG 2.1 AA (foco visível, teclado, ARIA, redução de movimento, contraste).

Escopo fora: módulos backend do Paperclip (`modules/chat`, `modules/gateway`, `modules/org`) são de runtime/servidor e não têm equivalente React instalado; não entram no escopo deste plano de UI.

---

## 2. Estado atual — frontend TokenizAi v2 (`src/`)

### 2.1 Mapa de rotas (`src/App.tsx`)

| Rota | View/Componente | Grupo | Observação |
|---|---|---|---|
| `/` (redirect) | `/executivo` | — | Redirect `replace` para cockpit |
| `/executivo` | `ExecutiveView` | Empresa | Cockpit executivo (base de dados demonstrativa) |
| `/projetos` | `ProjectsView` | Portfólio | Recebe `onToast`, `onRefresh` |
| `/clientes` | `CustomersView` | Mercado | |
| `/comercial` | `CommercialView` | Mercado | |
| `/produtos` | `ProductsView` | Portfólio | `onNavigate` para detalhamento |
| `/assinaturas` | `SubscriptionsView` | Mercado | |
| `/financeiro` | `FinanceView` | Gestão | |
| `/relatorios` | `ReportsView` | Gestão | |
| `/biblioteca` | `AgencyLibraryView` | Conhecimento | Catálogo Agency Agents (especialistas) |
| `/admin` | `AdminView` | Sistema | Configurações, tema, movimento reduzido |
| `/monitoramento` | `MonitoringView` | Sistema | |
| `/ia-visao` | `DashboardPage` (`WorkforcePage`) | Operações de IA | Visão geral Hermes |
| `/ia-chat` | `ChatPage` (`WorkforcePage`) | Operações de IA | |
| `/ia-agentes` | `AgentsPage` (`WorkforcePage`) | Operações de IA | Lista de agentes + drawer de agente populado |
| `/ia-agentes/:agentId` | `AgentDetailPage` | Operações de IA | Rota de detalhe por parâmetro |
| `/ia-equipes` | `OrganizationPage` (`WorkforcePage`) | Operações de IA | Org tree Hermes |
| `/ia-tarefas` | `TasksPage` (`WorkforcePage`) | Operações de IA | **Drawer de detalhe aberto vazio (bug)** |
| `/ia-tarefas/:taskId` | `TaskDetailPage` | Operações de IA | Rota de detalhe por parâmetro |
| `/ia-execucoes` | `RunsPage` (`WorkforcePage`) | Operações de IA | |
| `/ia-rotinas` | `RoutinesPage` (`WorkforcePage`) | Operações de IA | |
| `/ia-aprovacoes` | `ApprovalsPage` (`WorkforcePage`) | Operações de IA | |
| `/ia-aprovacoes/:approvalId` | `ApprovalDetailPage` | Operações de IA | |
| `/ia-custos` | `CostsPage` (`WorkforcePage`) | Operações de IA | |
| `*` | 404 inline | — | "Página não encontrada" |

Rotas detalhadas são resolvidas por regex em `AppContent` (`/ia-agentes/`, `/ia-tarefas/`, `/ia-aprovacoes/` → `NavSectionId` correspondente). `WORKFORCE_ROUTES` (11 rotas) e `ENTERPRISE_ROUTES` (10 rotas) mapeiam pathname → `NavSectionId` do `AppShell`.

### 2.2 Componentes existentes (`src/components/ui/Primitives.tsx`)

- `PageHeader`, `SegmentedTabs`, `StatusText`, `UserAvatar`, `DemoNoticeBanner` — componentes internos do TokenizAi, sem equivalente obrigatório no Paperclip.
- `SlideDrawer` — drawer lateral próprio do TokenizAi (não do Paperclip): `role="dialog"`, `aria-modal="true"`, `aria-label`, fechamento com `Escape` e clique no backdrop, `wide` opcional. **Não usa Radix** (não há focus trap gerenciado por Radix, nem portal de overlay padronizado com `DialogOverlay`).
- Nenhum componente `Toast` existe no `src/`.

### 2.3 Toast hoje (regressão UX)

Em `src/App.tsx`, linhas 416-421 e 511-519:

- Estado `toast: string \| null` — **apenas um toast por vez**; um novo substitui o anterior silenciosamente.
- Render inline: `<div role="alert" aria-live="polite">` fixo em `top-4 right-4`, auto-dismiss após **3200ms**, **sem botão de fechar (dismiss)**, sem ícone de severidade, sem fila, sem agrupamento, sem ação (undo/repetir).
- Não há hook global (`useToast`) para que componentes profundamente aninhados disparem toasts sem prop-drilling de `onToast`.

### 2.4 Drawers hoje

| Drawer | Onde | Estado | Problema |
|---|---|---|---|
| Detalhe da tarefa | `HermesTasksPanel` (`SlideDrawer`, `open={Boolean(selectedTaskId)}`) | Abre ao clicar no card, mas **`taskDetail` nunca é preenchido** na seleção do card (`setSelectedTaskId` + `setDrawerTab('detalhes')` apenas; `setTaskDetail` só aparece em `handlePatchTask`). Título cai no fallback `'Detalhes da Tarefa'`, subtitle vazio. | Drawer aberto, conteúdo vazio — usuário não vê dados da tarefa. |
| Criar tarefa | `HermesTasksPanel` (`SlideDrawer`, `open={createOpen}`) | Populado com formulário completo. | OK. |
| Detalhe do agente | `AiOpsView` (`SlideDrawer`, `open={Boolean(selectedAgentId \&\& agentDetail)}`) | Abre apenas quando `agentDetail` está populado via `openAgentProfile` (busca `getAgent` + `getAgentRuntimeState`). | Referência positiva — drawer populado corretamente. |
| (Não existem) | drawers de aprovação, projeto, cliente | — | Não há drawers para esses domínios. |

### 2.5 Estado na navegação (gap)

- Cada `WorkforcePage` re-fetcha `getOverviewBundle()` do Hermes ao montar (`useEffect([load])`). Navegar de `/ia-tarefas` → `/ia-agentes` → `/ia-tarefas` descarta filtros, seleção, aba do drawer e recarrega tudo.
- Filtros (busca, status, agente, projeto), `viewMode`, `selectedTaskId`, `drawerTab` vivem apenas em estado local de componente.
- Sidebar: `expandedGroups` persiste enquanto o componente vive, mas não é sincronizado com URL nem restaurado em recarga.
- Não há uso de `useSearchParams`/`query params` para preservar estado entre rotas.

### 2.6 Acessibilidade (parcial)

- `SlideDrawer`: `role="dialog"`, `aria-modal`, `aria-label`, fechamento `Escape`, backdrop com `aria-hidden="true"`. Pontos fracos: não há focus trap gerenciado (Radix), não há retorno de foco ao fechar, não há annunciação de abertura para leitores de tela além de `aria-modal`.
- Toast: `role="alert"`, `aria-live="polite"` — OK para aviso único, insuficiente para fila.
- `SegmentedTabs`: `role="tablist"`, `role="tab"`, `aria-selected` — OK.
- Selects de status/prioridade/responsável no drawer de tarefa: sem `<label>` associado visível em todos os casos (rótulo acima existe como `div`, não sempre vinculado via `htmlFor`/`id`).
- Nenhuma menção a `prefers-reduced-motion` nos componentes de entrada/saída (animações `animate-in` do toast e drawer não respeitam movimento reduzido).

---

## 3. Comparativo com Paperclip (instalado)

### 3.1 `packages/ui-primitives` (frontend/UI do Paperclip)

Base: **Radix UI + Tailwind CSS 4**, classe utilitária `cn`, declaração explícita de **WCAG 2.1 AA** nos docstrings dos componentes.

| Componente | Existe no Paperclip? | Detalhes da implementação instalada | Aproveitamento no TokenizAi |
|---|---|---|---|
| `Button` | ✅ Sim | `buttonVariants` (cva): default/outline/ghost/danger, sm/md/lg (alvo ≥ 44px), `asChild` (Radix Slot), `aria-disabled`, focus-visible anel 2px | **Adotar** como botão padrão, substituir uso disperso de `button` nativo + `nc-primary-btn` |
| `Dialog` | ✅ Sim | Radix `react-dialog`: overlay, content, title, description, close, focus trap, ESC, clique no overlay, retorno de foco, `aria-labelledby`/`aria-describedby` automático via `useId` | **Adotar** para modais de confirmação (excluir tarefa, aprovação, sair) |
| `Dropdown` | ✅ Sim | Radix `react-dropdown-menu`: trigger/content/item/checkbox/radio/group/label/separator/shortcut/sub, navegação por setas/Home/End/typeahead/ESC, `aria-haspopup`/`aria-expanded` | **Adotar** para menus de ação em cards e tabelas |
| `Drawer` (slide-over lateral) | ❌ Não | Não existe em `ui-primitives` | **Criar** no TokenizAi com base no `SlideDrawer` existente, alinhado ao comportamento do Dialog do Paperclip (portal, focus trap, ESC) |
| `Toast` (notificação sistema) | ❌ Não | Não existe em `ui-primitives` | **Criar** sistema de fila de toasts (referência histórica: doc 04 cita Toast provider no UI antigo do Paperclip) |
| `CommandPalette`, `PageHeader`, `SegmentedTabs`, `StatusText` | ❌ Não | São componentes próprios do TokenizAi | Manter como estão |

### 3.2 `modules/` (Paperclip — backend)

O registro (`modules/registry.ts`) lista 18 módulos (`gateway`, `chat`, `org`, `tasks`, `runtime`, `projects`, `finance`, `commercial`, `marketing`, `products`, `customers`, `people`, `operations`, `agency-library`, `team-composer`, `operational-agents`, `governance`, `admin`), mas **apenas `chat`, `gateway` e `org` existem em disco**. Os módulos `tasks`, `agency-library`, `operational-agents`, etc., não têm frontend React instalado no Paperclip — os drawers de tarefas/agentes/aprovações devem ser construídos no TokenizAi com base nos DTOs Hermes (`HermesTaskDto`, `HermesBotDto`, `HermesApprovalDto` em `src/types/platform.ts`).

Referência histórica (doc `04-ENGENHARIA-REVERSA-PAPERCLIP.md`): UI antiga do Paperclip usava React 19 + Vite, Radix UI + Base UI + Lucide, **17 Context Providers** (Company, LiveUpdates, Theme, Sidebar, Dialog, Toast, etc.) e 300+ componentes. O `Toast` existia como provider — base para recriar o sistema de toasts do TokenizAi.

---

## 4. Componentes a incorporar / criar (plano de UI)

### 4.1 Do Paperclip `ui-primitives` → adotar como está

| Componente | Uso alvo no TokenizAi |
|---|---|
| `Button` (variants + sizes + `asChild`) | Substituir botões dispersos (`nc-primary-btn`, `button` nativo inline) em views enterprise e IA; padronizar alvo de toque ≥ 44px e focus-visible |
| `Dialog` (Root/Trigger/Content/Title/Description/Close/Overlay) | Modais de confirmação: exclusão de tarefa, rejeição de aprovação, logout, reset de dados demonstrativos |
| `Dropdown` (menu de ação) | Ações por linha em tabelas (tarefas, execuções, aprovações, clientes, projetos) e menu de opções do agente |

### 4.2 A criar no TokenizAi (baseado no padrão Paperclip/Radix)

| Componente | Motivação | Especificação mínima |
|---|---|---|
| `Toast` + `useToast` | Substituir toast único de `App.tsx` | Fila de múltiplos toasts, posição `top-4 right-4` (ou `bottom-right`), ícone por severidade (sucesso/atenção/critico/info), `aria-live="polite"`, auto-dismiss configurável, botão "×" de fechar, ação opcional (undo/repetir), pausa ao hover, suporte a `prefers-reduced-motion` |
| `Drawer` (slide-over) | Padronizar drawers de agente/tarefa/aprovação | Portal + overlay, `role="dialog"` `aria-modal`, focus trap (Radix ou equivalente), ESC, clique fora fecha, larguras `sm/md/wide`, animação respeitando `reducedMotion` |

### 4.3 Drawers a preencher (escopo de correção)

| Drawer | Rota | Conteúdo obrigatório |
|---|---|---|
| Detalhe da tarefa | `/ia-tarefas` (Drawer dentro de `TasksPage`/`HermesTasksPanel`) | Título, ID, status, prioridade, responsável, projeto, tarefa-pai, descrição, sub-tarefas, aba Execuções, aba Comentários (placeholders estruturados, não simulados) |
| Criar tarefa | `/ia-tarefas` | Já populado — manter, migrar para `Dialog`/`Drawer` padronizado |
| Detalhe do agente | `/ia-agentes` | Já populado (`AiOpsView`) — manter como referência de qualidade |
| Detalhe da aprovação | `/ia-aprovacoes` | Criar drawer com título, status, solicitante, aprovador, recurso, votos, decisão |
| Detalhe do projeto/cliente | `/projetos`, `/clientes` | Criar drawer de visualização rápida a partir da tabela/cards |

---

## 5. Mapa de rotas vs. módulos Paperclip (equivalência funcional)

| Rota TokenizAi | Módulo Paperclip equivalente (`modules/`) | Status do módulo no disco | Componente UX a aplicar |
|---|---|---|---|
| `/ia-tarefas`, `/ia-tarefas/:taskId` | `tasks` | ❌ não existe | Drawer de tarefa populado + toast de atualização/criação |
| `/ia-agentes`, `/ia-agentes/:agentId` | `operational-agents` / `agency-library` | ❌ não existem | Drawer de agente já populado (referência) |
| `/ia-aprovacoes`, `/ia-aprovacoes/:approvalId` | `governance` | ❌ não existe | Drawer de aprovação a criar + toast de decisão |
| `/projetos` | `projects` | ❌ não existe | Dropdown de ações por linha + toast |
| `/clientes` | `customers` | ❌ não existe | Dropdown de ações + toast |
| `/executivo`, `/financeiro`, `/assinaturas`, … | `finance`, `commercial`, … | ❌ não existem | Manter views atuais, padronizar `Button`/`Dropdown` |

Conclusão: o Paperclip instalado não entrega UI de React para tarefas/agentes/aprovações; a incorporação se limita a `ui-primitives` (Button, Dialog, Dropdown) e à criação local de `Drawer` e `Toast` seguindo o padrão Radix do Paperclip.

---

## 6. Plano de correção UX

### 6.1 Toasts visíveis

1. Criar `src/components/ui/Toast.tsx` com:
   - `ToastProvider` (context) + hook `useToast({ message, type, duration, action, dismissible })`.
   - Tipos: `sucesso`, `atenção`, `crítico`, `info` com ícones (lucide-react) e cores semânticas.
   - Container fixo `top-4 right-4 z-50`, empilhamento com gap, `role="status"`/`aria-live="polite"`.
   - Cada toast: botão de fechar (`×` com `aria-label="Fechar notificação"`), auto-dismiss padrão 4000s (crítico: sem auto-dismiss ou 8000ms), pausa ao hover, ação opcional (ex.: "Desfazer", "Repetir").
   - Animação de entrada/saída que respeita `prefers-reduced-motion` (sem `animate-in` quando reduzido).
2. Substituir o estado `toast` único de `App.tsx` pelo provider, envolvendo `AppContent`.
3. Manter `onToast` prop como camada de compatibilidade nas views existentes, delegando para `useToast` internamente.
4. Critério de aceitação: ao atualizar status de tarefa em `/ia-tarefas`, aparece toast "Tarefa atualizada no Hermes." com botão fechar; abrir outra página e voltar não perde toasts ativos da fila.

### 6.2 Drawers populados

1. **Corrigir drawer de detalhe da tarefa** (`HermesTasksPanel`):
   - Ao clicar/Enter em card, tarefa da linha da tabela ou item de hierarquia: buscar o dto da tarefa já em memória (ou `HermesApi.getTask(taskId)`) e chamar `setTaskDetail(t)` **antes** de `setSelectedTaskId(t.id)`.
   - Abrir drawer apenas se `taskDetail` não-null (`open={Boolean(taskDetail)}`), espelhando o padrão do drawer de agente (`selectedAgentId && agentDetail`).
   - Preencher abas: Detalhes & Delegação (já existente), Comentários (lista vazia estruturada com estado "sem comentários"), Execuções (lista de runs filtradas por `taskId`).
   - Ao fechar drawer, limpar `taskDetail` para não reabrir com dados stale em outra navegação.
2. **Drawer de aprovação** (`/ia-aprovacoes`): criar `SlideDrawer`/`Drawer` populado com dados de `HermesApprovalDto` (título, status, solicitante, aprovador, resourceType/Id, votos, decisão).
3. **Drawer de projeto/cliente**: a partir da tabela/cards de `/projetos` e `/clientes`, drawer de visão rápida (resumo, entregas, interações).
4. Critério de aceitação: nenhum drawer abre com título/conteúdo fallback vazio; todo drawer aberto exibe dados reais do registro selecionado.

### 6.3 Estado preservado na navegação

1. Sincronizar filtros e seleção com **query params** (`useSearchParams`) nas views de lista (`/ia-tarefas`, `/ia-agentes`, `/projetos`, `/clientes`): `?status=`, `?agent=`, `?project=`, `?q=`, `?view=`, `?selected=`.
2. Ao entrar em `/ia-tarefas/:taskId` ou abrir drawer de detalhe, preservar `selectedTaskId`/`tab` via query params para que refresh da página mantenha o drawer aberto.
3. Sidebar: persistir `expandedGroups` e `sidebarCollapsed` em `localStorage` (chave `tokenizai-sidebar-state`) e restaurar na montagem; manter grupo da seção ativa sempre expandido.
4. Evitar re-fetch desnecessário: `WorkforcePageBase` deve manter o bundle em estado enquanto o usuário navega entre seções de IA, recarregando apenas em `onRefresh` explícito ou expiração de cache (stale-while-revalidate simples com timestamp de 60s).
5. Critério de aceitação: navegar `/ia-tarefas` → `/ia-agentes` → `/ia-tarefas` mantém filtros, tarefa selecionada e drawer aberto; recarregar a página com drawer aberto não fecha o drawer.

### 6.4 Acessibilidade (WCAG 2.1 AA)

1. Migrar `SlideDrawer` para comportamento baseado em Radix (`Dialog` do `ui-primitives` ou `react-dialog`): focus trap, fechamento ESC, clique no overlay, retorno de foco ao elemento que abriu.
2. Vincular `<label>` (`htmlFor`/`id`) a todos os selects e inputs dos drawers (status, prioridade, responsável, projeto no drawer de tarefa).
3. Toasts: `role="status"` ou `aria-live="polite"` por item, announcement de abertura/fila para leitores de tela.
4. Teclado: navegação com Tab dentro de drawers e modais; foco visível (≥ 2px anel, contraste 3:1) em todos os botões interativos.
5. `prefers-reduced-motion`: desativar animações de entrada/saída (`animate-in`, `slide-in-from-right`) quando `reducedMotion` for true (estado já rastreado em `App.tsx` via `tokenizai-reduced-motion`).
6. Critério de aceitação: navegação completa por teclado em `/ia-tarefas` (abrir drawer de tarefa, mudar status, fechar) sem mouse; sem erros de axe-core (ou equivalente) nas rotas críticas.

---

## 7. Fases de implementação e critérios de aceitação

| Fase | Entrega | Critério de aceitação |
|---|---|---|
| 1 | `Toast` provider + `useToast`; remover toast único de `App.tsx` | Vários toasts simultâneos; botão fechar; auto-dismiss; `aria-live` |
| 2 | `Drawer` padronizado (portal, focus trap, ESC, `reducedMotion`) | `HermesTasksPanel` e `AiOpsView` usam o mesmo componente base |
| 3 | Correção drawer de tarefa populado + drawer de aprovação | Nenhum drawer abre vazio; dados reais do Hermes |
| 4 | Estado em query params + `localStorage` (sidebar, bundle cache) | Navegação ida/volta preserva filtros, seleção e drawer aberto |
| 5 | Acessibilidade: labels, focus trap, teclado, movimento reduzido | Navegação 100% por teclado em rotas críticas; contraste OK |

---

## 8. Checklist de implementação

- [ ] Criar `src/components/ui/Toast.tsx` + `ToastProvider`/`useToast`
- [ ] Substituir estado `toast` de `App.tsx` pelo provider (manter prop `onToast` como camada compat)
- [ ] Criar `src/components/ui/Drawer.tsx` com foco trap (Radix), ESC, overlay, `reducedMotion`
- [ ] Corrigir `HermesTasksPanel`: preencher `taskDetail` antes de abrir drawer; abas Comentários/Execuções preenchidas
- [ ] Criar drawer de aprovação em `/ia-aprovacoes`
- [ ] Sincronizar filtros/seleção com query params (`useSearchParams`) em listas
- [ ] Persistir `expandedGroups`/`sidebarCollapsed` em `localStorage`
- [ ] Cache simples do bundle `WorkforcePageBase` (evitar re-fetch entre seções IA)
- [ ] Auditar labels de inputs/selects nos drawers (`htmlFor`/`id`)
- [ ] Testar navegação por teclado em `/ia-tarefas`, `/ia-agentes`, `/ia-aprovacoes`
- [ ] Verificar `prefers-reduced-motion` desativa animações de toast/drawer

---

**Documentos relacionados** (documentação institucional): `16-MAPEAMENTO-ARQUITETURA-PAPERCLIP-TOKENIZAI.md`, `04-ENGENHARIA-REVERSA-PAPERCLIP.md`, `17-PLANO-BACKEND-PAPERCLIP-TOKENIZAI.md`.
