# Delta de Contratos: Anúncios (`/api/management/listings*`), Storage (`dropshipping/`) e Fronteira `Vendas > Meus Pedidos`

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`

## 1. Extensão de `POST /api/management/listings` e `PATCH /api/management/listings/[id]`

Estende o contrato documentado em `_reversa_forward/003-product-listing-management/interfaces/management-http-api.md` para aceitar itens de Dropshipping além dos Produtos Próprios:

- **Novos campos aceitos no payload:**
  - `ownProducts`: passa a aceitar array vazio `[]` quando houver itens em `dropshippingProducts`.
  - `dropshippingProducts`: array opcional (default `[]`) de objetos:
    ```json
    {
      "productId": "uuid-do-supplier-product",
      "supplierVariantId": "uuid-opcional-da-variante",
      "quantity": 1,
      "salePrice": 89.9,
      "stockQuantity": 15
    }
    ```
  - **Regra de validação:** `(ownProducts.length + dropshippingProducts.length) >= 1`.
- **Comportamento de retorno (`PublicCatalogListingDto`):**
  - `dropshippingProductIds`: preenchido com os UUIDs distintos de `SupplierProduct` vinculados.
  - `linkedProducts`: inclui tanto itens `sourceType: "OWN"` quanto itens `sourceType: "DROPSHIPPING"` (trazendo `supplierVariantId`, `variantSku`, `variantLabel`, `costPrice`, `brand`, `ncm`, `weightKg`, dimensões e `description` do fabricante).
  - `isSingleProduct`: `true` quando `!isKit` e exatamente `1` único produto distinto (`OWN` **ou** `DROPSHIPPING`) com `quantity === 1` por linha.
  - `totalProductCost`: soma os custos efetivos de itens próprios e itens de dropshipping (`costPrice` da variante do fabricante ou `baseCostPrice` do `SupplierProduct`, vezes `quantity`).

## 2. Extensão de `ObjectStorageProvider` (`src/lib/storage/object-storage.ts`)

- `UploadImageInput` recebe `folder?: "products" | "dropshipping"` (default `"products"`).
- `buildSafeObjectKey` gera:
  - `products/<safeUserId>/<uuid>.<ext>` para produtos/anúncios internos (`003`)
  - `dropshipping/<safeUserOrCatalogScope>/<uuid>.<ext>` para mídias do Catálogo de Fabricantes (`004`)
- `POST /api/management/uploads/image` mantém default `"products"` (aceitando opcionalmente `folder=dropshipping` no form-data quando autorizado).
- Interface `ObjectStorageProvider` preservada sem acoplamento de SDK, permitindo adicionar `CloudflareR2StorageProvider` futuramente sem alterar serviços de domínio.

## 3. Contrato de Fronteira para `Vendas > Meus Pedidos` (`005-sales-abc-orders`)

Conforme decisão `4e` e `5a` de `requirements.md#9`:
- **Nenhuma UI ou endpoint de criação de pedido** é exposto em `/dropshipping` ou `/api/dropshipping/*`.
- Ficam definidos em `src/modules/dropshipping/types.ts` os contratos tipados a serem implementados pelo módulo **Vendas (`Vendas > Meus Pedidos`)**:
  - `SupplierOrderDraftInput`: `{ userId, supplierProductId, supplierVariantId, marketplaceOrderRef?, quantity, recipientSummary }`
  - `SupplierOrderGuardRequirement`: exige `accessTier === "ACTIVE"` (`5a`) + `isProfileComplete === true` (`CompletarPerfil` — CPF, telefone, nascimento, endereço completo) + reserva atômica de estoque (`HTTP 409` se esgotado).
  - `SupplierOrderDispatchHook`: interface de extensão para geração de resumo formatado copiável / `wa.me` e futuros envios automatizados ao fabricante.
