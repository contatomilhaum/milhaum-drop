# Legacy Impact: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`
> Cenário: `legado`
> Política de edição do legado (`.reversa/reversa-config.json`): `allowLegacyEdits: true`, `allowedPaths` inclui `src/**`, `prisma/**` e `tests/**`.

## 1. Tabela de arquivos afetados

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|-----------------|------------|------|------------|---------------|
| `prisma/schema.prisma`, `prisma/migrations/0012_supplier_order_status_paid/migration.sql` | `_reversa_sdd/addenda/006-sales-abc-orders.md` | `delta-de-dados` | HIGH | Adiciona valor `PAID` ao enum `SupplierOrderStatus` e índice `(status, created_at)` em `supplier_orders`. |
| `src/modules/sales/types.ts` | `_reversa_sdd/addenda/006-sales-abc-orders.md` | `regra-alterada` | MEDIUM | Estende `SupplierOrderStatus` para `"CREATED" \| "PAID" \| "SENT" \| "CANCELED"`. |
| `src/modules/admin/supplier-orders.{types,service}.ts`, `prisma-admin-supplier-orders.repository.ts`, `index.ts` | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | HIGH | Gestão global de pedidos, filtro BRT, máquina de estados `CREATED → PAID → SENT` / cancelamento com estorno automático em transação `Serializable`. |
| `src/app/api/admin/supplier-orders/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | HIGH | 3 Route Handlers REST protegidos por `requireAdminApiSession`. |
| `src/app/admin/pedidos-fabricantes/page.tsx`, `src/components/admin/supplier-orders/*`, `src/components/auth/AppShell.tsx`, `src/app/admin/page.tsx` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | MEDIUM | Tela com 5 contadores, filtros, destaque WhatsApp/etiqueta pendente, botão **Copiar resumo**, sublink no menu **Administrador** e card ativo em `/admin`. |
| `tests/helpers/in-memory-admin-supplier-orders-repository.ts`, `tests/unit/admin-supplier-orders-service.test.ts`, `tests/integration/admin-supplier-orders-api.test.ts` | `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | `componente-novo` | LOW | Cobertura automatizada de BRT, transições, estorno automático, idempotência e autorização. |

## 2. Preservadas

- Fluxo do vendedor em `/vendas` e reserva atômica em `PrismaDropshippingRepository.reserveVariantStock`.
- Regras de `009-admin-panel-users` e `010-admin-dropshipping-catalog`.

## 3. Modificadas

- `_reversa_sdd/addenda/006-sales-abc-orders.md`: `SupplierOrderStatus` passa a conter `PAID` com transições `CREATED → PAID → SENT` e cancelamento (`CREATED`/`PAID → CANCELED`) estornando estoque automaticamente quando `trackQuantity = true`.
