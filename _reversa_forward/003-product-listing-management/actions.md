# Actions: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Roadmap: `_reversa_forward/003-product-listing-management/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 34 |
| Paralelizáveis (`[//]`) | 26 |
| Maior cadeia de dependência | 10 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Instalar `exceljs` em `package.json` e adicionar `BLOB_READ_WRITE_TOKEN` em `.env.example` e `src/lib/env.ts` | - | `[//]` | `src/lib/env.ts` | 🟢 | [X] |
| T002 | Implementar validação de imagem (magic bytes JPG/PNG/WebP <= 5 MB, URL anti-SSRF) e `ObjectStorageProvider` (Vercel Blob REST + fallback dev) | T001 | `[//]` | `src/lib/storage/object-storage.ts` | 🟢 | [X] |
| T003 | Adicionar enums (`CatalogListingStatus`, `ManagementItemSource`) e modelos (`InternalProduct`, `CatalogListing`, `CatalogListingItem`, `ManagementAuditLog`) em `prisma/schema.prisma` | - | `[//]` | `prisma/schema.prisma` | 🟢 | [X] |
| T004 | Criar tipos de domínio, DTOs públicos, interface `ListingPublicationHook` e validadores Zod de Produtos e Anúncios | - | `[//]` | `src/modules/management/types.ts` | 🟢 | [X] |
| T005 | Gerar migração `0003_product_listing_management` com índice parcial único `internal_products_active_sku_uniq` | T003 | `[//]` | `prisma/migrations/0003_product_listing_management/migration.sql` | 🟡 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T006 | Criar testes unitários de validação de imagem (magic bytes, limite 5 MB, URL segura) e `ObjectStorageProvider` | T002 | `[//]` | `tests/unit/management-image-storage.test.ts` | 🟢 | [X] |
| T007 | Criar testes unitários de Produtos (CRUD, SKU único por usuário, soft delete e desvinculação segura) | T004 | `[//]` | `tests/unit/management-products.test.ts` | 🟢 | [X] |
| T008 | Criar testes unitários de geração de modelo e importação `.xlsx`/`.csv` (anti-formula injection, erros linha a linha, `UPSERT` vs `SKIP`) | T004 | `[//]` | `tests/unit/management-spreadsheet-import.test.ts` | 🟢 | [X] |
| T009 | Criar testes unitários de Anúncios (`ownProductIds`, `dropshippingProductIds`, herança 1 vs. >1 produtos, custo somado e prontidão) | T004 | `[//]` | `tests/unit/management-listings.test.ts` | 🟢 | [X] |
| T010 | Criar `InMemoryManagementRepository` e testes de integração dos endpoints `/api/management/*` | T004 | `[//]` | `tests/integration/management-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T011 | Implementar `PrismaManagementRepository` (Produtos, upsert em lote, Anúncios sincronizando arrays + `CatalogListingItem` e auditoria) | T003, T004 | `[//]` | `src/modules/management/prisma-management.repository.ts` | 🟢 | [X] |
| T012 | Implementar `ManagementAuditService` usando `anonymizeIp` sem expor dados sensíveis | T004 | `[//]` | `src/modules/management/audit.service.ts` | 🟡 | [X] |
| T013 | Implementar `ProductService` (listagem paginada 10/25/50, busca por SKU/título, criação, edição e exclusão segura com aviso de vínculo) | T007, T011, T012 | - | `src/modules/management/product.service.ts` | 🟢 | [X] |
| T014 | Implementar `ProductImportService` (template `.xlsx`/`.csv`, parsing, sanitização, preview linha a linha e confirmação `UPSERT`/`SKIP`) | T001, T008, T011, T012 | - | `src/modules/management/product-import.service.ts` | 🟢 | [X] |
| T015 | Implementar `ListingService` e `NoopListingPublicationHook` (lista de produtos próprios, estrutura dropshipping, herança 1 vs. >1 e prontidão) | T009, T011, T012 | - | `src/modules/management/listing.service.ts` | 🟢 | [X] |
| T016 | Criar módulo de composição `src/modules/management/index.ts` exportando serviços, storage e hooks públicos | T002, T013, T014, T015 | - | `src/modules/management/index.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T017 | Criar Route Handler `GET/POST /api/management/products` | T010, T016 | `[//]` | `src/app/api/management/products/route.ts` | 🟢 | [X] |
| T018 | Criar Route Handler `PATCH/DELETE /api/management/products/[id]` com tratamento de `PRODUCT_LINKED_TO_LISTINGS` | T010, T016 | `[//]` | `src/app/api/management/products/[id]/route.ts` | 🟢 | [X] |
| T019 | Criar Route Handler `GET /api/management/products/import/template` para download de modelo `.xlsx`/`.csv` | T010, T016 | `[//]` | `src/app/api/management/products/import/template/route.ts` | 🟢 | [X] |
| T020 | Criar Route Handler `POST /api/management/products/import/preview` | T010, T016 | `[//]` | `src/app/api/management/products/import/preview/route.ts` | 🟢 | [X] |
| T021 | Criar Route Handler `POST /api/management/products/import/confirm` | T010, T016 | `[//]` | `src/app/api/management/products/import/confirm/route.ts` | 🟢 | [X] |
| T022 | Criar Route Handler `POST /api/management/uploads/image` para upload multipart (<= 5 MB) ao `ObjectStorageProvider` | T006, T010, T016 | `[//]` | `src/app/api/management/uploads/image/route.ts` | 🟢 | [X] |
| T023 | Criar Route Handler `GET/POST /api/management/listings` | T010, T016 | `[//]` | `src/app/api/management/listings/route.ts` | 🟢 | [X] |
| T024 | Criar Route Handler `PATCH/DELETE /api/management/listings/[id]` | T010, T016 | `[//]` | `src/app/api/management/listings/[id]/route.ts` | 🟢 | [X] |
| T025 | Criar Route Handler `POST /api/management/listings/[id]/ready` | T010, T016 | `[//]` | `src/app/api/management/listings/[id]/ready/route.ts` | 🟢 | [X] |
| T026 | Construir `ProductFormModal` (campos obrigatórios/opcionais, upload/URL com pré-visualização, sem vínculo de marketplace) | T017, T018, T022 | `[//]` | `src/components/management/ProductFormModal.tsx` | 🟢 | [X] |
| T027 | Construir `ProductImportModal` (download do modelo, pré-validação linha a linha e escolha explícita `UPSERT`/`SKIP`) | T019, T020, T021 | `[//]` | `src/components/management/ProductImportModal.tsx` | 🟢 | [X] |
| T028 | Construir `ProductsManagementClient` e atualizar `src/app/gerenciamento/produtos/page.tsx` | T026, T027 | - | `src/app/gerenciamento/produtos/page.tsx` | 🟢 | [X] |
| T029 | Construir `ListingFormModal` (Produtos Próprios, seção Dropshipping "Em breve", regra de herança 1 vs. >1 produtos e custo somado) | T023, T024 | `[//]` | `src/components/management/ListingFormModal.tsx` | 🟢 | [X] |
| T030 | Construir `ListingsManagementClient` e atualizar `src/app/gerenciamento/anuncios/page.tsx` | T025, T029 | - | `src/app/gerenciamento/anuncios/page.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T031 | Refinar responsividade (360–1440 px, cartões no mobile) e estados de loading anti-duplo clique na UI de Gerenciamento | T028, T030 | `[//]` | `src/components/management/ListingsManagementClient.tsx` | 🟡 | [X] |
| T032 | Aplicar migração `0003_product_listing_management` no PostgreSQL configurado e validar `prisma migrate status` | T005 | `[//]` | `prisma/migrations/0003_product_listing_management/migration.sql` | 🟢 | [X] |
| T033 | Executar suíte completa de verificação (`npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`) | T006, T007, T008, T009, T010, T031, T032 | - | `tests/integration/management-api.test.ts` | 🟢 | [X] |
| T034 | Atualizar `onboarding.md` com resultados finais de verificação | T033 | - | `_reversa_forward/003-product-listing-management/onboarding.md` | 🟢 | [X] |

## Notas de execução

<!-- Reservado para /reversa-coding registrar observações de execução. -->

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-15 | Versão inicial gerada por `/reversa-to-do` | reversa |