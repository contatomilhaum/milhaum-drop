# Data Delta: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Base de referência: `prisma/schema.prisma` (entregas `001` e `002`) + `_reversa_sdd/sdd/product-listing-management.md#9-modelo-de-dados` + `requirements.md`

## 1. Visão geral do delta

Sobre o schema atual (`User`, `Session`, `PasswordResetToken`, `RateLimitBucket`, `PasswordResetQuota`, `AuthAuditLog`, `MarketplaceConnection`, `MarketplaceOAuthState`, `MarketplaceAuditLog`), esta entrega adiciona os enums e tabelas para a Etapa 1 (**Produtos**, sem vínculo com marketplaces) e Etapa 2 (**Anúncios**, com lista de produtos próprios, lista de produtos de dropshipping e herança 1 vs. N), além de trilha de auditoria do módulo `management`. Nenhuma coluna das tabelas existentes de `001` e `002` é alterada.

## 2. Enums novos

| Enum | Valores | Finalidade |
|---|---|---|
| `CatalogListingStatus` | `NOT_CONNECTED`, `CONNECTED`, `ARCHIVED` | Ciclo de vida de conexão do Anúncio com os marketplaces (`RF-04`, `RF-06`). Todo Anúncio nasce em `NOT_CONNECTED`. |
| `ManagementItemSource` | `OWN`, `DROPSHIPPING` | Origem de cada item vinculado ao Anúncio (`RN-02`). |

## 3. Alterações e entidades novas

### 3.1 Alteração em `User` (Tabela `users`)
- **Novas relações virtuais no Prisma (sem alteração de colunas SQL em `users`):**
  - `internalProducts InternalProduct[]`
  - `catalogListings CatalogListing[]`
  - `managementAuditLogs ManagementAuditLog[]`

### 3.2 `InternalProduct` (Tabela `internal_products` — "Produtos")

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador do produto |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Isolamento por vendedor (`RN-05`) |
| `internal_sku` | `VARCHAR(80)` | Não | Único por `user_id` entre ativos (`deleted_at IS NULL`) | Chave de negócio e upsert por planilha (`RF-02`, `RF-03`) |
| `title` | `VARCHAR(255)` | Não | Obrigatório | Nome do produto (`RF-02`) |
| `image_url` | `TEXT` | Sim | URL externa validada ou URL de objeto armazenado | Imagem opcional (`RF-02`) |
| `cost_price` | `DECIMAL(12,2)` | Não | Obrigatório, `>= 0` | Preço de custo (`RF-02`) |
| `extra_cost` | `DECIMAL(12,2)` | Não | Default `0.00`, `>= 0` | Custo extra opcional (`RF-02`) |
| `brand` | `VARCHAR(120)` | Sim | Opcional | Característica padrão herdável (`RN-03`) |
| `ncm` | `VARCHAR(20)` | Sim | Opcional | NCM padrão herdável (`RN-03`) |
| `weight_kg` | `DECIMAL(10,3)` | Sim | Opcional, `>= 0` | Peso em kg padrão herdável (`RN-03`) |
| `height_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | Altura em cm padrão herdável (`RN-03`) |
| `width_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | Largura em cm padrão herdável (`RN-03`) |
| `length_cm` | `DECIMAL(10,2)` | Sim | Opcional, `>= 0` | Comprimento em cm padrão herdável (`RN-03`) |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ(6)` | Não | `@updatedAt` | Auditoria |
| `deleted_at` | `TIMESTAMPTZ(6)` | Sim | `NULL` quando ativo | Exclusão segura preservando histórico (`RN-07`) |

**Índices em `internal_products`:**
1. `@@index([userId, deletedAt, createdAt])`: acelera listagem paginada e busca (`< 300 ms`).
2. **Índice parcial único SQL (na migração `0003`):**
   ```sql
   CREATE UNIQUE INDEX "internal_products_active_sku_uniq"
   ON "internal_products" ("user_id", "internal_sku")
   WHERE "deleted_at" IS NULL;
   ```

### 3.3 `CatalogListing` (Tabela `catalog_listings` — "Anúncios")

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador do anúncio |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Isolamento por vendedor |
| `title` | `VARCHAR(255)` | Não | Obrigatório | Título do anúncio (`RF-04`) |
| `description` | `TEXT` | Sim | Opcional no rascunho; exigido para pronto se aplicável | Descrição do anúncio (`RF-04`, `RF-06`) |
| `image_url` | `TEXT` | Sim | Herdada do único produto ou informada no anúncio | Imagem principal (`RF-04`) |
| `sale_price` | `DECIMAL(12,2)` | Não | `>= 0` | Preço de venda base (`RF-04`) |
| `stock_quantity` | `INTEGER` | Não | Default `0`, `>= 0` | Quantidade disponível (`RF-04`) |
| `own_product_ids` | `UUID[]` | Não | Default `{}` | Lista de IDs de produtos próprios vinculados (`RN-02`) |
| `dropshipping_product_ids` | `UUID[]` | Não | Default `{}` | Lista preparada de IDs de dropshipping (`RN-02`, pronto para `004`) |
| `brand` | `VARCHAR(120)` | Sim | Herdado quando 1 produto; preenchido quando > 1 (`RN-03`) | Marca |
| `ncm` | `VARCHAR(20)` | Sim | Herdado quando 1 produto; preenchido quando > 1 (`RN-03`) | NCM |
| `weight_kg` | `DECIMAL(10,3)` | Sim | `>= 0` | Peso em kg |
| `height_cm` | `DECIMAL(10,2)` | Sim | `>= 0` | Altura em cm |
| `width_cm` | `DECIMAL(10,2)` | Sim | `>= 0` | Largura em cm |
| `length_cm` | `DECIMAL(10,2)` | Sim | `>= 0` | Comprimento em cm |
| `status` | `Enum CatalogListingStatus` | Não | Default `NOT_CONNECTED` | Status de conexão com marketplaces (`RF-06`) |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ(6)` | Não | `@updatedAt` | Auditoria |
| `deleted_at` | `TIMESTAMPTZ(6)` | Sim | `NULL` quando ativo | Exclusão segura (`RF-07`) |

