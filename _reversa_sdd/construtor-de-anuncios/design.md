# Construtor de Anúncios — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `construtor-de-anuncios` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/management/listings` | `?q=&channel=&page=&pageSize=` | `PaginatedResult<PublicCatalogListingDto>` | 200, 400, 401 |
| POST | `/api/management/listings` | `createListingSchema` | `{ listing }` | 201, 400, 401, 404, 409 |
| PUT | `/api/management/listings/[id]` | `updateListingSchema` | `{ listing }` | 200, 400, 401, 404, 409 |
| DELETE | `/api/management/listings/[id]` | — | `{ deletedId }` | 200, 401, 404 |
| POST | `/api/management/listings/[id]/connect` | `{ status }` / conexão | `{ listing }` | 200, 400, 401, 404 |

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `ListingService.listListings` | `(userId, rawQuery)` | `Promise<PaginatedResult<PublicCatalogListingDto>>` | Carrega e hidrata itens |
| `ListingService.createListing` | `(userId, rawInput, ip)` | `Promise<PublicCatalogListingDto>` | Resolve itens `OWN`/`DROPSHIPPING` |
| `ListingService.updateListing` | `(id, userId, rawInput, ip)` | `Promise<PublicCatalogListingDto>` | Substitui composição quando enviada |
| `ListingService.setConnectionStatus` | `(id, userId, rawInput, ip)` | `Promise<PublicCatalogListingDto>` | Dispara `publicationHook` |

## Fluxo Principal
1. **Resolução de Itens (`listing.service.ts`):** Separa `items` em `OWN` (`loadAndValidateOwnItems`) e `DROPSHIPPING` (`loadAndValidateDropshippingItems`), confirmando ownership/soft-delete em `InternalProduct` e `active = true` em `SupplierProduct`, bem como coerência de `variantId` / `supplierVariantId`. 🟢
2. **Herança e Agregação (`listing.service.ts`):** Quando `items.length === 1`, aplica fallback de título, SKU e imagens se omitidos; calcula `costPrice` e `extraCost` somados em todos os itens ponderados por `quantity`. 🟢
3. **Persistência e Publicação Mock:** Salva `CatalogListing` + `CatalogListingItem` com `status = "NOT_CONNECTED"`, audita em `ManagementAuditLog`; `setConnectionStatus` alterna para `CONNECTED`/`NOT_CONNECTED` e invoca `NoopListingPublicationHook.onListingReadyForIntegration`. 🟢

## Fluxos Alternativos
- **Produto de origem removido posteriormente:** Na leitura (`toPublicDto`), itens cujo `InternalProduct` recebeu `deletedAt` têm vínculo limpo/exibido sem quebrar a listagem do anúncio. 🟢

## Dependências
- `PrismaManagementRepository` — consultas e mutações transacionais de anúncios.
- `ListingPublicationHook` (`NoopListingPublicationHook` atualmente) — ponto de extensão futuro para publicação real nas APIs dos marketplaces.

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Kit inferido estruturalmente por `items.length > 1` (remoção de flag manual) | Commit `860a50c`, `src/modules/management/listing.service.ts` | 🟢 |
| Fronteira polimórfica explícita (`sourceType: OWN \| DROPSHIPPING`) em `CatalogListingItem` | `prisma/schema.prisma`, `src/modules/management/types.ts` | 🟢 |

## Estado Interno
- `CatalogListing`: `marketplaceSku`, `title`, `targetChannel`, `salePrice`, `images` (max 8), `status` (`NOT_CONNECTED` | `CONNECTED`), `deletedAt`. 🟢
- `CatalogListingItem`: `sourceType`, `productId`, `variantId`, `supplierProductId`, `supplierVariantId`, `quantity`. 🟢

## Observabilidade
- `ManagementAuditLog`: `LISTING_CREATED`, `LISTING_UPDATED`, `LISTING_STATUS_CHANGED`, `LISTING_DELETED`. 🟢

## Riscos e Lacunas
- 🔴 **Publicação real ausente:** `NoopListingPublicationHook` não envia payload às APIs de Mercado Livre, Shopee e TikTok Shop; conexão atual altera apenas estado local.
