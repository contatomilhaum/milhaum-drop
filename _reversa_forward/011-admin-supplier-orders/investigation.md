# Investigation: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`

1. **Modelo `SupplierOrder`:** Já possui `status`, `supplierName`, `brand`, `variantSku`, `quantity`, `unitCostSnapshot`, `pixKey`, `pixAmount`, `shippingLabelUrl`, `paymentReceiptUrls`, `sendViaWhatsapp`, `recipientSummary`, `copyableSummary`, e relações com `user`, `salesOrderItem` (`salesOrder.externalOrderId`), `supplierProduct` e `supplierVariant`.
2. **Impacto do novo valor `PAID`:** Apenas `prisma/schema.prisma` (`enum SupplierOrderStatus`) e `src/modules/sales/types.ts` (`export type SupplierOrderStatus`) definem o tipo. O valor é adicionado de forma aditiva via `ALTER TYPE ... ADD VALUE`.
3. **Estorno de estoque:** Reverte exatamente a lógica de reserva em `PrismaDropshippingRepository.reserveVariantStock`:
   - Se `supplierVariantId` estiver presente e a variação tiver `trackQuantity = true`: `quantity += order.quantity` e, se `availabilityStatus === "OUT_OF_STOCK"` e nova quantidade `> 0`, muda para `"IN_STOCK"`.
   - Caso contrário, se `supplierProduct` tiver `trackQuantity = true`: `stockQuantity += order.quantity`.
4. **Fuso horário:** Reaproveita conversão BRT (`America/Sao_Paulo`, UTC-3) de `src/modules/analytics/timezone.ts` para `from`/`to` (`YYYY-MM-DD`).
