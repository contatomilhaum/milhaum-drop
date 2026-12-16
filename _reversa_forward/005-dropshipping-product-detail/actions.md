# Actions: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`
> Roadmap: `_reversa_forward/005-dropshipping-product-detail/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 20 |
| Paralelizáveis (`[//]`) | 14 |
| Maior cadeia de dependência | 9 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Remover coluna/campo `imageUrl` de `SupplierVariantInventory` em `prisma/schema.prisma` (`2b`) | - | `[//]` | `prisma/schema.prisma` | 🟢 | [X] |
| T002 | Atualizar `src/modules/dropshipping/types.ts` removendo `imageUrl` das variantes, consolidando `imageUrls` em `toPublicSupplierProductDto` e adicionando `findActiveCatalogProductDetailForUser` | - | `[//]` | `src/modules/dropshipping/types.ts` | 🟢 | [X] |
| T003 | Gerar imagens de amostra válidas em `public/uploads/dropshipping/samples/` para validação do carrossel e download em tamanho original | - | `[//]` | `public/uploads/dropshipping/samples/tsl-gar-1.png` | 🟡 | [X] |
| T004 | Gerar migração `0007_dropshipping_unified_gallery` consolidando eventuais `image_url` de variantes em `supplier_products.image_urls` antes do `DROP COLUMN` | T001 | - | `prisma/migrations/0007_dropshipping_unified_gallery/migration.sql` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Atualizar `tests/helpers/in-memory-dropshipping-repository.ts` e `tests/unit/dropshipping-catalog.test.ts` com cobertura de `getProductDetail` (galeria única, ativo, favorito, 404/400) | T002 | `[//]` | `tests/unit/dropshipping-catalog.test.ts` | 🟢 | [X] |
| T006 | Atualizar `tests/unit/management-listings.test.ts` removendo `imageUrl` de variantes de dropshipping | T002 | `[//]` | `tests/unit/management-listings.test.ts` | 🟢 | [X] |
| T007 | Atualizar `tests/integration/dropshipping-api.test.ts` validando detalhes do produto e ausência de imagem exclusiva por variação | T002 | `[//]` | `tests/integration/dropshipping-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T008 | Atualizar `PrismaDropshippingRepository` com `findActiveCatalogProductDetailForUser` e remoção de `imageUrl` nas variantes | T001, T002 | `[//]` | `src/modules/dropshipping/prisma-dropshipping.repository.ts` | 🟢 | [X] |
| T009 | Atualizar `src/modules/dropshipping/catalog-seed.ts` associando imagens de amostra na galeria principal dos produtos e backfill seguro para itens de demonstração sem imagens | T002, T003 | `[//]` | `src/modules/dropshipping/catalog-seed.ts` | 🟡 | [X] |
| T010 | Atualizar `src/modules/management/listing.service.ts` para ler `imageUrl` de itens `DROPSHIPPING` diretamente de `dropProd.mainImageUrl ?? dropProd.imageUrls[0]` | T002 | `[//]` | `src/modules/management/listing.service.ts` | 🟢 | [X] |
| T011 | Implementar `getProductDetail(userId, rawSupplierProductId)` em `DropshippingCatalogService` | T005, T008, T009 | - | `src/modules/dropshipping/catalog.service.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T012 | Criar Route Handler `GET /api/dropshipping/products/[id]` | T007, T011 | `[//]` | `src/app/api/dropshipping/products/[id]/route.ts` | 🟢 | [X] |
| T013 | Construir `ProductImageCarousel.tsx` (imagem ativa, setas, miniaturas clicáveis, placeholder vazio e download em tamanho original com fallback CORS) | T002 | `[//]` | `src/components/dropshipping/ProductImageCarousel.tsx` | 🟢 | [X] |
| T014 | Atualizar `SupplierProductCard.tsx` com links `<Link href="/dropshipping/[id]">` na imagem, título e atalho `"Ver detalhes"` abrindo na mesma aba | T002 | `[//]` | `src/components/dropshipping/SupplierProductCard.tsx` | 🟢 | [X] |
| T015 | Construir `ProductDetailClient.tsx` (`"Voltar para Catálogo"`, carrossel + download, descrição completa, ficha técnica/embalagem, grade de variações, `"Adicionar aos anúncios"` e coração direto) | T012, T013 | - | `src/components/dropshipping/ProductDetailClient.tsx` | 🟢 | [X] |
| T016 | Criar página `src/app/dropshipping/[id]/page.tsx` carregando detalhes e exibindo estado amigável de produto não encontrado com `"Voltar para Catálogo"` | T015 | - | `src/app/dropshipping/[id]/page.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T017 | Refinar responsividade (`360 px`–`1440 px`) em `ProductDetailClient.tsx` e `ProductImageCarousel.tsx` | T014, T016 | `[//]` | `src/components/dropshipping/ProductDetailClient.tsx` | 🟡 | [X] |
| T018 | Aplicar migração `0007_dropshipping_unified_gallery` no PostgreSQL (Neon) e validar `npx.cmd prisma migrate status` | T004 | `[//]` | `prisma/migrations/0007_dropshipping_unified_gallery/migration.sql` | 🟢 | [X] |
| T019 | Executar suíte completa de verificação (`npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`) após última edição | T005, T006, T007, T010, T017, T018 | - | `tests/integration/dropshipping-api.test.ts` | 🟢 | [X] |
| T020 | Atualizar `onboarding.md` com resultados finais de verificação | T019 | - | `_reversa_forward/005-dropshipping-product-detail/onboarding.md` | 🟢 | [X] |

## Notas de execução

<!-- Reservado para /reversa-coding registrar observações de execução. -->

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-to-do` | reversa |
