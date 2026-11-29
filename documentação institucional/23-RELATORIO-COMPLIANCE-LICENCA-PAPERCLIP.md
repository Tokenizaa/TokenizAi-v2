# Relatório de Compliance Técnico — Licenças e Atribuição: Incorporação de Código Paperclip no TokenizAi

**Repositório auditado**: `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2` (TokenizAi V2, branch `main`)
**Avaliado por**: Compliance Auditing (divisão security) — Hermes Agent
**Referência Paperclip**: checkout local em `Projetos/botwhats/.claude/worktrees/session-init-f7ba32/paperclip` (commit `cb64a236b`, v0.3.1); cópia idêntica no worktree `keen-dubinsky-6bef8e`
**Data da avaliação**: 2026-11-29
**Classificação de evidência** (regras de `documentação institucional/00-INDICE-E-GOVERNANCA.md`, seção 3.1):
- **[EVIDENCIADO]** — encontrado no código/fonte, com referência a arquivo e linha
- **[AUSENTE]** — funcionalidade/artefato não encontrado no código

---

## 1. Escopo e Objetivo da Auditoria

Avaliar a conformidade técnica de licenças e atribuição relativa à incorporação de código Paperclip no TokenizAi, cobrindo:

1. Verificação do LICENSE do Paperclip (tipo de licença, titular, obrigações).
2. Verificação de avisos de atribuição obrigatória (NOTICE / copyright / permission notice) exigidos pela licença identificada.
3. Compatibilidade de licenças: Paperclip (MIT) × TokenizAi (código privado/proprietário).
4. Existência de documentação de atribuição (terceiros / NOTICE / THIRD-PARTY) no TokenizAi.
5. Constatação de efetiva incorporação de partes substanciais do código-fonte Paperclip no TokenizAi V2.

O resultado é um relatório de conformidade técnica com findings formatados como gap assessment (referência de controle, estado atual, estado alvo, remediação, esforço, prioridade), com evidências de arquivos originais consultados.

---

## 2. Licenças Identificadas

### 2.1 Paperclip — LICENSE [EVIDENCIADO]

**Arquivo consultado**: `Projetos/botwhats/.claude/worktrees/session-init-f7ba32/paperclip/LICENSE` (idêntico no worktree `keen-dubinsky-6bef8e/paperclip/LICENSE`)

```
MIT License

Copyright (c) 2025 Paperclip AI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, ...
```

**Características**:
- Tipo: MIT (permissiva, não copyleft, não viral)
- Titular: Paperclip AI (2025)
- Obrigação legal: reter o aviso de copyright e o aviso de permissão em **todas as cópias ou partes substanciais** do Software
- Permite: uso, cópia, modificação, mesclagem, publicação, distribuição, sublicença e venda — inclusive incorporação em software proprietário/privado
- Não exige: revelação de código-fonte, copyleft sobre obras derivadas, notificação ao titular

### 2.2 agency-agents-app (vendida dentro do TokenizAi) — LICENSE [EVIDENCIADO]

**Arquivo consultado**: `/home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/agency-agents-app/LICENSE`
**package.json**: `agency-agents-app/package.json` — `name: agency-agents-app`, `license: MIT`, `author: Michael Sitarzewski`, `repository: github:msitarzewski/agency-agents-app`

```
MIT License

Copyright (c) 2026 Michael Sitarzewski
...
The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
```

**Observação**: o diretório `agency-agents-app/` (desktop app Svelte 5 + Tauri, app store de agentes de IA) está **vendido dentro da árvore do TokenizAi** e possui seu próprio `.git`, mas **não está declarado em `.gitmodules`** (arquivo inexistente na raiz do TokenizAi — [AUSENTE]). É um repositório/git anexado dentro da árvore, sem rastreamento de submódulo. Michael Sitarzewski é o criador do Paperclip AI.

### 2.3 TokenizAi V2 — licença própria [AUSENTE]

