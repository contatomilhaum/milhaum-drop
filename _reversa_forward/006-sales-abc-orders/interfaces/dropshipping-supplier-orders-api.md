# Contrato HTTP: Despacho de Pedido ao Fabricante de Dropshipping

## `POST /api/sales/orders/[id]/items/[itemId]/supplier-order`
- **Auth:** `requireApiSession()` (`401`).
- **Fronteiras consumidas (`src/modules/dropshipping/types.ts`):**
  - `SupplierOrderGuardRequirement`
  - `SupplierStockReservationPort`
  - `SupplierOrderDispatchHook`
- **Request Body:**
  ```json
  {
    "recipientSummary": {
      "recipientName": "Nome do Destinatário",
      "zipCode": "01001000",
      "street": "Praça da Sé",
      "number": "100",
      "complement": "Apto 12",
      "neighborhood": "Sé",
      "city": "São Paulo",
      "state": "SP"
    }
  }
  ```
- **Validações e Travas (em ordem):**
  1. Verifica existência e posse do `SalesOrder` e `SalesOrderItem`, exigindo `item.sourceType === "DROPSHIPPING"` e `item.supplierProductId != null`.
  2. Impede duplicidade se `SupplierOrder` já existir para `salesOrderItemId` (`409 SUPPLIER_ORDER_ALREADY_EXISTS`).
  3. Verifica `user.accessTier === "ACTIVE"` (senão `403 SUBSCRIPTION_REQUIRED`).
  4. Verifica `user.profileCompleted === true && Boolean(user.cpf)` (senão `403 PROFILE_INCOMPLETE_CPF`).
  5. Executa transação atômica reservando `item.quantity` via `SupplierStockReservationPort` (`409 SUPPLIER_OUT_OF_STOCK` se saldo insuficiente).
  6. Gera `copyableSummary` formatado com produto, SKU da variação, quantidade e endereço do destinatário, cria `SupplierOrder`, grava `SalesAuditLog` + `DropshippingAuditLog` e aciona `SupplierOrderDispatchHook`.
- **Response `201`:** `{ supplierOrder: PublicSupplierOrderDto }`
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 SUBSCRIPTION_REQUIRED | PROFILE_INCOMPLETE_CPF`, `404`, `409 SUPPLIER_ORDER_ALREADY_EXISTS | SUPPLIER_OUT_OF_STOCK`.