# Roadmap: Módulo Analítico — Visão Geral e Relatórios de Desempenho

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`
> Requirements: `_reversa_forward/008-analytics-dashboard/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A evolução adiciona o sexto módulo de domínio do monólito (`src/modules/analytics/`) seguindo a mesma factory com repositório injetável já usada por `auth`, `marketplaces`, `management`, `dropshipping` e `sales`. As agregações de **Visão Geral**, **Resumo Financeiro**, **Desempenho por Anúncio** e **Desempenho por Produto** leem diretamente `sales_orders` e `sales_order_items` com novos índices compostos e agrupamento temporal explícito em `America/Sao_Paulo` (BRT), sem tabela de snapshot materializado. Os gráficos temporais (`Resumo de Receitas` e evolução individual do produto) serão renderizados em SVG responsivo nativo em React 19 (suporte a cursor, toque, zoom e reset sem adicionar dependências externas), a exportação `.xlsx`/`.csv` reaproveita `exceljs` e a sanitização contra Formula Injection já presente no projeto, e o grupo **`Analítico`** do `AppShell` passa a expor quatro sublinks no padrão de `Vendas > Curva ABC`.

## 2. Princípios aplicados

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| `.reversa/principles.md` ausente | Não há princípios formais cadastrados neste repositório em `2026-12-22`; nenhum conflito detectado. | n/a |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Criar módulo isolado `src/modules/analytics/` com `createAnalyticsModule()` e `AnalyticsRepository` | Mantém o padrão de monólito modular com serviços puros testáveis em memória (`tests/helpers/`), igual aos cinco módulos existentes. | Embutir queries analíticas diretamente em `sales.service.ts` ou nos Route Handlers. | 🟢 |
| D-02 | Consultas agregadas diretas sobre `sales_orders` e `sales_order_items` com índices compostos (migração `0010`) | Decisão explícita de `/reversa-clarify` (`Q4 = 4a`): tempo real, sem risco de defasagem de snapshot e menor complexidade operacional no MVP. | Tabela `AnalyticsDailySnapshot`, view materializada PostgreSQL ou cache em memória TTL 60s. | 🟢 |
| D-03 | Renderizar gráficos em SVG responsivo nativo (`RevenueSummaryChart` e `ProductSeriesChart`) | Compatibilidade garantida com React 19 / Next.js 15, zero impacto no bundle, tooltip nativo para toque/cursor em `>= 360 px` e controle simples de zoom/reset sem nova biblioteca. | Adicionar `recharts`, `chart.js` ou `echarts` (aumento de bundle e risco de peer dependency no React 19). | 🟡 |
| D-04 | Helpers próprios de fuso `America/Sao_Paulo` em `src/modules/analytics/timezone.ts` | Evita que pedidos após `21:00` BRT (UTC dia seguinte) sejam deslocados no gráfico e no fechamento mensal (`RN-02`). `resolvePeriodRange` em `sales/calculations.ts` opera em UTC e não será alterado para não quebrar `W001`/`W002`. | Alterar `resolvePeriodRange` de `sales` diretamente (risco de regressão em Vendas/Curva ABC). | 🟢 |
| D-05 | Reaproveitar `exceljs` (`^4.4.0`) para `.xlsx` e `escapeFormulaCellForExport` para `.csv` (`;`, UTF-8) com limite de `5.000` linhas e timeout `15 s` | Já está no `package.json` (`_reversa_sdd/dependencies.md`); garante neutralização de `=`, `+`, `-`, `@` e escolha de formato (`Q2 = 2c`). | Adicionar outra lib de planilha ou gerar `.xlsx` no navegador. | 🟢 |
| D-06 | Persistir modo de privacidade (botão olho) em `sessionStorage` via `AnalyticsPrivacyContext` | Mantém valores mascarados ao navegar entre as quatro páginas analíticas durante a sessão, sem precisar de nova coluna no banco. | Estado local isolado por página (exigiria clicar no olho a cada troca de rota) ou preferência em banco. | 🟡 |
| D-07 | Incluir `MARKETPLACE` + `MANUAL` e `OWN` + `DROPSHIPPING` em todas as queries com filtros `channel` (`ALL`, `MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP`, `MANUAL`) e `origin` (`ALL`, `OWN`, `DROPSHIPPING`) | Decisão explícita de `/reversa-clarify` (`Q1 = 1a` e `Q5 = 5e`). | Excluir vendas manuais ou dropshipping do Resumo Financeiro ou de Desempenho por Produto. | 🟢 |
| D-08 | Criar tabela `analytics_audit_logs` para registrar downloads de exportação (`.xlsx`/`.csv`) | Segue o padrão dos outros módulos (`auth_audit_logs`, `marketplace_audit_logs`, `management_audit_logs`, `dropshipping_audit_logs`, `sales_audit_logs`) e atende `RF-07`. | Logar apenas em `console.log` ou reaproveitar `sales_audit_logs`. | 🟢 |
| D-09 | Período padrão `7d` (`Últimos 7 dias` em BRT) em **Visão Geral** | Decisão explícita de `/reversa-clarify` (`Q3 = 3c`). | `30d` ou `this_month` como padrão. | 🟢 |

