# Legacy Impact: Gerenciamento de Produtos Próprios e Anúncios

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD.
>
> - **Identificador:** `003-product-listing-management`
> - **Data:** `2026-12-15`
> - **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` | `allowedPaths`: `["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Mapeamento de arquivos criados e atualizados

| Arquivo afetado | Componente (`_reversa_sdd/sdd/`) | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `package.json`, `package-lock.json`, `.env.example`, `src/lib/env.ts`, `src/lib/storage/object-storage.ts` | `product-listing-management` (`#7-requisitos-não-funcionais`, `#10-integrações-e-dependências`) | `componente-novo` | HIGH | Dependência `exceljs` para `.xlsx`, variável `BLOB_READ_WRITE_TOKEN`, validação por magic bytes (JPG/PNG/WebP <= 5 MB), validação anti-SSRF de URL externa e `ObjectStorageProvider` (Vercel Blob REST + fallback dev). |
| `prisma/schema.prisma`, `prisma/migrations/0003_product_listing_management/migration.sql` | `product-listing-management` (`#9-modelo-de-dados`) | `componente-novo` | HIGH | Enums `CatalogListingStatus` e `ManagementItemSource`, modelos `InternalProduct` (índice parcial único de SKU ativo por usuário), `CatalogListing` (`own_product_ids` e `dropshipping_product_ids`), `CatalogListingItem` e `ManagementAuditLog`. |
| `src/modules/management/*` (`types.ts`, `audit.service.ts`, `prisma-management.repository.ts`, `product.service.ts`, `product-import.service.ts`, `listing.service.ts`, `index.ts`) | `product-listing-management` (`#6-requisitos-funcionais`, `#11-edge-cases-e-tratamento-de-erros`) | `componente-novo` | HIGH | Domínio isolado das 2 etapas: Produtos (sem vínculo de marketplace), importação em lote `.xlsx`/`.csv` com `UPSERT`/`SKIP` e sanitização anti-formula injection, Anúncios com herança 1 vs. >1 produtos e gancho `ListingPublicationHook`. |
| `src/app/api/management/*` (`products/*`, `uploads/image/route.ts`, `listings/*`) | `product-listing-management` (`#61-requisitos-principais`) | `componente-novo` | HIGH | Route Handlers autenticados por sessão (`requireApiSession`) com isolamento estrito por `userId`, download de modelo `.xlsx`/`.csv`, preview/confirm de planilha, upload multipart e gestão de Anúncios. |
| `src/app/gerenciamento/produtos/page.tsx`, `src/app/gerenciamento/anuncios/page.tsx`, `src/components/management/*` (`ProductsManagementClient.tsx`, `ProductFormModal.tsx`, `ProductImportModal.tsx`, `ListingsManagementClient.tsx`, `ListingFormModal.tsx`) | `product-listing-management` (`#8-design-e-interface`) | `componente-novo` | MEDIUM | Substituição dos placeholders por interfaces responsivas (360–1440 px) separando Etapa 1 (Produtos sem marketplaces) e Etapa 2 (Anúncios com Produtos Próprios, espaço preparado para Dropshipping e herança 1 vs. >1). |
| `tests/helpers/in-memory-management-repository.ts`, `tests/unit/management-*.test.ts`, `tests/integration/management-api.test.ts` | `product-listing-management` (`#6-requisitos-funcionais`, `#11-edge-cases`) | `componente-novo` | LOW | Cobertura automatizada de storage/magic bytes, CRUD de produtos, importação `.xlsx`/`.csv`, herança 1 vs. N produtos em anúncios e contratos HTTP. |

## 2. Diff conceitual por componente

- **`product-listing-management` (`_reversa_sdd/sdd/product-listing-management.md`):** Terceiro módulo entregue no projeto greenfield **milhaum**, refinado pelos esclarecimentos da sessão `2026-12-15` para separar a jornada em duas etapas: Etapa 1 (cadastro manual/planilha de `InternalProduct` em `/gerenciamento/produtos` sem qualquer vínculo com marketplaces) e Etapa 2 (criação de `CatalogListing` em `/gerenciamento/anuncios` com listas de produtos próprios e dropshipping preparado para `004-dropshipping-catalog`, aplicando herança editável para 1 produto e preenchimento manual para kits). A publicação externa nas APIs dos canais fica desacoplada via `ListingPublicationHook` para etapa dedicada, e o fluxo contrário de importar anúncios externos foi excluído do escopo do MVP.

## 3. Preservadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente extraídas em `_reversa_sdd/domain.md`.

## 4. Modificadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente modificadas.
## 5. Atualização da Reabertura (`2026-12-15` — Migração `0004`)

- **Arquivos adicionais/estendidos:** `prisma/migrations/0004_product_variants_and_listing_gallery/migration.sql` (`product_variants`, `variation_attributes`, `image_urls`, `is_kit`, `product_variant_id`, `sale_price` e `stock_quantity` por variação), `src/lib/storage/image-validation.ts`, `src/modules/management/*` e `src/components/management/*`.
- **Delta funcional:** Inclusão de Variações/Opções de Produtos (formulário + planilha `sku_pai`), galeria ordenada de até 8 imagens por Anúncio (sem herança automática da imagem do Produto), seleção multi-variação (`2a`), kits permitindo repetir o mesmo Produto com variações diferentes e rótulos `Altura/Largura/Comprimento Embalagem (cm)`.

## 6. Atualização de Conexão do Anúncio (`2026-12-15` — Migração `0005`)

- **Arquivos atualizados/adicionados:** `prisma/schema.prisma`, `prisma/migrations/0005_listing_connection_status/migration.sql`, `src/modules/management/listing.service.ts`, `src/app/api/management/listings/[id]/connect/route.ts` (substituindo `/ready`) e `src/components/management/ListingsManagementClient.tsx`.
- **Delta funcional:** Remoção dos status `DRAFT` (`Rascunho`) e `READY_FOR_INTEGRATION` (`Pronto para integrar`). Todo Anúncio passa a nascer como `NOT_CONNECTED` (`Não conectado`), e o botão mockup `Conectar` alterna para `CONNECTED` (`Conectado`) enquanto a publicação real com marketplaces é preparada para etapa dedicada.
