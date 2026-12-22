# Adendo de Entrega: Módulo Analítico — Visão Geral e Relatórios de Desempenho

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22T14:50:30-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-22.

## Resumo da entrega

Foi entregue o módulo **Analítico** (`src/modules/analytics/`) do **milhaum**, substituindo a tela provisória de `/analitico` por quatro páginas organizadas em sublinks no grupo `Analítico` do menu lateral: **Visão Geral** (`/analitico`, com período padrão `Últimos 7 dias`, 4 cartões de KPI, gráfico SVG responsivo `"Resumo de Receitas"` com zoom/reset e tooltip de 6 indicadores em BRT), **Resumo Financeiro** (`/analitico/resumo-financeiro`, matriz dos últimos 6 meses por canal incluindo bloco `Venda Manual`), **Desempenho por Anúncio** (`/analitico/desempenho-anuncios`, busca, paginação e ordenação em janelas de `30/60/90/120` dias) e **Desempenho por Produto** (`/analitico/desempenho-produtos`, listando `OWN` e `DROPSHIPPING` com filtro de origem, `Represent. (%)` fechando em `100,00%`, modal de gráfico de evolução e exportação `.xlsx`/`.csv` com proteção contra Formula Injection e auditoria). Também foram adicionados o modo de privacidade (botão olho) persistido em `sessionStorage`, 6 endpoints REST em `/api/analytics/**`, a tabela `analytics_audit_logs` e 4 índices compostos analíticos (migração `0010_analytics_indexes_and_audit`). Todas as **23 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`, com `typecheck` limpo, `25/25` arquivos de teste (`85/85` testes) verdes e `next build` (`40/40` páginas) aprovado.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#1-stack-tecnológica-e-topologia` | `componente-novo` | Passou a incluir o sexto módulo de domínio `analytics` (`src/modules/analytics/`) com factory `createAnalyticsModule()`, helpers de fuso BRT (`America/Sao_Paulo`), agregações em centavos e exportação `.xlsx`/`.csv` (ver `legacy-impact.md` da feature). |
| `_reversa_sdd/architecture.md` | `#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | Passou a incluir a tabela `analytics_audit_logs` (auditoria de exportações sem PII) e 4 índices compostos em `sales_orders` e `sales_order_items` via migração `0010_analytics_indexes_and_audit`. |
| `_reversa_sdd/architecture.md` | `#4-dívidas-técnicas-e-pontos-de-atenção` | `regra-alterada` | A pendência de placeholder em `/analitico` foi eliminada com a entrega das 4 páginas definitivas e componentes interativos em `src/components/analytics/`. |
| `_reversa_sdd/domain.md` | `#4-modelo-de-acesso-matriz-simplificada` | `regra-nova` | O isolamento obrigatório por `userId` (com HTTP `401` para sessão ausente) passou a cobrir também os 6 endpoints de `/api/analytics/**` e a exportação de planilhas. |
| `_reversa_sdd/domain.md` | `#5-lacunas-e-pontos-pendentes-lacuna` | `regra-alterada` | A lacuna do módulo `Analítico` (`/analitico`) passou a estar resolvida; demais lacunas (publicação real em marketplaces, billing `DEMO` → `ACTIVE`, migração R2) seguem abertas. |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | Adicionados os 6 Route Handlers REST em `/api/analytics/**` (`overview`, `financial-summary`, `listing-performance`, `product-performance`, `product-performance/[productKey]/series` e `product-performance/export`). |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `regra-alterada` | O grupo `Analítico` em `AppShell.tsx` passou a exibir 4 sublinks oficiais (`Visão Geral`, `Resumo Financeiro`, `Desempenho por Anúncio` e `Desempenho por Produto`) e 3 novas subrotas foram criadas em `src/app/analitico/**`. |

## Regras sob vigilância

- `W001`, `W002`, `W003` — detalhes completos em `_reversa_forward/008-analytics-dashboard/regression-watch.md`.

## Fontes

- `_reversa_forward/008-analytics-dashboard/legacy-impact.md`
- `_reversa_forward/008-analytics-dashboard/regression-watch.md`
- `_reversa_forward/008-analytics-dashboard/requirements.md`
- `_reversa_forward/008-analytics-dashboard/progress.jsonl`