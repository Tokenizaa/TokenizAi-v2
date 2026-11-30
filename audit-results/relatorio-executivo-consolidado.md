# RELATÓRIO EXECUTIVO CONSOLIDADO — PRÉ-AUDITORIA DOS PILOTOS

**Data:** 2026-11-30T04:02:20.740Z

---

## Visão Geral

| Projeto | Maturidade | Findings | P0 | P1 | P2 | P3 |
|---------|------------|----------|----|----|----|----|
| PRJ-225 — DefesaI Saúde | 0.9 / 5 | 13 | 3 | 3 | 7 | 0 |
| PRJ-226 — MaisClientes v3.2 / MapScrape | 2.9 / 5 | 13 | 0 | 0 | 12 | 1 |

## Comparativo por Domínio

| Domínio | DefesaI Saúde | MaisClientes | Diferença |
|---------|--------------|--------------|-----------|
| undefined | — | — | — |
| 2. Frontend & UX | — | — | — |
| 3. Backend & Regras | — | — | — |
| 4. Dados & Isolamento | — | — | — |
| 5. Segurança & Auth | — | — | — |
| 6. Inteligência de Domínio | — | — | — |
| 7. Pagamentos & Billing | — | — | — |
| 8. Posicionamento & Copy | — | — | — |
| 9. Aquisição & Canais | — | — | — |
| 10. IP & Licenças | — | — | — |
| 11. Privacidade & Conformidade | — | — | — |
| 12. Infra & Observabilidade | — | — | — |
| 13. QA & Validação | — | — | — |

## Recomendações Executivas

1. **DefesaI Saúde (PRJ-225):** Maturidade 0.92/5. Problemas P0 críticos de segurança de pagamento e LGPD impedem uso em produção. Corrigir antes de qualquer deploy.
2. **MaisClientes v3.2 (PRJ-226):** Maturidade 2.92/5. Arquitetura sólida com RLS e autenticação dual. Ajustar schema db.ts e configurar BROWSERLESS_TOKEN como secret.
3. **Próxima etapa:** Diretoria Executiva avalia os relatórios e define prioridades P0-P3, equipes e plano de execução.
4. **Retenção de evidências:** Todos os findings têm evidências vinculadas a arquivos e commits específicos dos repositórios.