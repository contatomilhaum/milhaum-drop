# Catálogo e Favoritos de Dropshipping — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `catalogo-e-favoritos-dropshipping` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/dropshipping/catalog` | `?q=&page=&pageSize=` | `DropshippingCatalogPageDto` | 200, 400, 401 |
| GET | `/api/dropshipping/my-listings` | `?q=&page=&pageSize=` | `DropshippingCatalogPageDto` (10/pág) | 200, 400, 401 |
| POST | `/api/dropshipping/my-listings` | `{ supplierProductId }` | Item salvo | 201, 400, 401, 404 |
| DELETE | `/api/dropshipping/my-listings/[supplierProductId]` | — | Resultado da remoção | 200, 401, 404 |
| GET | `/api/dropshipping/products/[id]` | `id: string` | `{ product: PublicSupplierProductDto }` | 200, 400, 401, 404 |

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `DropshippingCatalogService.listCatalog` | `(userId, rawQuery)` | `Promise<DropshippingCatalogPageDto>` | Chama `ensureSeeded` |
| `DropshippingCatalogService.listMyListings` | `(userId, rawQuery)` | `Promise<DropshippingCatalogPageDto>` | Fixo em 10/página + clamp |
| `DropshippingCatalogService.addToMyListings` | `(userId, rawInput, ip)` | `Promise<...>` | Favorita produto ativo |
| `DropshippingCatalogService.removeFromMyListings` | `(userId, id, ip)` | `Promise<...>` | Remove de `UserSavedCatalogItem` |
| `DropshippingCatalogService.getProductDetail` | `(userId, id)` | `Promise<PublicSupplierProductDto>` | Detalhe completo SSR/API |

## Fluxo Principal
1. **Catálogo e Favoritos (`catalog.service.ts`):** `listCatalog` executa seed idempotente caso tabela esteja vazia, filtra `SupplierProduct` com `active = true` e anota `isSavedInMyListings`/`savedAt` com base em `UserSavedCatalogItem` do usuário. `listMyListings` força `pageSize = 10` e recalcula página válida se o total encolher. 🟢
2. **Página de Detalhes (`/dropshipping/[id]/page.tsx` + `ProductDetailClient`):** SSR valida sessão (`requireShellSession`), carrega `catalogService.getProductDetail`, consolida `mainImageUrl` + `imageUrls` em `galleryImages` e renderiza `ProductImageCarousel` (com botões de download unitário e em lote via `fetch(..., { mode: "cors" })` → `URL.createObjectURL`), especificações e ações (`Coração` + `Adicionar aos anúncios`). 🟢
3. **Ponte para Anúncios:** `listAvailableForListingBuilder` entrega itens ativos ao módulo `management`; o clique em `"Adicionar aos anúncios"` navega para `/gerenciamento/anuncios?dropshippingProductId=<id>`. 🟢

## Fluxos Alternativos
- **CORS bloqueado no download de imagem externa:** `downloadSingleOriginalImage` captura erro ou resposta `!ok` e abre `window.open(url, "_blank", "noopener,noreferrer")` em resolução original. 🟢
- **Produto inativo ou inexistente:** `/dropshipping/[id]` exibe estado amigável com botão `"← Voltar para Catálogo"` para erros 400/404 em vez de erro 500. 🟢

## Dependências
- `PrismaDropshippingRepository` — acesso a `SupplierProduct`, `SupplierVariantInventory`, `UserSavedCatalogItem`, `DropshippingAuditLog`.
- `ObjectStorageProvider` (`folder: "dropshipping"`) — segregação física de mídia do catálogo.
- Módulo `management` (`ListingService`) — consumidor da fronteira `listAvailableForListingBuilder` e destino do deep-link de anúncio.

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Consolidação de todas as imagens de variação em `SupplierProduct.mainImageUrl` e `imageUrls` | Migration `0007`, `prisma/schema.prisma` | 🟢 |
| Contrato de fronteira `SupplierOrder*` isolado em `types.ts` até implementação de `Vendas > Meus Pedidos` | `src/modules/dropshipping/types.ts` | 🟢 |
| Separação semântica entre "Meus Favoritos" (curadoria) e "Anúncios" (`CatalogListing`) | Commit `15be512` | 🟢 |

## Estado Interno
- `SupplierProduct`: `supplierSku`, `supplierName`, `title`, `description`, `baseCostPrice`, `mainImageUrl`, `imageUrls` (array), dimensões/peso, `active`. 🟢
- `UserSavedCatalogItem`: relacionamento `(userId, supplierProductId)` único. 🟢

## Observabilidade
- `DropshippingAuditLog`: registra eventos de catálogo, favoritos e visualização detalhada. 🟢

## Riscos e Lacunas
- 🔴 **`Vendas > Meus Pedidos` / `SupplierOrderFulfillmentBoundary`:** Fronteira tipada definida em `types.ts`, porém ainda sem serviço consumidor implementado no módulo `Vendas`.
- 🟡 **Migração Blob → Cloudflare R2:** Catálogo já isola pasta `"dropshipping"`, mas adaptador R2 e ingestão em massa das imagens externas (1,4 GB) permanecem planejados para escala futura.
