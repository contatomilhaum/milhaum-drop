# Actions: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`
> Roadmap: `_reversa_forward/011-admin-supplier-orders/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 14 |
| Concluídas (`[X]`) | 14 |
| Paralelizáveis (`[//]`) | 9 |
| Maior cadeia de dependência | 5 (`T001 → T006 → T007 → T009 → T014`) |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Adicionar `PAID` em `enum SupplierOrderStatus` e índice `@@index([status, createdAt])` em `SupplierOrder` | - | `[//]` | `prisma/schema.prisma` | 🟢 | `[X]` |
| T002 | Criar migração SQL `0012_supplier_order_status_paid` | T001 | - | `prisma/migrations/0012_supplier_order_status_paid/migration.sql` | 🟢 | `[X]` |
| T003 | Atualizar `SupplierOrderStatus` em `src/modules/sales/types.ts` para incluir `"PAID"` | - | `[//]` | `src/modules/sales/types.ts` | 🟢 | `[X]` |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T004 | Criar `InMemoryAdminSupplierOrdersRepository` e testes unitários de `AdminSupplierOrdersService` | T005, T006 | `[//]` | `tests/helpers/in-memory-admin-supplier-orders-repository.ts`, `tests/unit/admin-supplier-orders-service.test.ts` | 🟢 | `[X]` |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Criar DTOs, schemas Zod, matriz `ALLOWED_SUPPLIER_ORDER_TRANSITIONS` e `AdminSupplierOrdersRepository` | T003 | `[//]` | `src/modules/admin/supplier-orders.types.ts` | 🟢 | `[X]` |
| T006 | Implementar `AdminSupplierOrdersService` | T005 | - | `src/modules/admin/supplier-orders.service.ts` | 🟢 | `[X]` |
| T007 | Implementar `PrismaAdminSupplierOrdersRepository` | T001, T005 | `[//]` | `src/modules/admin/prisma-admin-supplier-orders.repository.ts` | 🟢 | `[X]` |
| T008 | Expandir factory `createAdminModule()` | T006, T007 | - | `src/modules/admin/index.ts` | 🟢 | `[X]` |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T009 | Criar Route Handler `GET /api/admin/supplier-orders` | T008 | `[//]` | `src/app/api/admin/supplier-orders/route.ts` | 🟢 | `[X]` |
| T010 | Criar Route Handlers `GET /[id]` e `PATCH /[id]/status` | T008 | `[//]` | `src/app/api/admin/supplier-orders/[id]/route.ts`, `src/app/api/admin/supplier-orders/[id]/status/route.ts` | 🟢 | `[X]` |
| T011 | Atualizar `AppShell.tsx` e `/admin/page.tsx` | - | `[//]` | `src/components/auth/AppShell.tsx`, `src/app/admin/page.tsx` | 🟢 | `[X]` |
| T012 | Criar `AdminSupplierOrderDrawer.tsx` | T005 | `[//]` | `src/components/admin/supplier-orders/AdminSupplierOrderDrawer.tsx` | 🟢 | `[X]` |
| T013 | Criar `/admin/pedidos-fabricantes/page.tsx` e `AdminSupplierOrdersClient.tsx` | T011, T012 | - | `src/app/admin/pedidos-fabricantes/page.tsx`, `src/components/admin/supplier-orders/AdminSupplierOrdersClient.tsx` | 🟢 | `[X]` |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T014 | Criar testes de integração `/api/admin/supplier-orders/**` | T009, T010 | `[//]` | `tests/integration/admin-supplier-orders-api.test.ts` | 🟢 | `[X]` |

## Notas de execução

- Todas as 14 ações concluídas (`14/14`).

## Emendas

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| E001 | Corrigir sobreposição entre inputs de data e botão **Buscar** na barra de filtros de `/admin/pedidos-fabricantes`, organizando em 2 linhas responsivas com labels e `min-w-0` | T013 | - | `src/components/admin/supplier-orders/AdminSupplierOrdersClient.tsx` | 🟢 | `[X]` |

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-to-do` | reversa |
| 2026-12-22 | Execução completa por `/reversa-coding` (`14/14`) | reversa |
| 2026-12-22 | Emenda `E001`: ajuste de layout da barra de filtros em `/admin/pedidos-fabricantes` | reversa |