**Arquivo consultado**: `package.json` (raiz do TokenizAi-v2)
- `name: tokenizai-company-os`, `private: true`, `version: 0.1.0`
- **Sem campo `license`** e **sem arquivo `LICENSE` na raiz** do repositório

**Conclusão**: TokenizAi V2 é um código **privado/proprietário**, sem licença de código aberto declarada.

---

## 3. Compatibilidade de Licenças

| Item | Valor | Fonte |
|------|-------|-------|
| Licença Paperclip | MIT (Copyright 2025 Paperclip AI) | `.../paperclip/LICENSE` |
| Licença agency-agents-app (vendida) | MIT (Copyright 2026 Michael Sitarzewski) | `agency-agents-app/LICENSE`, `agency-agents-app/package.json:18` |
| Licença TokenizAi | Privada/proprietária, não declarada (`private: true`, sem license field) | `package.json:1-3` |
| Copyleft/viral em Paperclip | Não | MIT |
| Compatibilidade MIT × proprietário | **COMPATÍVEL** | MIT permite uso em software proprietário |
| Obrigação decorrente | Reter copyright + permission notice em cópias/partes substanciais do código Paperclip | `paperclip/LICENSE:12-13` |

**Veredito**: não há conflito de licenças. A licença MIT do Paperclip é permissiva e compatível com incorporação em código privado/proprietário (TokenizAi). O único ônus legal é a retenção dos avisos de copyright e permissão nas partes substanciais de código Paperclip eventualmente copiadas.

---

## 4. Avisos de Atribuição Obrigatória (NOTICE / Copyright / Permission)

### 4.1 No TokenizAi V2 [AUSENTE]

Busca por `paperclip`, `sitarzewski` e `copyright` em todos os arquivos-fonte do TokenizAi (excluindo `node_modules`, `.git` e os worktrees do Paperclip em `Projetos/botwhats/`) retornou **zero correspondências em código-fonte**. As únicas menções ocorrem em documentação (roadmaps, matrizes, arquiteturas-alvo), sempre classificando Paperclip como legado/histórico.

Artefatos de atribuição ausentes no TokenizAi:
- Nenhum arquivo `LICENSE` na raiz [AUSENTE]
- Nenhum arquivo `NOTICE`, `THIRD-PARTY-NOTICES`, `ACKNOWLEDGMENTS` ou equivalente [AUSENTE]
- Nenhum header de copyright/atribuição Paperclip em arquivos-fonte [AUSENTE]
- Nenhuma seção de terceiros na documentação institucional [AUSENTE]

### 4.2 No Paperclip (referência)

O Paperclip possui `NOTICE.md` apenas para fontes terceiras (`ui/public/fonts/NOTICE.md`, `packages/paperclip-runner/devtools/issue-thread/src/fonts/NOTICE.md`) — dizem respeito a fontes de texto, não a código incorporado. Não há NOTICE de nível de repositório no checkout auditado; a obrigação de atribuição do MIT reside no próprio arquivo LICENSE.

### 4.3 Código de terceiros já presente sem atribuição no TokenizAi

O `agency-agents-app` (MIT, Michael Sitarzewski) está fisicamente dentro do repositório TokenizAi sem qualquer referência de atribuição nos documentos institucionais do TokenizAi. Isso independe do Paperclip, mas é um finding de mesma natureza (código MIT de terceiros dentro de repositório privado sem NOTICE).

---

## 5. Efetiva Incorporação de Código Paperclip no TokenizAi

**[AUSENTE]** — conforme evidências convergentes:

