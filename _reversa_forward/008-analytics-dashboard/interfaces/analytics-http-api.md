# Contrato HTTP: API do Módulo Analítico (`/api/analytics/**`)

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`
> Autenticação: obrigatória em todos os endpoints via `requireApiSession()` (cookie `milhaum_session`). Ausência de sessão retorna HTTP `401`.
> Isolamento: toda consulta aplica `userId = session.user.id` no servidor.

## 1. Parâmetros comuns de filtro (Query String)

| Parâmetro | Valores aceitos | Padrão | Observação |
|-----------|-----------------|--------|------------|
| `period` | `7d` \| `15d` \| `30d` \| `90d` \| `this_month` \| `custom` | `7d` (Visão Geral) / `30d` (Produtos) | Calculado em `America/Sao_Paulo` (BRT) |
| `from` / `to` | `YYYY-MM-DD` | — | Obrigatório/usado quando `period=custom` |
| `channel` | `ALL` \| `MERCADO_LIVRE` \| `SHOPEE` \| `TIKTOK_SHOP` \| `MANUAL` | `ALL` | `MANUAL` filtra `originType = MANUAL` |
| `connectionId` | UUID | — | Ignorado/rejeitado se não pertencer ao `userId` |
| `origin` | `ALL` \| `OWN` \| `DROPSHIPPING` | `ALL` | Usado em `Desempenho por Produto` e exportação |

Erros padronizados via `toErrorResponse`:
- `400 VALIDATION_ERROR`: query params inválidos (Zod).
- `401 UNAUTHENTICATED`: sessão ausente/expirada.
- `422 EXPORT_LIMIT_EXCEEDED`: exportação acima de `5.000` linhas.
- `504 EXPORT_TIMEOUT`: exportação excedeu `15` segundos.

---

## 2. `GET /api/analytics/overview`

Retorna os 4 KPIs e a série diária do gráfico `"Resumo de Receitas"` para **Visão Geral** (`RF-02`, `RF-03`).

**Response `200 OK`:**
```json
{
  "period": { "key": "7d", "from": "2026-12-16", "to": "2026-12-22", "timezone": "America/Sao_Paulo" },
  "kpis": {
    "grossRevenue": 1250.5,
    "marketplaceNet": 980.4,
    "grossProfit": 310.2,
    "marginPct": 24.81,
    "marginBadge": "GREEN",
    "ordersCount": 8,
    "unitsSold": 11,
    "averageTicket": 156.31
  },
  "series": [
    {
      "date": "2026-12-16",
      "label": "16/12",
      "grossRevenue": 200.0,
      "marketplaceNet": 160.0,
      "grossProfit": 55.0,
      "averageTicket": 200.0,
      "ordersCount": 1,
      "unitsSold": 2
    }
  ],
  "hasAnyOrders": true
}
```

---

## 3. `GET /api/analytics/financial-summary`

Retorna a matriz comparativa dos últimos 6 meses (fechamento em BRT) por canal: `MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP` e `MANUAL` (`RF-08`). Aceita `months` (`6` padrão, min `1`, max `12`).

**Response `200 OK`:**
```json
{
  "timezone": "America/Sao_Paulo",
  "months": ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
  "channels": [
    {
      "channel": "MERCADO_LIVRE",
      "label": "Mercado Livre",
      "totals": { "grossRevenue": 0, "marketplaceNet": 0, "grossProfit": 0, "marginPct": 0, "marginBadge": "RED", "ordersCount": 0 },
      "byMonth": [
        { "month": "2026-07", "label": "Jul/26", "grossRevenue": 0, "marketplaceNet": 0, "grossProfit": 0, "marginPct": 0, "marginBadge": "RED", "ordersCount": 0 }
      ]
    }
  ]
}
```

---

## 4. `GET /api/analytics/listing-performance`

Retorna desempenho paginado e ordenável por anúncio nas janelas de `30`, `60`, `90` e `120` dias (`RF-05`).

**Query params extras:** `q`, `page` (default `1`), `pageSize` (default `10`, opções `10|20|50`), `sortBy` (`title|sku|units30d|units60d|units90d|units120d`), `sortDir` (`asc|desc`).

**Response `200 OK`:**
```json
{
  "page": 1,
  "pageSize": 10,
  "total": 4,
  "rows": [
    {
      "listingKey": "uuid-ou-ext",
      "sku": "SKU-001",
      "imageUrl": "/uploads/...",
      "title": "Fone Bluetooth",
      "channel": "MANUAL",
      "accountLabel": "Venda Manual",
      "units30d": 12,
      "units60d": 20,
      "units90d": 25,
      "units120d": 25
    }
  ]
}
```

---

## 5. `GET /api/analytics/product-performance`

Retorna rentabilidade consolidada por produto (`OWN` e `DROPSHIPPING`) com `Represent. (%)` fechando em `100,00%` (`RF-06`).

**Query params extras:** `q`, `origin` (`ALL|OWN|DROPSHIPPING`), `sortBy` (`title|unitsSold|totalRevenue|revenueSharePct|grossProfit|marginPct`), `sortDir` (`asc|desc`).

**Response `200 OK`:**
```json
{
  "period": { "key": "30d", "from": "2026-11-23", "to": "2026-12-22", "timezone": "America/Sao_Paulo" },
  "totals": {
    "unitsSold": 15,
    "totalRevenue": 1500.0,
    "grossProfit": 420.0,
    "marginPct": 28.0
  },
  "rows": [
    {
      "productKey": "OWN:uuid",
      "sourceType": "OWN",
      "productId": "uuid",
      "sku": "INT-001",
      "title": "Camiseta Básica",
      "imageUrl": null,
      "avgUnitCost": 25.0,
      "avgUnitPrice": 100.0,
      "unitsSold": 15,
      "totalRevenue": 1500.0,
      "revenueSharePct": 100.0,
      "grossProfit": 420.0,
      "marginPct": 28.0,
      "marginBadge": "GREEN"
    }
  ]
}
```

---

## 6. `GET /api/analytics/product-performance/[productKey]/series`

Retorna a série diária em BRT de um produto selecionado em **Desempenho por Produto** para exibição no modal de gráfico (`RF-06`). Mesmos query params de período/canal/conta.

**Response `200 OK`:**
```json
{
  "productKey": "OWN:uuid",
  "title": "Camiseta Básica",
  "series": [
    { "date": "2026-12-20", "label": "20/12", "unitsSold": 3, "totalRevenue": 300.0, "grossProfit": 84.0 }
  ]
}
```

---

## 7. `GET /api/analytics/product-performance/export`

Exporta os registros filtrados de **Desempenho por Produto** em `.xlsx` ou `.csv` (`RF-07`), gravando registro em `analytics_audit_logs`.

- **Query param obrigatório:** `format=xlsx` ou `format=csv` (+ mesmos filtros de `product-performance`).
- **Response `200 OK`:**
  - `xlsx`: `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="desempenho-produtos-YYYY-MM-DD.xlsx"`.
  - `csv`: `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="desempenho-produtos-YYYY-MM-DD.csv"`, separador `;`, células de texto protegidas contra Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Cache-Control:** `no-store`
- **Limites:** máximo `5.000` linhas (`422 EXPORT_LIMIT_EXCEEDED`), timeout `15 s` (`504 EXPORT_TIMEOUT`).
- **Privacidade:** nenhuma coluna contendo nome, CPF, telefone ou endereço de comprador.
- **Idempotência:** operação de leitura; cada download gera seu próprio evento de auditoria (`PRODUCT_PERFORMANCE_EXPORTED`).