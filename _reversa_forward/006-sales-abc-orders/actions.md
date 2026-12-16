# Actions: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Roadmap: `_reversa_forward/006-sales-abc-orders/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 28 |
| Paralelizáveis (`[//]`) | 22 |
| Maior cadeia de dependência | 10 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Adicionar enums (`SalesOrderOrigin`, `SalesOrderStatus`, `SupplierOrderStatus`) e modelos de `sales` com relações inversas em `prisma/schema.prisma` | - | `[//]` | `prisma/schema.prisma` | 🟢 | [X] |
| T002 | Gerar migração `0008_sales_abc_orders` a partir do schema atualizado | T001 | - | `prisma/migrations/0008_sales_abc_orders/migration.sql` | 🟢 | [X] |
| T003 | Definir DTOs, schemas Zod, contratos de repositório e `MarketplaceOrderSyncPort` em `src/modules/sales/types.ts` | - | `[//]` | `src/modules/sales/types.ts` | 🟢 | [X] |
| T004 | Implementar helpers puros de aritmética em centavos, margem, rateio proporcional de kits e classificação Pareto da Curva ABC em `src/modules/sales/calculations.ts` | T003 | `[//]` | `src/modules/sales/calculations.ts` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Implementar repositório em memória `InMemorySalesRepository` para testes unitários e de integração | T003 | `[//]` | `tests/helpers/in-memory-sales-repository.ts` | 🟢 | [X] |
| T006 | Criar suíte unitária de cálculos financeiros (precisão, divisão por zero, selos, rateio em kits, Curva ABC A/B/C/Z sem cancelados) | T004 | `[//]` | `tests/unit/sales-calculations.test.ts` | 🟢 | [X] |
| T007 | Criar suíte unitária de `SalesService` (venda manual em `NOT_CONNECTED` vs bloqueio em `CONNECTED`, filtros, custos eventuais, alíquota com fallback, vínculo e sync idempotente) | T003, T005 | `[//]` | `tests/unit/sales-service.test.ts` | 🟢 | [X] |
| T008 | Criar suíte unitária de `SupplierOrderService` (trava `DEMO`, trava `CPF`, reserva atômica de estoque e resumo copiável) | T003, T005 | `[//]` | `tests/unit/sales-supplier-order.test.ts` | 🟢 | [X] |
| T009 | Criar suíte de integração das rotas HTTP `/api/sales/*` e `/api/management/listings/[id]/manual-sale` | T005 | `[//]` | `tests/integration/sales-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T010 | Implementar `SalesAuditService` para eventos de venda manual, custos eventuais, alíquotas, sync e pedido ao fabricante | T003 | `[//]` | `src/modules/sales/audit.service.ts` | 🟢 | [X] |
| T011 | Implementar `PrismaSalesRepository` com consultas filtradas, persistência de pedidos, custos eventuais, alíquotas e `SupplierOrder` | T001, T003 | `[//]` | `src/modules/sales/prisma-sales.repository.ts` | 🟢 | [X] |
| T012 | Implementar `reserveVariantStock` atômico com predicado condicional em `PrismaDropshippingRepository` | T001 | `[//]` | `src/modules/dropshipping/prisma-dropshipping.repository.ts` | 🟢 | [X] |
| T013 | Implementar `SalesService` (`listOrders`, `createManualSaleFromListing`, `addEventualCost`, `removeEventualCost`, `linkOrderItemToProduct`, `getAbcCurve`, `getTaxSettings`, `updateTaxSettings`, `syncOrders`) | T004, T010, T011 | - | `src/modules/sales/sales.service.ts` | 🟢 | [X] |
| T014 | Implementar `SupplierOrderService` consumindo `SupplierOrderGuardRequirement`, `SupplierStockReservationPort` e `NoopSupplierOrderDispatchHook` | T010, T011, T012 | `[//]` | `src/modules/sales/supplier-order.service.ts` | 🟢 | [X] |
| T015 | Criar factory `createSalesModule()` e barrel exports em `src/modules/sales/index.ts` | T013, T014 | - | `src/modules/sales/index.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T016 | Criar Route Handlers `GET /api/sales/orders` e `POST /api/sales/sync` | T015 | `[//]` | `src/app/api/sales/orders/route.ts` | 🟢 | [X] |
| T017 | Criar Route Handlers de custos eventuais (`POST .../eventual-costs` e `DELETE .../eventual-costs/[costId]`) | T015 | `[//]` | `src/app/api/sales/orders/[id]/eventual-costs/route.ts` | 🟢 | [X] |
| T018 | Criar Route Handlers de vínculo de item (`PATCH .../items/[itemId]/link`) e despacho ao fabricante (`POST .../items/[itemId]/supplier-order`) | T015 | `[//]` | `src/app/api/sales/orders/[id]/items/[itemId]/supplier-order/route.ts` | 🟢 | [X] |
| T019 | Criar Route Handlers `GET /api/sales/abc` e `GET/PUT /api/sales/tax-settings` | T015 | `[//]` | `src/app/api/sales/abc/route.ts` | 🟢 | [X] |
| T020 | Criar Route Handler `POST /api/management/listings/[id]/manual-sale` validando anúncio `NOT_CONNECTED` | T015 | `[//]` | `src/app/api/management/listings/[id]/manual-sale/route.ts` | 🟢 | [X] |
| T021 | Criar `ManualSaleModal.tsx` e integrar botão `"Efetuar venda manual"` apenas para anúncios `NOT_CONNECTED` em `ListingsManagementClient.tsx` | T020 | `[//]` | `src/components/management/ListingsManagementClient.tsx` | 🟢 | [X] |
| T022 | Criar `OrderCard.tsx`, `EventualCostModal.tsx`, `SupplierOrderModal.tsx` e `TaxSettingsModal.tsx` em `src/components/sales/` | T016, T017, T018, T019 | `[//]` | `src/components/sales/OrderCard.tsx` | 🟢 | [X] |
| T023 | Criar `SalesOrdersClient.tsx` (filtros, privacidade visual, paginação e cards) e substituir placeholder em `src/app/vendas/page.tsx` | T022 | - | `src/app/vendas/page.tsx` | 🟡 | [X] |
| T024 | Criar `AbcCurveClient.tsx` (`4` cartões A/B/C/Z, tabela ordenável, filtros e privacidade) e substituir placeholder em `src/app/vendas/curva-abc/page.tsx` | T019 | `[//]` | `src/app/vendas/curva-abc/page.tsx` | 🟡 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T025 | Refinar responsividade PWA (`360 px`–`1440 px`) em `SalesOrdersClient.tsx`, `OrderCard.tsx`, `AbcCurveClient.tsx` e `ManualSaleModal.tsx` | T021, T023, T024 | `[//]` | `src/components/sales/SalesOrdersClient.tsx` | 🟡 | [X] |
| T026 | Aplicar migração `0008_sales_abc_orders` no PostgreSQL (Neon) e validar `npx.cmd prisma migrate status` | T002 | `[//]` | `prisma/migrations/0008_sales_abc_orders/migration.sql` | 🟢 | [X] |
| T027 | Executar suíte completa de verificação (`npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`) após a última edição | T006, T007, T008, T009, T025, T026 | - | `tests/integration/sales-api.test.ts` | 🟢 | [X] |
| T028 | Atualizar `onboarding.md` com resultados finais de verificação | T027 | - | `_reversa_forward/006-sales-abc-orders/onboarding.md` | 🟢 | [X] |

## Notas de execução

<!-- Reservado para /reversa-coding registrar observações de execução. -->

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-to-do` | reversa |