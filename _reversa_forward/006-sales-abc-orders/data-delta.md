# Data Delta: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Base de comparação: `prisma/schema.prisma` (migrações `0001` a `0007`, extraído em `_reversa_sdd/code-analysis.md#3-dicionário-de-dados-resumido-prismaschemaprisma`)

## 1. Novos Enums

| Enum | Valores | Finalidade |
|------|---------|------------|
| `SalesOrderOrigin` | `MARKETPLACE`, `MANUAL` | Distingue pedidos sincronizados de marketplaces e pedidos criados por `"Efetuar venda manual"`. |
| `SalesOrderStatus` | `PENDING`, `PAID`, `CANCELED`, `REFUNDED` | Controla estado financeiro e exclusão automática de `CANCELED`/`REFUNDED` na `Curva ABC`. |
| `SupplierOrderStatus` | `CREATED`, `SENT`, `CANCELED` | Rastreia despacho ao fabricante de dropshipping a partir de item de venda. |

## 2. Novas Tabelas / Modelos

### 2.1 `sales_orders` (`SalesOrder`)
- `id`: `UUID` PK
- `user_id`: `UUID` FK -> `users.id` (Cascade)
- `origin_type`: `SalesOrderOrigin`
- `connection_id`: `UUID?` FK -> `marketplace_connections.id` (SetNull; `null` em `MANUAL`)
- `marketplace`: `MarketplaceChannel?` (`null` em `MANUAL`)
- `catalog_listing_id`: `UUID?` FK -> `catalog_listings.id` (SetNull; preenchido em `MANUAL`)
- `external_order_id`: `VarChar(128)` (único por `[user_id, connection_id, external_order_id]` quando conectado; `"MANUAL-<uuid>"` em vendas manuais)
- `external_listing_id`: `VarChar(128)?`
- `status`: `SalesOrderStatus` (default `PAID`)
- `logistic_type`: `VarChar(80)?` (ex.: `"Venda Manual"`, `"Fulfillment"`, `"Envio Próprio"`)
- `order_created_at`: `Timestamptz(6)`
- `order_approved_at`: `Timestamptz(6)?`
- `gross_total`: `Decimal(12, 2)`
- `marketplace_commission`: `Decimal(12, 2)` (default `0.00`)
- `shipping_fee`: `Decimal(12, 2)` (default `0.00`)
- `marketplace_net_amount`: `Decimal(12, 2)`
- `tax_rate_pct`: `Decimal(5, 2)` (default `0.00`)
- `tax_amount`: `Decimal(12, 2)` (default `0.00`)
- `product_cost_total`: `Decimal(12, 2)` (default `0.00`)
- `extra_cost_total`: `Decimal(12, 2)` (soma de custos extras dos itens + custos eventuais do pedido)
- `eventual_cost_total`: `Decimal(12, 2)` (default `0.00`)
- `net_profit`: `Decimal(12, 2)`
- `margin_pct`: `Decimal(6, 2)`
- `is_estimated`: `Boolean` (default `false`)
- `synced_at`: `Timestamptz(6)`
- `created_at`, `updated_at`: `Timestamptz(6)`
- **Índices e Unicidade:**
  - `@@unique([userId, connectionId, externalOrderId])` (nota: para `connectionId = NULL` em `MANUAL`, `externalOrderId` único por UUID garante unicidade lógica sem colisão)
  - `@@index([userId, orderCreatedAt])`
  - `@@index([userId, status, orderCreatedAt])`
  - `@@index([userId, originType, marketplace])`

