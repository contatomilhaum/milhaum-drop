# Data Delta: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`
> Migração SQL necessária: **Nenhuma** (schema existente já atende integralmente).

## 1. Tabelas Existentes Reutilizadas (sem alteração estrutural)

| Tabela | Modelo Prisma | Operações nesta feature |
|--------|---------------|-------------------------|
| `supplier_products` | `SupplierProduct` | Leitura paginada, criação, edição, toggle `active`, exclusão física (somente sem vínculos) e upsert em massa. |
| `supplier_variant_inventory` | `SupplierVariantInventory` | Criação, edição preservando `id`, remoção (bloqueada se `supplierOrders > 0`) e upsert em massa. |
| `supplier_brand_pix_keys` | `SupplierBrandPixKey` | Listagem, criação, edição e toggle `active` na aba **Cadastrar fornecedor**. |
| `admin_audit_logs` | `AdminAuditLog` | Registro de novos `eventType` (ver seção 2). |
| `supplier_orders`, `catalog_listing_items`, `user_saved_catalog_items` | `SupplierOrder`, `CatalogListingItem`, `UserSavedCatalogItem` | Somente `count()` para exibir impacto e travar exclusão física (`RN-06`). |

## 2. Novos Valores de `eventType` em `admin_audit_logs` (coluna `VARCHAR(64)`)

- `ADMIN_DROPSHIPPING_PRODUCT_CREATED`
- `ADMIN_DROPSHIPPING_PRODUCT_UPDATED`
- `ADMIN_DROPSHIPPING_PRODUCT_TOGGLED`
- `ADMIN_DROPSHIPPING_PRODUCT_DELETED`
- `ADMIN_DROPSHIPPING_IMAGE_UPLOADED`
- `ADMIN_DROPSHIPPING_IMPORT_CONFIRMED`
- `ADMIN_SUPPLIER_PIX_CREATED`
- `ADMIN_SUPPLIER_PIX_UPDATED`
- `ADMIN_SUPPLIER_PIX_TOGGLED`

*(Nenhum dado sensível bruto de chave PIX vai em `metadata`: apenas `pixKeyMasked`.)*
