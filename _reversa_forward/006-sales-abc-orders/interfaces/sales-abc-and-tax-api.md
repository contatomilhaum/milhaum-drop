# Contrato HTTP: Curva ABC e Alíquotas de Imposto

## 1. `GET /api/sales/abc`
- **Auth:** `requireApiSession()` (`401`).
- **Query Params:** `period` (`7d | 15d | 30d | this_month | custom`), `from`, `to`, `origin` (`ALL | MERCADO_LIVRE | SHOPEE | TIKTOK_SHOP | MANUAL`), `connectionId`, `sortBy` (`revenue | profit | marginPct | unitsSold | title`), `sortDir` (`asc | desc`).
- **Regras:**
  - Exclui pedidos com `status` `CANCELED` ou `REFUNDED` (`RN-05`).
  - Soma faturamento bruto e lucro bruto por produto/SKU.
  - Ordena itens vendidos por faturamento bruto decrescente e classifica pelo percentual acumulado (`A <= 80%`, `B <= 95%`, `C <= 100%`).
  - Produtos ativos do catálogo do usuário com `0` vendas no recorte entram na `Curva Z`.
- **Response `200`:** `{ cards: AbcCurveCardDto[], rows: AbcCurveRowDto[], totalRevenue: number, totalGrossProfit: number }`

## 2. `GET /api/sales/tax-settings`
- **Auth:** `requireApiSession()`.
- **Response `200`:** `{ defaultTaxRatePct: number, connectionOverrides: Array<{ connectionId: string, label: string, marketplace: string, taxRatePct: number | null }> }`

## 3. `PUT /api/sales/tax-settings`
- **Request:** `{ defaultTaxRatePct: number (0..100), connectionOverrides?: Array<{ connectionId: string, taxRatePct: number | null (0..100) }> }`
- **Comportamento:** Valida faixa `0.00`–`100.00` (2 casas decimais), persiste configurações em `SalesUserSettings` e `SalesConnectionTaxOverride` e registra `SalesAuditLog`.
- **Response `200`:** mesmo payload do `GET`.
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 CONNECTION_NOT_FOUND`.