## 4. Premissas

Nenhuma premissa pendente — todos os marcadores `[DÚVIDA]` foram resolvidos na sessão `/reversa-clarify` de `2026-12-22`.

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| Módulo `analytics` | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | componente-novo | Adiciona `src/modules/analytics/` com serviços puros, fuso BRT, exportação `.xlsx`/`.csv`, auditoria e repositório Prisma. |
| Navegação `AppShell` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | regra-alterada | Expande o grupo `Analítico` no menu lateral com 4 sublinks: `Visão Geral`, `Resumo Financeiro`, `Desempenho por Anúncio` e `Desempenho por Produto`. |
| Rota `/analitico` e subrotas | `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | componente-novo | Substitui `ModulePlaceholder` em `/analitico` e cria `/analitico/resumo-financeiro`, `/analitico/desempenho-anuncios` e `/analitico/desempenho-produtos`. |
| Endpoints `/api/analytics/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | contrato-novo | Cria 6 Route Handlers autenticados para leitura analítica, série temporal por produto e exportação auditada. |
| `SalesOrder` / `SalesOrderItem` | `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | regra-alterada | Adiciona apenas índices analíticos compostos; nenhuma coluna ou regra de cálculo do módulo `sales` é alterada. |

## 6. Delta no modelo de dados

- Resumo das mudanças: nova tabela `analytics_audit_logs` (auditoria de exportações sem dados pessoais de compradores) e 4 índices analíticos compostos sobre `sales_orders` e `sales_order_items`. Nenhuma coluna existente é alterada ou removida e nenhuma tabela de snapshot materializado é criada.
- Detalhe completo em: `_reversa_forward/008-analytics-dashboard/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API HTTP do módulo Analítico (`/api/analytics/**`) | HTTP REST | `_reversa_forward/008-analytics-dashboard/interfaces/analytics-http-api.md` |

## 8. Plano de migração

1. Atualizar `prisma/schema.prisma` com o modelo `AnalyticsAuditLog` e os 4 índices compostos em `SalesOrder` e `SalesOrderItem`.
2. Criar e validar a migração incremental `prisma/migrations/0010_analytics_indexes_and_audit/migration.sql` (sem perda de dados, compatível com migrações `0001`–`0009`).
3. Executar `npx.cmd prisma generate` (e `migrate deploy` no banco Neon quando autorizado no deploy).
4. Não há backfill necessário: os dados analíticos são lidos diretamente dos pedidos e itens já persistidos.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Consultas diretas excederem `800 ms` (P95) para contas com alto volume de pedidos | médio | baixa | Índices compostos em `(user_id, status, marketplace, order_created_at)` e projeção enxuta de colunas (`select`) no Prisma; evoluir para snapshot apenas se telemetria real exigir. |
| Divergência entre soma de `Represent. (%)` e `100,00%` por arredondamento | baixo | média | Usar algoritmo de resto controlado em centésimos de ponto percentual (mesmo princípio de `allocateCentsProportionally` em `sales/calculations.ts`), atribuindo o ajuste ao item de maior faturamento. |
| Pedidos próximos à meia-noite BRT caírem no dia/mês errado | médio | média | Centralizar agrupamento e limites de período em `src/modules/analytics/timezone.ts` usando `Intl.DateTimeFormat` com `timeZone: "America/Sao_Paulo"`, coberto por testes unitários de borda (`21:00`–`23:59` BRT). |
| Exportação `.xlsx` consumir muita memória ou ultrapassar `15 s` | médio | baixa | Aplicar limite rígido de `5.000` linhas e `AbortSignal.timeout(15_000)` / corrida de timeout controlada retornando HTTP `422` ou `504` recuperável com instrução de reduzir o período. |
| CSV Formula Injection em títulos de produtos exportados | alto | baixa | Reutilizar sanitização para prefixos `=`, `+`, `-`, `@`, `\t`, `\r` em todas as células de texto exportadas em `.csv`. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm.cmd run typecheck` sem erros
- [ ] Suíte `npm.cmd test` (`vitest run`) verde com testes unitários e de integração do módulo `analytics`
- [ ] `npm.cmd run build` concluído com as 4 novas páginas e 6 novas rotas `/api/analytics/**`
- [ ] `regression-watch.md` e `legacy-impact.md` gerados ao final do `/reversa-coding`
- [ ] `/reversa-sync` executado para gerar `_reversa_sdd/addenda/008-analytics-dashboard.md`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-plan` para `008-analytics-dashboard` | reversa |