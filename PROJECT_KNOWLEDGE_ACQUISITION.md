# Aquisição de conhecimento dos projetos

## Objetivo
O módulo Projetos deve adquirir, estruturar, persistir e atualizar conhecimento sobre o projeto original importado. Importar não significa criar um projeto fictício nem executar uma auditoria de segurança. A unidade central é a compreensão acumulada do sistema real.

## Separação obrigatória
1. Importação e descoberta: fontes, repositórios, branches/refs, commits e inventário de arquivos.
2. Aquisição: propósito, domínio, arquitetura, módulos, serviços, fluxos, dados, APIs, integrações, autenticação, infraestrutura, deploy e dependências.
3. Memória persistente: fatos, relações, evidências, confiança, origem e commit/ref.
4. Atualização incremental: comparar com a última referência conhecida, reprocessar mudanças e preservar snapshots.
5. Auditoria: findings separados, opcionais e secundários.
6. Gestão: disponibilizar a memória ao CEO/Chefe de Gabinete para planejar equipes, tarefas, prioridades e execução.

## Modelo de persistência
A migration 012 cria:
- project_sources: múltiplas fontes por projeto (GitHub, local, arquivo ou Git).
- project_import_runs: histórico de descoberta e aquisição/atualização.
- project_source_files: inventário rastreável dos arquivos.
- project_knowledge_items: fatos estruturados sobre finalidade, domínio, repositórios, módulos, componentes, serviços, bancos, tabelas, APIs, integrações, infraestrutura, deploy, dependências e fluxos.
- project_knowledge_edges: relações entre esses fatos, com evidência e confiança.
- project_knowledge_snapshots: versões da compreensão consolidada por commit/ref.
- project_audit_findings: resultados de auditoria em domínio separado.

Toda afirmação relevante deve ter evidência verificável (arquivo, caminho, símbolo, trecho/linha, migration, configuração, commit ou resposta de ferramenta). Inferências devem ser identificadas como inferências; falta de evidência não pode virar fato.

## Processo esperado
1. Vincular o projeto real e uma ou mais fontes; não inventar repositório, banco ou arquitetura.
2. Registrar uma execução de importação e resolver a referência exata da fonte.
3. Descobrir repositórios relacionados, manifests, estrutura de diretórios, código, testes, migrations, schemas, workflows e infraestrutura.
4. Construir inventário de arquivos e extrair fatos técnicos e de domínio.
5. Relacionar componentes, serviços, APIs, tabelas, integrações e fluxos.
6. Gerar snapshot com cobertura, lacunas, evidências e commit analisado.
7. Executar auditoria apenas como atividade separada, conforme política.
8. Expor a memória persistida aos agentes e à gestão, sem redescobrir tudo a cada tarefa.

## Regras de fonte
- Um projeto pode ter vários repositórios e vários bancos.
- GitHub: registrar owner/repo, branch/ref e SHA; distinguir fonte privada sem acesso de repositório inexistente.
- Local: registrar identidade/caminho lógico no runtime autorizado; nunca presumir que um caminho da máquina existe no servidor da TokenizAi.
- A aquisição nunca modifica o código do projeto de origem.
- Não persistir tokens, senhas ou valores secretos; registrar somente nomes de variáveis e dependências não secretas.

## Critérios de aceite
- Importar projeto real não pode gerar apenas findings ou nota de maturidade.
- Fontes, refs e commits ficam vinculados ao projeto.
- Inventário e mapa de arquitetura são persistidos com evidências.
- Componentes, bancos, tabelas, APIs, integrações e fluxos ficam relacionados.
- O conhecimento sobrevive a reinicializações e pode ser consultado sem nova descoberta.
- Mudanças de commit atualizam conhecimento incrementalmente e preservam snapshots.
- Auditoria e maturidade não substituem a memória arquitetural.
- CEO/Chefe de Gabinete conseguem usar a memória para planejar equipes e execução.
- Projetos-piloto são fontes de estudo; não devem ser corrigidos nem modificados.

## Limite desta etapa
A migration estabelece a persistência, mas não prova que adaptadores GitHub/local, pipeline de ingestão, extração, atualização incremental, interface e orquestração estejam implementados. Cada etapa exige implementação e teste próprios.
