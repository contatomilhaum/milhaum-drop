# Data Delta: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Base de referência: `prisma/schema.prisma` (migrações `0001` a `0005`) + `_reversa_sdd/sdd/dropshipping-catalog.md#9-modelo-de-dados` + `requirements.md`

## 1. Visão geral do delta

Sobre o schema atual (`User`, módulos `auth`, `marketplaces` e `management`), esta entrega adiciona as tabelas do **Catálogo de Fabricantes** em base própria (`supplier_products`, `supplier_variant_inventory`), a lista pessoal **"Meus Anúncios"** (`user_saved_catalog_items`), a trilha de auditoria (`dropshipping_audit_logs`) e o vínculo relacional de variante de dropshipping em `catalog_listing_items` (`supplier_variant_id` + FKs para `SupplierProduct` e `SupplierVariantInventory`). A tabela de pedidos ao fabricante (`SupplierOrder`) tem seus contratos tipados definidos nesta entrega e sua persistência/superfície materializada em `005-sales-abc-orders` junto ao módulo **Vendas > Meus Pedidos** (`RN-03`).

## 2. Enums novos

| Enum | Valores | Finalidade |
|---|---|---|
| `SupplierVariantAvailability` | `IN_STOCK`, `OUT_OF_STOCK` | Status de disponibilidade da variação do fabricante (`RF-03`, `RN-07`). |

## 3. Alterações e entidades novas

### 3.1 Alteração em `User` (Tabela `users`)
- **Novas relações virtuais no Prisma (sem alteração de colunas SQL em `users`):**
  - `savedDropshippingItems UserSavedCatalogItem[]`
  - `dropshippingAuditLogs DropshippingAuditLog[]`

### 3.2 Alteração em `CatalogListingItem` (Tabela `catalog_listing_items`)
- **Coluna nova (nullable, sem impacto nos registros `OWN` existentes):**
  - `supplier_variant_id` (`UUID`, `NULL`, FK → `supplier_variant_inventory.id` com `ON DELETE SET NULL`)
- **Chave estrangeira adicionada na coluna já existente `dropshipping_product_id`:**
  - `dropshipping_product_id` → FK → `supplier_products.id` (`ON DELETE SET NULL`)
- **Índices novos:**
  - `@@index([dropshippingProductId])`
  - `@@index([supplierVariantId])`

### 3.3 `SupplierProduct` (Tabela `supplier_products` — "Catálogo de Fabricantes")

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador do produto no catálogo |
| `supplier_name` | `VARCHAR(150)` | Não | Obrigatório | Nome do fabricante parceiro (`RF-01`) |
| `supplier_sku` | `VARCHAR(80)` | Não | `UNIQUE` | SKU base do produto no fabricante (`RF-01`, `RF-06`) |
| `title` | `VARCHAR(255)` | Não | Obrigatório | Título do produto (`RF-01`) |
| `description` | `TEXT` | Sim | Opcional | Descrição herdável para Anúncios (`3a`, `RF-06`) |
| `main_image_url` | `TEXT` | Sim | URL validada (prefixo `dropshipping/` ou HTTPS) | Imagem principal exibida nos cards (`RF-01`) |
| `image_urls` | `TEXT[]` | Não | Default `{}` | Galeria de referência do fabricante (`3a`, `RF-06`) |
| `base_cost_price` | `DECIMAL(12,2)` | Não | `>= 0` | Preço de custo base para o lojista (`RF-01`) |
| `brand` | `VARCHAR(120)` | Sim | Opcional | Marca herdável (`3a`, `RN-04`) |
| `ncm` | `VARCHAR(20)` | Sim | Opcional | NCM herdável (`3a`, `RN-04`) |
| `weight_kg` | `DECIMAL(10,3)` | Sim | Opcional, `>= 0` | Peso (kg) herdável (`3a`, `RN-04`) |
| `height_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | `Altura Embalagem (cm)` herdável (`3a`, `RN-04`) |
| `width_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | `Largura Embalagem (cm)` herdável (`3a`, `RN-04`) |
| `length_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | `Comprimento Embalagem (cm)` herdável (`3a`, `RN-04`) |
| `has_variants` | `BOOLEAN` | Não | Default `false` | Indica se possui grade de variações (`RF-03`) |
| `variation_attributes` | `JSONB` | Sim | Array `{ name, values[] }` | Definição de atributos das variações (`RF-06`) |
| `stock_quantity` | `INTEGER` | Não | Default `0`, `>= 0` | Estoque para produto sem variação ou agregado (`RF-01`) |
| `track_quantity` | `BOOLEAN` | Não | Default `true` | Se controla saldo numérico ou status `"Sim"`/`"Esgotado"` (`RF-03`) |
| `active` | `BOOLEAN` | Não | Default `true` | Visibilidade no Catálogo de Fabricantes (`RF-01`) |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ(6)` | Não | `@updatedAt` | Auditoria |

