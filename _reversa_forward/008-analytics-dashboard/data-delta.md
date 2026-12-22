# Data Delta: Módulo Analítico (`008-analytics-dashboard`)

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`
> Migração prevista: `prisma/migrations/0010_analytics_indexes_and_audit/migration.sql`

## 1. Resumo das alterações sobre `_reversa_sdd/architecture.md#2`

- **Tabelas novas:** `1` (`analytics_audit_logs`)
- **Índices novos:** `4` índices compostos sobre `sales_orders` e `sales_order_items`
- **Colunas alteradas/removidas:** `0`
- **Enums novos:** `0`
- **Backfill de dados:** Não necessário

## 2. Nova entidade: `AnalyticsAuditLog` (`analytics_audit_logs`)

Registra downloads de exportação de planilha (`RF-07`) e eventos operacionais relevantes do módulo Analítico sem armazenar dados pessoais de compradores finais.

| Campo Prisma | Coluna SQL | Tipo SQL | Obrigatório | Default | Observação |
|--------------|------------|----------|-------------|---------|------------|
| `id` | `id` | `UUID` | Sim | `uuid()` | Chave primária |
| `userId` | `user_id` | `UUID` | Não | — | FK → `users(id)` (`ON DELETE SET NULL`) |
| `eventType` | `event_type` | `VARCHAR(64)` | Sim | — | Ex.: `PRODUCT_PERFORMANCE_EXPORTED` |
| `ipAnonymized` | `ip_anonymized` | `VARCHAR(64)` | Não | — | Mesmo padrão dos demais audit logs |
| `metadata` | `metadata` | `JSONB` | Não | — | `{ format: "xlsx" \| "csv", rowCount, period, channel, origin, connectionId, q }` |
| `createdAt` | `created_at` | `TIMESTAMPTZ(6)` | Sim | `now()` | Timestamp da exportação |

Índice:
- `@@index([userId, createdAt])`

Relação inversa em `User`:
- `analyticsAuditLogs AnalyticsAuditLog[]`

## 3. Índices analíticos adicionados (sem alteração estrutural)

| Tabela | Índice SQL | Colunas | Motivo |
|--------|------------|---------|--------|
| `sales_orders` | `sales_orders_user_id_status_marketplace_order_created_at_idx` | `(user_id, status, marketplace, order_created_at)` | Acelera filtros de `Visão Geral` e `Resumo Financeiro` excluindo `CANCELED`/`REFUNDED`. |
| `sales_orders` | `sales_orders_user_id_catalog_listing_id_order_created_at_idx` | `(user_id, catalog_listing_id, order_created_at)` | Acelera janelas `30/60/90/120` dias em `Desempenho por Anúncio`. |
| `sales_order_items` | `sales_order_items_sales_order_id_source_type_idx` | `(sales_order_id, source_type)` | Acelera filtro por origem (`OWN`/`DROPSHIPPING`) em `Desempenho por Produto`. |
| `sales_order_items` | `sales_order_items_supplier_product_id_sales_order_id_idx` | `(supplier_product_id, sales_order_id)` | Acelera agregações de itens de dropshipping e série temporal por produto. |

## 4. SQL conceitual da migração (`0010_analytics_indexes_and_audit`)

```sql
CREATE TABLE "analytics_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "analytics_audit_logs_user_id_created_at_idx" ON "analytics_audit_logs"("user_id", "created_at");

CREATE INDEX "sales_orders_user_id_status_marketplace_order_created_at_idx" ON "sales_orders"("user_id", "status", "marketplace", "order_created_at");
CREATE INDEX "sales_orders_user_id_catalog_listing_id_order_created_at_idx" ON "sales_orders"("user_id", "catalog_listing_id", "order_created_at");
CREATE INDEX "sales_order_items_sales_order_id_source_type_idx" ON "sales_order_items"("sales_order_id", "source_type");
CREATE INDEX "sales_order_items_supplier_product_id_sales_order_id_idx" ON "sales_order_items"("supplier_product_id", "sales_order_id");

ALTER TABLE "analytics_audit_logs"
    ADD CONSTRAINT "analytics_audit_logs_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

## 5. Rollback

Em caso de reversão:
1. `DROP INDEX` dos 4 índices criados em `sales_orders` e `sales_order_items`.
2. `DROP TABLE "analytics_audit_logs";`.
Nenhum dado operacional de vendas é perdido.