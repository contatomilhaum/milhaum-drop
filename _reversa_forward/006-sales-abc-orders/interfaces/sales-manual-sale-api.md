# Contrato HTTP: Venda Manual em Anúncios Não Conectados

## `POST /api/management/listings/[id]/manual-sale`
- **Auth:** `requireApiSession()` (`401`). Valida posse (`listing.userId === userId`).
- **Pré-condição (`RN-08`):** `listing.status === "NOT_CONNECTED"` e `listing.deletedAt === null`. Se `CONNECTED` ou `ARCHIVED`, retorna `409 LISTING_CONNECTED_MANUAL_SALE_FORBIDDEN`.
- **Request Body:**
  ```json
  { "grossSaleAmount": 100.00 }
  ```
  - Validado via Zod: número finito `>= 0` (até 2 casas decimais).
- **Comportamento Transacional:**
  1. Carrega os itens (`OWN` e/ou `DROPSHIPPING`) de `CatalogListingItem`.
  2. Resolve o custo unitário e custo extra vigentes de cada item (`ProductVariant`/`InternalProduct` ou `SupplierVariantInventory`/`SupplierProduct`).
  3. Define `grossTotal = grossSaleAmount`, `marketplaceCommission = 0.00`, `shippingFee = 0.00`, `marketplaceNetAmount = grossSaleAmount`.
  4. Aplica a alíquota padrão global de imposto do usuário (`SalesUserSettings.defaultTaxRatePct`, padrão `0.00%`) para obter `taxAmount`.
  5. Rateia `grossTotal` proporcionalmente entre os itens do anúncio (ajuste de resto de centavos no último item), mantendo `quantity = item.quantity` (1 unidade do anúncio vendido).
  6. Persiste `SalesOrder` (`originType = "MANUAL"`, `connectionId = null`, `marketplace = null`, `logisticType = "Venda Manual"`, `externalOrderId = "MANUAL-<uuid>"`) e `SalesAuditLog`.
- **Response `201`:** `{ order: PublicSalesOrderDto }`
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 LISTING_NOT_FOUND`, `409 LISTING_CONNECTED_MANUAL_SALE_FORBIDDEN`.