**Índices em `supplier_products`:**
- `@@index([active, createdAt])`

### 3.4 `SupplierVariantInventory` (Tabela `supplier_variant_inventory` — "Variações do Fabricante")

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador da variação |
| `supplier_product_id` | `UUID` | Não | FK → `supplier_products.id` (`ON DELETE CASCADE`), indexado | Produto pai no catálogo |
| `variant_name` | `VARCHAR(150)` | Não | Obrigatório | Rótulo da variação (ex.: `"Preto / M"`) (`RF-03`) |
| `variant_sku` | `VARCHAR(80)` | Não | `UNIQUE` | SKU exclusivo da variação (`RF-03`, `RN-07`) |
| `attributes` | `JSONB` | Não | Mapa `{ atributo: valor }` | Atributos estruturados da variação |
| `cost_price` | `DECIMAL(12,2)` | Não | `>= 0` | Preço de custo da variação para o lojista (`RF-06`) |
| `track_quantity` | `BOOLEAN` | Não | Default `true` | Define exibição numérica vs. `"Sim"`/`"Esgotado"` (`RF-03`) |
| `quantity` | `INTEGER` | Não | Default `0`, `>= 0` | Saldo disponível em estoque (`RN-07`) |
| `availability_status` | `Enum SupplierVariantAvailability` | Não | Default `IN_STOCK` | `IN_STOCK` ou `OUT_OF_STOCK` (`RN-07`) |
| `image_url` | `TEXT` | Sim | Opcional | Imagem da variação (`RF-06`) |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ(6)` | Não | `@updatedAt` | Auditoria |

### 3.5 `UserSavedCatalogItem` (Tabela `user_saved_catalog_items` — "Meus Anúncios")

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador do vínculo salvo |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`) | Isolamento estrito por usuário (`RN-01`) |
| `supplier_product_id` | `UUID` | Não | FK → `supplier_products.id` (`ON DELETE CASCADE`) | Produto do catálogo salvo |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Ordenação cronológica na paginação (`RF-02`) |

**Restrições e índices:**
- `@@unique([userId, supplierProductId])` (impede duplicação do mesmo item em `"Meus Anúncios"` para o mesmo usuário)
- `@@index([userId, createdAt])`

### 3.6 `DropshippingAuditLog` (Tabela `dropshipping_audit_logs`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador do evento |
| `user_id` | `UUID` | Sim | FK → `users.id` (`ON DELETE SET NULL`) | Autor da ação |
| `entity_type` | `VARCHAR(32)` | Não | Ex.: `SAVED_ITEM`, `CATALOG_PRODUCT` | Entidade auditada |
| `entity_id` | `UUID` | Sim | ID relacionado | Referência de auditoria |
| `event_type` | `VARCHAR(64)` | Não | Ex.: `SAVED_ITEM_ADDED`, `SAVED_ITEM_REMOVED` | Evento registrado |
| `ip_anonymized` | `VARCHAR(64)` | Sim | IP mascarado via `anonymizeIp` | Compliance LGPD |
| `metadata` | `JSONB` | Sim | Sem segredos ou PII | Contexto da operação |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Timestamp |

## 4. Migração prevista

- **Nome da migração:** `0006_dropshipping_catalog`
- **Impacto em dados existentes:** Aditiva (`CREATE TYPE`, `CREATE TABLE`, `ALTER TABLE catalog_listing_items ADD COLUMN supplier_variant_id` + FKs). Nenhum registro existente de `001`, `002` ou `003` é apagado ou alterado.
