# Contrato HTTP: Pedidos de Vendas, Custos Eventuais, Vínculo e Sincronização

## 1. `GET /api/sales/orders`
- **Auth:** `requireApiSession()` (`401` se não autenticado). Escopo restrito a `userId`.
- **Query Params:**
  - `period`: `7d | 15d | 30d | this_month | custom` (padrão `30d`)
  - `from`, `to`: datas ISO opcionais (obrigatórias quando `period=custom`)
  - `origin`: `ALL | MERCADO_LIVRE | SHOPEE | TIKTOK_SHOP | MANUAL` (padrão `ALL`)
  - `connectionId`: UUID opcional
  - `q`: string opcional (busca por `id`, `externalOrderId`, `externalSku`, `title`)
  - `status`: `ALL | PENDING | PAID | CANCELED | REFUNDED` (padrão `ALL`)
  - `logisticType`: string opcional
  - `marginFilter`: `ALL | POSITIVE | NEGATIVE` (padrão `ALL`)
  - `page`: inteiro `>= 1` (padrão `1`), `pageSize`: `20`
- **Response `200`:** `{ items: PublicSalesOrderDto[], total, page, pageSize, totalPages, lastSyncWarning?: string | null }`
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

## 2. `POST /api/sales/orders/[id]/eventual-costs`
- **Request:** `{ amount: number (>= 0), description?: string | null (max 120) }`
- **Comportamento:** Cria `OrderEventualCost`, recalcula `eventualCostTotal`, `extraCostTotal`, `netProfit` e `marginPct` transacionalmente e grava `SalesAuditLog`.
- **Response `201`:** `{ order: PublicSalesOrderDto }`
- **Erros:** `400 VALIDATION_ERROR`, `401`, `404 ORDER_NOT_FOUND`.

## 3. `DELETE /api/sales/orders/[id]/eventual-costs/[costId]`
- **Comportamento:** Remove custo eventual do pedido do usuário, recalcula totais e grava `SalesAuditLog`.
- **Response `200`:** `{ order: PublicSalesOrderDto }`
- **Erros:** `401`, `404`.

## 4. `PATCH /api/sales/orders/[id]/items/[itemId]/link`
- **Request:** `{ sourceType: "OWN" | "DROPSHIPPING", productId: uuid, variantId?: uuid | null, applyRetroactiveCost?: boolean }`
- **Comportamento:** Associa item sem custo vinculado a um `InternalProduct` ou `SupplierProduct`, atualizando custo *snapshot* e recalculando o pedido.
- **Response `200`:** `{ order: PublicSalesOrderDto }`

## 5. `POST /api/sales/sync`
- **Comportamento:** Ponto de entrada da porta extensível `MarketplaceOrderSyncPort` e ingestão idempotente de pedidos de lojas conectadas por `(userId, connectionId, externalOrderId)`. Em timeout (`10s–15s`) ou indisponibilidade externa, preserva pedidos locais sem erro fatal.
- **Response `200`:** `{ syncedCount: number, skippedDuplicates: number, warnings: string[] }`