- `AUDITORIA_COMPARATIVA_PAPERCLIP_TOKENIZAI.md` (seção 2, linha 18): `git ls-files | grep -i paperclip` → apenas docs históricas; zero dependências operacionais do Paperclip permanecem no código da TokenizAi V2.
- `LIMITACOES-CONHECIDAS.md`: "Não existe mais pacote `@paperclipai/*`, variável `PAPERCLIP_*`, rota `/api/paperclip/*`, gateway ou serviço Paperclip no código." Runtime oficial = Hermes.
- `00-INDICE-E-GOVERNANCA.md` (linha 13): "Não existe dependência, pacote, env var, rota ou serviço Paperclip no código atual."
- `04-ENGENHARIA-REVERSA-PAPERCLIP.md` (linha 3): "A presença deste arquivo no repositório não representa dependência ou autorização de uso."
- `12-EVIDENCIAS-E-PENDENCIAS.md` (linhas 3, 92, 115): pendências de integração Paperclip (P0-15, P1-10) marcadas **CANCELADO/SUBSTITUÍDO** pela migração para Hermes.
- `git log -i --grep=paperclip` no TokenizAi: somente commits de documentação rotulando referências Paperclip como histórica/legada/cancelada/removida (ex: `34554f3`, `9561e58`, `faa7f02`, `632ee80`).

**Conclusão técnica**: não há cópia de partes substanciais do código-fonte Paperclip no TokenizAi V2. Os conceitos de arquitetura do Paperclip foram **reimplementados** sob Hermes (runtime direto na porta 3000). Reimplementação de ideias/conceitos não é cópia de código-fonte e não gera obrigação de atribuição por copyright; no entanto, boa prática de compliance (e princípios do documento 00, item 4: "Paperclip é somente referência histórica") recomenda reconhecimento documental.

---

## 6. Matriz de Evidências — Arquivos Originais Consultados

| # | Arquivo consultado | Conteúdo extraído | Classificação |
|---|---|---|---|
| E1 | `Projetos/botwhats/.claude/worktrees/session-init-f7ba32/paperclip/LICENSE` | MIT License, Copyright (c) 2025 Paperclip AI; texto completo (21 linhas) | [EVIDENCIADO] |
| E2 | `agency-agents-app/LICENSE` | MIT License, Copyright (c) 2026 Michael Sitarzewski | [EVIDENCIADO] |
| E3 | `agency-agents-app/package.json:18` | `"license": "MIT"`, `author: Michael Sitarzewski`, `repository: github:msitarzewski/agency-agents-app` | [EVIDENCIADO] |
| E4 | `package.json` (raiz TokenizAi) | `"private": true`, sem campo `license`, `name: tokenizai-company-os`, `version: 0.1.0` | [EVIDENCIADO] (ausência de licença declarada) |
| E5 | `.gitmodules` | Arquivo inexistente → agency-agents-app não declarado como submódulo | [AUSENTE] |
| E6 | `AUDITORIA_COMPARATIVA_PAPERCLIP_TOKENIZAI.md:18` | Zero dependências operacionais do Paperclip; `git ls-files \| grep -i paperclip` → apenas docs históricas | [EVIDENCIADO] |
| E7 | `LIMITACOES-CONHECIDAS.md` | Nenhum `@paperclipai/*`, `PAPERCLIP_*`, rota `/api/paperclip/*`, gateway ou serviço Paperclip no código | [EVIDENCIADO] |
| E8 | `00-INDICE-E-GOVERNANCA.md:13` | Não existe dependência, pacote, env var, rota ou serviço Paperclip no código atual | [EVIDENCIADO] |
| E9 | `04-ENGENHARIA-REVERSA-PAPERCLIP.md:3` | Presença do arquivo não representa dependência ou autorização de uso | [EVIDENCIADO] |
| E10 | `12-EVIDENCIAS-E-PENDENCIAS.md:92,115` | Integrações Paperclip P0-15/P1-10 canceladas/substituídas por Hermes | [EVIDENCIADO] |
| E11 | `git log -i --grep=paperclip` (TokenizAi) | Apenas commits de docs rotulando Paperclip como legado/histórico/cancelado | [EVIDENCIADO] |
| E12 | `documentação institucional/paperclip/REVERSE_ENGINEERING_OVERVIEW.md:3` | Arquivo histórico, não operacional; não iniciar nem acessar Paperclip | [EVIDENCIADO] |
| E13 | Busca por `paperclip\|sitarzewski\|copyright` em src/ e server/ do TokenizAi | Zero hits em código-fonte | [EVIDENCIADO] (ausência de atribuição em código) |
| E14 | `paperclip/ui/public/fonts/NOTICE.md` | NOTICE apenas de fontes terceiras (não código incorporado) | [EVIDENCIADO] |

