# Legacy Impact: Catálogo de Dropshipping e Integração com Anúncios

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD.
>
> - **Identificador:** `004-dropshipping-catalog`
> - **Data:** `2026-12-16`
> - **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` | `allowedPaths`: `["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Mapeamento de arquivos criados e atualizados

| Arquivo afetado | Componente (`_reversa_sdd/sdd/`) | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `src/lib/storage/object-storage.ts`, `src/lib/storage/image-validation.ts`, `src/app/api/management/uploads/image/route.ts` | `dropshipping-catalog` (`#7`, `#10`) | `componente-novo` | HIGH | Suporte a pasta/prefixo separado `dropshipping/` no `ObjectStorageProvider` (Vercel Blob + fallback dev local) mantendo abstração desacoplada para futura migração ao Cloudflare R2 (`1a`). |
| `prisma/schema.prisma`, `prisma/migrations/0006_dropshipping_catalog/migration.sql` | `dropshipping-catalog` (`#9-modelo-de-dados`) | `componente-novo` | HIGH | Enum `SupplierVariantAvailability`, tabelas `supplier_products` (pacote completo `3a`), `supplier_variant_inventory`, `user_saved_catalog_items`, `dropshipping_audit_logs`, além de `supplier_variant_id` e FKs em `catalog_listing_items`. |
| `src/modules/dropshipping/*` (`types.ts`, `audit.service.ts`, `catalog-seed.ts`, `prisma-dropshipping.repository.ts`, `catalog.service.ts`, `index.ts`) | `dropshipping-catalog` (`#6-requisitos-funcionais`, `#11-edge-cases`) | `componente-novo` | HIGH | Domínio isolado de Catálogo de Fabricantes em base própria, `"Meus Anúncios"` (10/página, busca por nome/SKU, remoção com recálculo de página), catálogo inicial idempotente, ingestão de mídia em `dropshipping/` e contratos de fronteira para `Vendas > Meus Pedidos` (`4e`/`5a`). |
| `src/modules/management/*` (`types.ts`, `prisma-management.repository.ts`, `listing.service.ts`, `index.ts`) | `product-listing-management` + `dropshipping-catalog` (`#6-requisitos-funcionais`) | `componente-novo` | HIGH | Habilitação de `dropshippingProducts`/`dropshippingProductIds` nos Anúncios, regra de herança `3a` (descrição, marca, NCM, peso e dimensões quando `1` produto) e suporte a kits mistos (`OWN` + `DROPSHIPPING`). |
| `src/app/api/dropshipping/*` (`catalog/route.ts`, `my-listings/route.ts`, `my-listings/[supplierProductId]/route.ts`) | `dropshipping-catalog` (`#6-requisitos-funcionais`) | `componente-novo` | HIGH | Route Handlers autenticados por sessão (`requireApiSession`) com isolamento por usuário para o Catálogo de Fabricantes e `"Meus Anúncios"`. |
| `src/app/dropshipping/page.tsx`, `src/components/dropshipping/*` (`DropshippingHubClient.tsx`, `SupplierProductCard.tsx`, `RemoverAnuncioModal.tsx`), `src/app/gerenciamento/anuncios/page.tsx`, `src/components/management/ListingsManagementClient.tsx`, `src/components/management/ListingFormModal.tsx` | `dropshipping-catalog` (`#8-design-e-interface`) | `componente-novo` | MEDIUM | Substituição do placeholder `/dropshipping` pela interface responsiva (`360–1440 px`) com abas `"Meus Anúncios"` e `"Catálogo de Fabricantes"`, sanfona `"Ver variações"`, modal `RemoverAnuncio`, atalho `"Criar Anúncio"` (sem `"Criar Pedido"` em Dropshipping) e habilitação da aba `Dropshipping` em `ListingFormModal`. |
| `tests/helpers/in-memory-dropshipping-repository.ts`, `tests/unit/dropshipping-*.test.ts`, `tests/unit/management-listings.test.ts`, `tests/integration/dropshipping-api.test.ts` | `dropshipping-catalog` (`#6`, `#11`) | `componente-novo` | LOW | Cobertura automatizada de prefixo `dropshipping/`, paginação/recálculo de `"Meus Anúncios"`, isolamento por usuário, herança `3a`, kits mistos e remoção segura preservando Anúncios. |

## 2. Diff conceitual por componente

- **`dropshipping-catalog` (`_reversa_sdd/sdd/dropshipping-catalog.md`):** Quarto módulo entregue no projeto greenfield **milhaum**, consolidando os esclarecimentos da sessão `2026-12-16`: catálogo em base própria (`SupplierProduct` + `SupplierVariantInventory`) com imagens segregadas em `dropshipping/` no `ObjectStorageProvider` (`1a`), lista pessoal `"Meus Anúncios"` (`UserSavedCatalogItem`, 10 itens/página, busca, sanfona `"Ver variações"` e modal `RemoverAnuncio`), integração direta com `Gerenciamento > Anúncios` via `dropshipping_product_ids`/`CatalogListingItem` (`2a` + `3a`, com atalho `"Criar Anúncio"`), e remoção da criação direta de pedidos na página de Dropshipping transferindo o Registro Interno ao fabricante para o fluxo `Vendas > Meus Pedidos` (`4e` + `5a`).

## 3. Preservadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente extraídas em `_reversa_sdd/domain.md`.

## 4. Modificadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente modificadas.
