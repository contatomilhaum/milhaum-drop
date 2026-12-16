# Data Delta: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`
> Base de referência: `prisma/schema.prisma` (migrações `0001` a `0006`) + `requirements.md` (`2b`)

## 1. Visão geral do delta

Conforme a decisão `2b` da sessão `/reversa-clarify` (`2026-12-16`), todas as imagens das variações devem residir na galeria principal do produto (`supplier_products.main_image_url` e `supplier_products.image_urls`), sem coluna de imagem exclusiva por variação. Esta migração consolida eventuais URLs pré-existentes de `supplier_variant_inventory.image_url` em `supplier_products.image_urls` e remove a coluna `image_url` de `supplier_variant_inventory`.

## 2. Alterações em entidades existentes

### 2.1 `SupplierVariantInventory` (Tabela `supplier_variant_inventory`)
- **Coluna removida:**
  - `image_url` (`TEXT`, nullable) — removida conforme `RN-02` (`2b`).

### 2.2 `SupplierProduct` (Tabela `supplier_products`)
- **Sem alteração estrutural de colunas** (`main_image_url` e `image_urls` já existem desde a migração `0006`).
- **Backfill preventivo antes da remoção da coluna na variante:** qualquer `image_url` não nulo existente em `supplier_variant_inventory` é concatenado em `supplier_products.image_urls` (sem duplicar URLs já presentes).

## 3. Migração prevista

- **Nome da migração:** `0007_dropshipping_unified_gallery`
- **SQL resumido:**
  1. `UPDATE "supplier_products"` incorporando `image_url` distintos vindos de `supplier_variant_inventory`.
  2. `ALTER TABLE "supplier_variant_inventory" DROP COLUMN "image_url";`.
