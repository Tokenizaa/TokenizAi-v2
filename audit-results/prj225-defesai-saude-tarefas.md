# TAREFAS DE PRÉ-AUDITORIA — PRJ-225 «DefesaI Saúde» (8 agentes da Agency)

ID do projeto: PRJ-225 (id interno: proj-1796009907055; auditoria vinculada: aud-1796009907603)
Nome: DefesaI Saúde
URL do app: https://saude.defesai.com.br/
URL do repo: https://github.com/Tokenizaa/DefesaAi_new
Branch: main (não informado no contexto — confirmar no GitHub antes de concluir)
Commit: d1bfd7e1
Linguagens: TypeScript
Frameworks: Cloudflare Workers
Estrutura de diretórios: a recuperar do repo durante a auditoria (não informada no contexto)
Documentação: a recuperar do repo durante a auditoria (não informada no contexto)
Restrição LGPD: usar apenas dados sintéticos; nenhum dado real de saúde ou de pagamento
Atenção: apesar do nome, o repositório é um payment gateway (PagBank/GGPIXAPI), NÃO sistema de saúde. Repos DefesaI-Saude-app e Defesai-Saude retornam 404.

Instrução de entrega comum a todos os agentes: produzir resultado estruturado em markdown com estes campos obrigatórios:
1. Maturidade (0-5): maturidade 4 ou 5 APENAS com evidência verificável (arquivos e trechos de código do repo/commit d1bfd7e1).
2. Evidências: lista de arquivos e trechos de código relevantes (caminhos + excertos).
3. Pontos fortes.
4. Problemas encontrados.
5. Riscos (incluindo LGPD/pagamento quando aplicável).
6. Pendências.
7. Recomendações.
8. Prioridade (P0-P3).
9. Próxima ação.
10. Critério de conclusão.
Salvar cada resultado em arquivo separado em /home/lg/workspace/NettosCorp/TokenizAi/TokenizAi-v2/audit-results/ (um arquivo por agente + projeto).

---

### 1) software-architect — Domínio: arquitetura de software do sistema
Padrões arquiteturais, organização do código, separação de responsabilidades, dependências entre módulos, decisões de design técnico, ADRs.
Delegar com: agency_agents_delegate --slug software-architect --task "<task acima + domínio>"

### 2) backend-architect — Domínio: camada backend
APIs, serverless functions (Cloudflare Workers), integrações com gateways de pagamento e serviços externos (PagBank/GGPIXAPI), contratos de API, autenticação/autorização server-side, versionamento de contratos.
Delegar com: agency_agents_delegate --slug backend-architect --task "<task acima + domínio>"

### 3) frontend-developer — Domínio: frontend
Interface do usuário, componentes, acessibilidade, performance frontend, consumo de APIs do app https://saude.defesai.com.br/.
Delegar com: agency_agents_delegate --slug frontend-developer --task "<task acima + domínio>"

### 4) database-optimizer — Domínio: banco de dados
Schema, queries, índices, migrações, persistência em Cloudflare Workers (D1/KV/Durable Objects se aplicável), conexões e pool de conexões.
Delegar com: agency_agents_delegate --slug database-optimizer --task "<task acima + domínio>"

### 5) devops-automator — Domínio: DevOps/infra
CI/CD, wrangler/wrangler.toml, variáveis de ambiente e secrets, ambientes de deploy, pipelines de implantação.
Delegar com: agency_agents_delegate --slug devops-automator --task "<task acima + domínio>"

### 6) security-architect — Domínio: segurança
Threat model, trust boundaries, autenticação/autorização, segredos, webhooks de pagamento (PagBank), LGPD, headers de segurança, exposição de dados.
Delegar com: agency_agents_delegate --slug security-architect --task "<task acima + domínio>"

### 7) test-automation-engineer — Domínio: testes
Automação de testes (unitários, integração, E2E com Playwright/Puppeteer se aplicável), cobertura, CI de testes, flakiness.
Delegar com: agency_agents_delegate --slug test-automation-engineer --task "<task acima + domínio>"

### 8) product-manager — Domínio: produto
Escopo, domínio de negócio, priorização, roadmap, fit com o mercado, stakeholders, critérios de sucesso.
Delegar com: agency_agents_delegate --slug product-manager --task "<task acima + domínio>"