### 3.4 `CatalogListingItem` (Tabela `catalog_listing_items` — Junção ordenada e quantidades)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador do vínculo |
| `listing_id` | `UUID` | Não | FK → `catalog_listings.id` (`ON DELETE CASCADE`) | Anúncio pai |
| `source_type` | `Enum ManagementItemSource` | Não | `OWN` ou `DROPSHIPPING` | Origem do item |
| `internal_product_id` | `UUID` | Sim | FK → `internal_products.id` (`ON DELETE SET NULL`), indexado | Produto próprio (quando `OWN`) |
| `dropshipping_product_id` | `UUID` | Sim | Reservado para `004-dropshipping-catalog` | Produto dropshipping (quando `DROPSHIPPING`) |
| `quantity` | `INTEGER` | Não | Default `1`, `>= 1` | Quantidade do item no anúncio/kit |
| `sort_order` | `INTEGER` | Não | Default `0` | Ordem determinística |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |

### 3.5 `ManagementAuditLog` (Tabela `management_audit_logs`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador |
| `user_id` | `UUID` | Sim | FK → `users.id` (`ON DELETE SET NULL`), indexado | Rastreabilidade |
| `entity_type` | `VARCHAR(32)` | Não | `PRODUCT`, `LISTING`, `IMPORT`, `UPLOAD` | Domínio do evento |
| `entity_id` | `UUID` | Sim | ID do registro afetado quando único | Correlação |
| `event_type` | `VARCHAR(64)` | Não | Ex.: `PRODUCT_CREATED`, `PRODUCT_UPDATED`, `PRODUCT_DELETED`, `PRODUCTS_IMPORTED`, `IMAGE_UPLOADED`, `LISTING_CREATED`, `LISTING_UPDATED`, `LISTING_READY`, `LISTING_DELETED` | Observabilidade |
| `ip_anonymized` | `VARCHAR(64)` | Sim | Reutiliza `anonymizeIp` | LGPD |
| `metadata` | `JSONB` | Sim | Contagens e resumos não sensíveis | Diagnóstico |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |

## 4. Migrações necessárias

- **Nome da migração:** `0003_product_listing_management` em `prisma/migrations/0003_product_listing_management/migration.sql`.
- **Diferenças em relação ao rascunho de `_reversa_sdd/sdd/product-listing-management.md#9`:**
  - `InternalProduct` passa a não ter coluna `source_type` nem `dropshipping_product_id`, pois representa exclusivamente os produtos próprios cadastrados manualmente/por planilha na Etapa 1, incorporando características padrão opcionais (`brand`, `ncm`, `weight_kg`, `height_cm`, `width_cm`, `length_cm`) e `deleted_at`.
  - `MarketplaceListing` da spec original é substituído nesta entrega por `CatalogListing` (`Anúncios`) + `CatalogListingItem`, refletindo a arquitetura de 2 etapas definida em `2026-12-15` (Anúncio interno com listas de produtos próprios e de dropshipping antes da integração com marketplaces).
---

## 5. Extensão da Reabertura (`2026-12-15` — Migração `0004_product_variants_and_listing_gallery`)

### 5.1 `ProductVariant` (Tabela `product_variants`)
- `id` (`UUID` PK)
- `product_id` (`UUID`, FK → `internal_products.id` `ON DELETE CASCADE`)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`)
- `variant_sku` (`VARCHAR(80)` — único por `user_id` entre variantes ativas via índice parcial único `product_variants_active_sku_uniq WHERE deleted_at IS NULL`)
- `label` (`VARCHAR(150)` — ex.: `Preto / M`)
- `attributes` (`JSONB` — mapa atributo → valor, ex.: `{"Cor":"Preto","Tamanho":"M"}`)
- `cost_price` (`DECIMAL(12,2)?` — quando nulo, herda `cost_price` do produto pai)
- `extra_cost` (`DECIMAL(12,2)?` — quando nulo, herda `extra_cost` do produto pai)
- `image_url` (`TEXT?`)
- `created_at`, `updated_at`, `deleted_at`

### 5.2 Alterações em `InternalProduct` (`internal_products`)
- `variation_attributes` (`JSONB?` — definição dos eixos de variação cadastrados no produto, ex.: `[{"name":"Cor","values":["Preto","Branco"]}]`)

### 5.3 Alterações em `CatalogListing` (`catalog_listings`) e `CatalogListingItem` (`catalog_listing_items`)
- Em `catalog_listings`:
  - `image_urls` (`TEXT[]`, default `{}` — galeria ordenada de até 8 URLs de imagem; `image_url` mantém espelho da primeira imagem `image_urls[0]`)
  - `is_kit` (`BOOLEAN`, default `false` — diferencia anúncio unitário com variações selecionadas de kit/combo com múltiplos itens)
- Em `catalog_listing_items`:
  - `product_variant_id` (`UUID?`, FK → `product_variants.id` `ON DELETE SET NULL`)
  - `sale_price` (`DECIMAL(12,2)?` — preço de venda por variação no anúncio unitário)
  - `stock_quantity` (`INTEGER?` — estoque por variação no anúncio unitário)