### 2.2 `sales_order_items` (`SalesOrderItem`)
- `id`: `UUID` PK
- `sales_order_id`: `UUID` FK -> `sales_orders.id` (Cascade)
- `source_type`: `ManagementItemSource?` (`OWN` | `DROPSHIPPING`)
- `internal_product_id`: `UUID?` FK -> `internal_products.id` (SetNull)
- `product_variant_id`: `UUID?` FK -> `product_variants.id` (SetNull)
- `supplier_product_id`: `UUID?` FK -> `supplier_products.id` (SetNull)
- `supplier_variant_id`: `UUID?` FK -> `supplier_variant_inventory.id` (SetNull)
- `external_listing_id`: `VarChar(128)?`
- `external_sku`: `VarChar(80)?`
- `title`: `VarChar(255)`
- `image_url`: `Text?`
- `quantity`: `Int`
- `unit_price`: `Decimal(12, 2)`
- `total_price`: `Decimal(12, 2)`
- `unit_cost_snapshot`: `Decimal(12, 2)`
- `extra_cost_snapshot`: `Decimal(12, 2)`
- `cost_linked`: `Boolean` (default `false` — indica se custo foi associado a produto válido)
- `item_net_amount`: `Decimal(12, 2)`
- `item_tax_amount`: `Decimal(12, 2)`
- `item_profit`: `Decimal(12, 2)`
- `item_margin_pct`: `Decimal(6, 2)`
- **Índices:** `@@index([salesOrderId])`, `@@index([internalProductId])`, `@@index([supplierProductId])`

### 2.3 `order_eventual_costs` (`OrderEventualCost`)
- `id`: `UUID` PK
- `sales_order_id`: `UUID` FK -> `sales_orders.id` (Cascade)
- `user_id`: `UUID` FK -> `users.id` (Cascade)
- `amount`: `Decimal(12, 2)`
- `description`: `VarChar(120)?`
- `created_at`: `Timestamptz(6)`
- **Índices:** `@@index([salesOrderId, createdAt])`

### 2.4 `sales_user_settings` (`SalesUserSettings`)
- `user_id`: `UUID` PK FK -> `users.id` (Cascade)
- `default_tax_rate_pct`: `Decimal(5, 2)` (default `0.00`)
- `updated_at`: `Timestamptz(6)`

### 2.5 `sales_connection_tax_overrides` (`SalesConnectionTaxOverride`)
- `connection_id`: `UUID` PK FK -> `marketplace_connections.id` (Cascade)
- `user_id`: `UUID` FK -> `users.id` (Cascade)
- `tax_rate_pct`: `Decimal(5, 2)`
- `updated_at`: `Timestamptz(6)`
- **Índices:** `@@index([userId])`

### 2.6 `supplier_orders` (`SupplierOrder`)
- `id`: `UUID` PK
- `user_id`: `UUID` FK -> `users.id` (Cascade)
- `sales_order_item_id`: `UUID` `@unique` FK -> `sales_order_items.id` (Cascade)
- `supplier_product_id`: `UUID` FK -> `supplier_products.id` (Restrict)
- `supplier_variant_id`: `UUID?` FK -> `supplier_variant_inventory.id` (Restrict)
- `supplier_name`: `VarChar(150)`
- `variant_sku`: `VarChar(80)`
- `quantity`: `Int`
- `unit_cost_snapshot`: `Decimal(12, 2)`
- `recipient_summary`: `Json` (`JsonB`)
- `copyable_summary`: `Text`
- `status`: `SupplierOrderStatus` (default `CREATED`)
- `created_at`, `updated_at`: `Timestamptz(6)`
- **Índices:** `@@index([userId, createdAt])`

### 2.7 `sales_audit_logs` (`SalesAuditLog`)
- `id`: `UUID` PK
- `user_id`: `UUID?` FK -> `users.id` (SetNull)
- `entity_type`: `VarChar(32)`
- `entity_id`: `UUID?`
- `event_type`: `VarChar(64)`
- `ip_anonymized`: `VarChar(64)?`
- `metadata`: `Json?` (`JsonB`)
- `created_at`: `Timestamptz(6)`
- **Índices:** `@@index([userId, createdAt])`

## 3. Alterações em Modelos Existentes

- Apenas relações inversas adicionadas em `User`, `MarketplaceConnection`, `InternalProduct`, `ProductVariant`, `CatalogListing`, `SupplierProduct` e `SupplierVariantInventory` no `prisma/schema.prisma`, sem alterar nem remover nenhuma coluna existente.
- Migração necessária: `0008_sales_abc_orders`.