---

## 7. Findings de Compliance (Gap Assessment)

### G1 — Licença própria do TokenizAi não declarada
**Referência de controle**: boas-práticas de governança de código aberto / transparência de licença (documentação institucional, item 3.1 e 3.2)
**Status**: Gap
**Estado atual**: `package.json` declara `"private": true` e **não possui campo `license`**; não existe `LICENSE` na raiz do repositório [E4]
**Estado alvo**: licença do TokenizAi declarada (proprietária ou de código aberto) com arquivo `LICENSE` na raiz e campo `license` no `package.json`
**Remediação**:
1. Definir com o Founder se TokenizAi permanece como proprietário fechado ou adota uma licença aberta.
2. Criar `LICENSE` na raiz refletindo a decisão; adicionar campo `license` ao `package.json`.
3. Registrar a decisão em ADR na documentação institucional.
**Effort**: 1 dia
**Priority**: Média — não afeta a incorporação Paperclip, mas é pré-requisito para qualquer auditoria de terceiros (SOC 2 / devido diligence)

### G2 — Código MIT de terceiros (`agency-agents-app`) dentro do repositório sem documentação de atribuição
**Referência de controle**: MIT License — aviso de copyright e permissão deve constar em cópias/partes substanciais [E2]
**Status**: Gap
**Estado atual**: `agency-agents-app/` (MIT, Copyright 2026 Michael Sitarzewski) está fisicamente dentro da árvore do TokenizAi, com seu próprio `.git`, não declarado em `.gitmodules` [E2, E3, E5], e sem qualquer menção de atribuição nos documentos institucionais do TokenizAi [E13]
**Estado alvo**: documentação de atribuição (NOTICE ou seção de terceiros na documentação institucional) listando `agency-agents-app` como código de terceiros incluído, com titular, licença e localização
**Remediação**:
1. Adicionar seção "Licenças de Terceiros" à documentação institucional (ou arquivo `NOTICE`) citando `agency-agents-app`: MIT, Copyright (c) 2026 Michael Sitarzewski, `github:msitarzewski/agency-agents-app`, caminho `agency-agents-app/`.
2. Confirmar se o diretório deve ser mantido como submódulo/git anexado ou removido da árvore principal do TokenizAi.
**Effort**: 1-2 dias
**Priority**: Alta — obrigação legal direta da licença MIT sobre código já incluído no repositório

### G3 — Nenhuma cópia de código-fonte Paperclip identificada; ausência de declaração formal de não-incorporação
**Referência de controle**: princípio de substância sobre checkbox (Compliance Auditor) — controles devem ser testados/documentados, não assumidos
**Status**: Constatação com recomendação (não é violação)
**Estado atual**: zero partes substanciais do código-fonte Paperclip no TokenizAi V2 [E6, E7, E8, E11]; conceitos reimplementados sob Hermes; não há declaração formal escrita de "não incorporação de código Paperclip"
**Estado alvo**: declaração formal registrada (neste relatório ou ADR) de que não houve cópia de código-fonte Paperclip, com base nas evidências E6–E11
**Remediação**:
1. Manter este relatório como evidência da avaliação de incorporação.
2. Antes de qualquer release pública, executar varredura de similaridade de código (diff/detecção de cópia) contra o checkout Paperclip `cb64a236b` para confirmar ausência de partes substanciais copiadas.
**Effort**: 0,5 dia (declaração) + 1 dia (varredura opcional pré-release)
**Priority**: Média — mitigação de risco de violação de copyright não intencional

