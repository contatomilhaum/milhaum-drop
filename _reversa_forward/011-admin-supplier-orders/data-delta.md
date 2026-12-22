# Data Delta: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`
> Nova migração: `prisma/migrations/0012_supplier_order_status_paid/migration.sql`

## 1. Alteração no Enum `SupplierOrderStatus`

```prisma
enum SupplierOrderStatus {
  CREATED
  PAID
  SENT
  CANCELED
}
```

```sql
-- AlterEnum
ALTER TYPE "SupplierOrderStatus" ADD VALUE IF NOT EXISTS 'PAID' AFTER 'CREATED';
```

## 2. Novo índice opcional de apoio (aditivo)

```sql
-- CreateIndex
CREATE INDEX IF NOT EXISTS "supplier_orders_status_created_at_idx" ON "supplier_orders"("status", "created_at");
```

## 3. Novo `eventType` em `admin_audit_logs`

- `ADMIN_SUPPLIER_ORDER_STATUS_CHANGED` — `metadata`: `{ supplierOrderId, previousStatus, nextStatus, reason, stockRestored, stockTarget }`.

## 4. Delta em Contratos Internos

- `src/modules/sales/types.ts`: `export type SupplierOrderStatus = "CREATED" | "PAID" | "SENT" | "CANCELED";`
- `src/modules/admin/supplier-orders.types.ts`: DTOs, schemas Zod e `AdminSupplierOrdersRepository`.
