# TAREFAS DE PRÉ-AUDITORIA — PRJ-226 «MaisClientes v3.2 / MapScrape» (8 agentes da Agency)

ID do projeto: PRJ-226 (id interno: proj-1796009907659; auditoria vinculada: aud-1796009908048)
Nome: MaisClientes v3.2 / MapScrape
URL do app: https://mais-clientes-v2.vercel.app/
URL da API: https://maisclientes-api.olfnetto.workers.dev
URL do repo: https://github.com/Tokenizaa/MaisClientes-v3.2
Branch: main (não informado no contexto — confirmar no GitHub antes de concluir)
Commit: 378503f9
Linguagens: TypeScript (85.8%), PLpgSQL (7.5%)
Frameworks: React 19, Supabase, Puppeteer, Browserless, Cloudflare Durable Objects, Vercel Functions
Estrutura de diretórios: api/, browser-extension/, cloudflare-browser-service/, supabase/, src/, tests/
Documentação: a recuperar do repo durante a auditoria (não informada no contexto)
Restrição LGPD: não informada; usar apenas dados sintéticos para quaisquer demonstrações

Instrução de entrega comum a todos os agentes: produzir resultado estruturado em markdown com estes campos obrigatórios:
1. Maturidade (0-5): maturidade 4 ou 5 APENAS com evidência verificável (arquivos e trechos de código do repo/commit 378503f9).
2. Evidências: lista de arquivos e trechos de código relevantes (caminhos + excertos).
3. Pontos fortes.
4. Problemas encontrados.
5. Riscos.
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
APIs, serverless functions (Cloudflare Workers / Vercel Functions), integrações com serviços externos (Puppeteer, Browserless), contratos de API, autenticação/autorização server-side, versionamento de contratos.
Delegar com: agency_agents_delegate --slug backend-architect --task "<task acima + domínio>"

### 3) frontend-developer — Domínio: frontend
Interface do usuário (React 19 no Vercel), browser-extension, componentes, acessibilidade, performance frontend, consumo de APIs.
Delegar com: agency_agents_delegate --slug frontend-developer --task "<task acima + domínio>"

### 4) database-optimizer — Domínio: banco de dados
Schema (Supabase/PostgreSQL), queries, índices, migrações (pasta supabase/), PLpgSQL, conexões e pool de conexões.
Delegar com: agency_agents_delegate --slug database-optimizer --task "<task acima + domínio>"

### 5) devops-automator — Domínio: DevOps/infra
CI/CD, wrangler (Cloudflare Workers/Durable Objects), Vercel Functions/deploy, variáveis de ambiente e secrets, ambientes de deploy, pipelines de implantação.
Delegar com: agency_agents_delegate --slug devops-automator --task "<task acima + domínio>"

### 6) security-architect — Domínio: segurança
Threat model, trust boundaries, autenticação/autorização (Supabase Auth), segredos, headers de segurança, exposição de dados, browser-extension (escopo de permissões, Content Scripts).
Delegar com: agency_agents_delegate --slug security-architect --task "<task acima + domínio>"

### 7) test-automation-engineer — Domínio: testes
Automação de testes (unitários, integração, E2E com Playwright/Puppeteer), pasta tests/, cobertura, CI de testes, flakiness.
Delegar com: agency_agents_delegate --slug test-automation-engineer --task "<task acima + domínio>"

### 8) product-manager — Domínio: produto
Escopo, domínio de negócio (MapScrape/captação de clientes), priorização, roadmap, fit com o mercado, stakeholders, critérios de sucesso.
Delegar com: agency_agents_delegate --slug product-manager --task "<task acima + domínio>"