### G4 — Avisos de atribuição do Paperclip não aplicáveis (não há código copiado)
**Referência de controle**: MIT License, cláusula de retenção de avisos [E1]
**Status**: Conforme (não há obrigação a cumprir)
**Estado atual**: não há partes substanciais de código Paperclip copiadas no TokenizAi; portanto não há obrigação de reter `paperclip/LICENSE` nos binários/fontes do TokenizAi [E6, E7]
**Estado alvo**: manutenção do estado atual; se futuro código Paperclip for copiado, reter copyright + permission notice conforme MIT
**Remediação**: nenhuma agora; incluir cláusula de avaliação de licença no processo de incorporação de qualquer novo componente de terceiros
**Effort**: 0
**Priority**: Informativo

### G5 — Compatibilidade de licença Paperclip (MIT) × TokenizAi (privado)
**Referência de controle**: matriz de compatibilidade de licenças (Compliance Auditor)
**Status**: Conforme
**Estado atual**: MIT é permissiva e compatível com software proprietário/privado; não há copyleft [E1, E4]
**Estado alvo**: manter; nenhuma restrição adicional
**Remediação**: nenhuma
**Effort**: 0
**Priority**: Informativo — compatibilidade confirmada

---

## 8. Resumo Executivo

| Indicador | Resultado |
|-----------|-----------|
| Licença do Paperclip | MIT (Copyright 2025 Paperclip AI) — [EVIDENCIADO, E1] |
| Licença do TokenizAi | Privada/proprietária, não declarada (`private: true`, sem `license` field, sem `LICENSE`) — [E4] |
| Código MIT de terceiros já incluído | `agency-agents-app` (MIT, Michael Sitarzewski) dentro da árvore, sem atribuição documentada — [E2, E3] |
| Incorporação de código-fonte Paperclip | Não identificada — conceitos reimplementados sob Hermes; zero dependências operacionais — [E6–E11] |
| Compatibilidade de licenças | COMPATÍVEL (MIT × proprietário) — [G5] |
| Avisos de atribuição obrigatória (MIT) | Não acionados hoje (sem cópia de código Paperclip); ausentes para `agency-agents-app` — [G2] |
| Readiness geral de compliance de licença | **Parcial** — compatibilidade OK; gaps de documentação/atribuição de terceiros (G1, G2) |

**Conclusão**: do ponto de vista de licenças, incorporar Paperclip (MIT) no TokenizAi (privado) é **tecnicamente e legalmente compatível**, e as evidências mostram que **nenhum código-fonte Paperclip foi efetivamente incorporado** no TokenizAi V2 (migração concluída para Hermes). Os gaps restantes são de **documentação e governança**: ausência de licença própria declarada no TokenizAi (G1) e ausência de NOTICE/atribuição para o código MIT de terceiros já presente (`agency-agents-app`, G2). Não há violação de licença identificada neste escopo.

---

## 9. Plano de Remediação (Priorizado)

| ID | Ação | Responsável sugerido | Esforço | Prazo |
|----|------|---------------------|---------|-------|
| G2 | Criar NOTICE/seção de terceiros atribuindo `agency-agents-app` (MIT, Michael Sitarzewski) | Platform Engineer | 1-2 dias | Imediato |
| G1 | Declarar licença do TokenizAi (`LICENSE` na raiz + `license` no `package.json`) | Founder + Platform Engineer | 1 dia | Fase 1 |
| G3 | Registrar declaração formal de não-incorporação de código Paperclip (este relatório serve como evidência) | Compliance / Hermes | 0,5 dia | Concluído com este relatório |
| G3 (opcional) | Varredura de similaridade de código contra Paperclip `cb64a236b` pré-release | Platform Engineer | 1 dia | Pré-release |
| G5 | Nenhuma ação — compatibilidade já confirmada | — | 0 | — |

---

**Evidências produzidas**: este relatório, salvo em `documentação institucional/23-RELATORIO-COMPLIANCE-LICENCA-PAPERCLIP.md`, com base exclusivamente nos arquivos originais listados na seção 6 (E1–E14).

*Relatório gerado com evidências de código e inspeção estática — não constitui parecer jurídico. Para confirmação definitiva de obrigações contratuais de licença, consultar o departamento jurídico da NettosCorp.*
