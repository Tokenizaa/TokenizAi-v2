# RELATÓRIO EXECUTIVO FINAL CONSOLIDADO — PRÉ-AUDITORIA DOS PILOTOS

**Data:** 2026-11-30T05:16:42.831Z

---

## Visão Geral

| Projeto | Maturidade | Findings | P0 | P1 | P2 | P3 |
|---------|------------|----------|----|----|----|----|
| PRJ-225 — DefesaI Saúde | 1.2 / 5 | 13 | 7 | 4 | 2 | 0 |
| PRJ-226 — MaisClientes v3.2 / MapScrape | 1.2 / 5 | 13 | 7 | 3 | 3 | 0 |

## Comparativo por Domínio

| Domínio | PRJ-225 DefesaI Saúde | PRJ-226 MaisClientes | Diferença |
|---------|----------------------|----------------------|-----------|
| 1. Produto & Jornada | 2 / 5 | 3 / 5 | +1 |
| 2. Frontend & UX | 3 / 5 | 3 / 5 | 0 |
| 3. Backend & Regras | 3 / 5 | 2 / 5 | -1 |
| 4. Dados & Isolamento | 2 / 5 | 3 / 5 | +1 |
| 5. Segurança & Auth | 2 / 5 | 2 / 5 | 0 |
| 6. Inteligência de Domínio | 0 / 5 | 0 / 5 | 0 |
| 7. Pagamentos & Billing | 0 / 5 | 0 / 5 | 0 |
| 8. Posicionamento & Copy | 0 / 5 | 0 / 5 | 0 |
| 9. Aquisição & Canais | 0 / 5 | 0 / 5 | 0 |
| 10. IP & Licenças | 0 / 5 | 0 / 5 | 0 |
| 11. Privacidade & Conformidade | 0 / 5 | 0 / 5 | 0 |
| 12. Infra & Observabilidade | 2 / 5 | 1 / 5 | -1 |
| 13. QA & Validação | 1 / 5 | 2 / 5 | +1 |

## Recomendações Executivas

1. **DefesaI Saúde (PRJ-225):** Maturidade 1.2/5. Problemas críticos de segurança (P0) e identidade divergente (repositório é payment gateway, não saúde). Não prosseguir para produção sem resolução das pendências P0.
2. **MaisClientes v3.2 (PRJ-226):** Maturidade 1.2/5. Arquitetura com falhas críticas de autenticação (bypass de token de sessão opaco, hash de senha fraco) e DevOps improdutivo (deploy manual). Corrigir antes de escalar.
3. **Próxima etapa:** Diretoria Executiva avalia os relatórios e define prioridades P0-P3, equipes e plano de execução.
4. **Retenção de evidências:** Todos os findings têm evidências vinculadas a arquivos e commits específicos dos repositórios.