# Legacy Impact: Página Individual de Produto do Catálogo de Dropshipping

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD.
>
> - **Identificador:** `005-dropshipping-product-detail`
> - **Data:** `2026-12-16`
> - **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` | `allowedPaths`: `["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Mapeamento de arquivos criados e atualizados

| Arquivo afetado | Componente (`_reversa_sdd/sdd/`) | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `prisma/schema.prisma`, `prisma/migrations/0007_dropshipping_unified_gallery/migration.sql` | `dropshipping-catalog` (`#9-modelo-de-dados`) | `componente-novo` | HIGH | Remoção de `image_url` em `supplier_variant_inventory` (`2b`) precedida de consolidação segura para `supplier_products.image_urls` + backfill de fotos de amostra nos 5 SKUs iniciais sem imagens. |
| `src/modules/dropshipping/*` (`types.ts`, `prisma-dropshipping.repository.ts`, `catalog.service.ts`, `catalog-seed.ts`), `src/modules/management/listing.service.ts` | `dropshipping-catalog` (`#6-requisitos-funcionais`, `#8-design-e-interface`) | `componente-novo` | HIGH | Novo `getProductDetail(userId, id)`, galeria única consolidada sem `imageUrl` nas variantes e preenchimento de imagens de amostra no catálogo inicial. |
| `src/app/api/dropshipping/products/[id]/route.ts` | `dropshipping-catalog` (`#6-requisitos-funcionais`) | `componente-novo` | MEDIUM | Endpoint autenticado `GET /api/dropshipping/products/[id]` retornando ficha completa, galeria consolidada, variações e status em `Meus Favoritos`. |
| `src/app/dropshipping/[id]/page.tsx`, `src/components/dropshipping/ProductDetailClient.tsx`, `src/components/dropshipping/ProductImageCarousel.tsx`, `src/components/dropshipping/SupplierProductCard.tsx`, `public/uploads/dropshipping/samples/*` | `dropshipping-catalog` (`#8-design-e-interface`) | `componente-novo` | MEDIUM | Página individual `/dropshipping/[id]` (carrossel com miniaturas, download em tamanho original, descrição completa, ficha técnica/embalagem, grade de variações, `"Adicionar aos anúncios"`, coração direto sem modal, `"Voltar para Catálogo"` e tela amigável 404), além de links na mesma aba nos cards. |
| `tests/helpers/in-memory-dropshipping-repository.ts`, `tests/unit/dropshipping-catalog.test.ts`, `tests/unit/management-listings.test.ts`, `tests/integration/dropshipping-api.test.ts` | `dropshipping-catalog` (`#6`, `#11`) | `componente-novo` | LOW | Cobertura automatizada de `getProductDetail`, galeria única sem `imageUrl` em variantes, tratamento 400/404 e status de favorito. |

## 2. Diff conceitual por componente

- **`dropshipping-catalog` (`_reversa_sdd/sdd/dropshipping-catalog.md`):** Evolução da entrega `004-dropshipping-catalog` adicionando a página individual `/dropshipping/[id]` acessível na mesma aba pelos cards do Catálogo e de `Meus Favoritos`, com botão `"Voltar para Catálogo"`, carrossel interativo com download em tamanho original, descrição e ficha técnica/embalagem completas, grade de variações sem imagem exclusiva por variante (`2b`), `"Adicionar aos anúncios"` e coração com alternância direta de favorito (`4a`).

## 3. Preservadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente extraídas em `_reversa_sdd/domain.md`.

## 4. Modificadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente modificadas.
