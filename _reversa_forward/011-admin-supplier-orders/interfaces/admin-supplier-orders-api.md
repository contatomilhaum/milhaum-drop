# Contrato HTTP: API Administrativa de Pedidos para Fabricantes (`/api/admin/supplier-orders/**`)

> Identificador: `011-admin-supplier-orders`
> Autenticação: `requireAdminApiSession()` em todos os endpoints (`401` sem sessão, `403` + auditoria para `USER`).

## 1. `GET /api/admin/supplier-orders`
- Query params: `q` (`<= 120`), `status` (`ALL|CREATED|PAID|SENT|CANCELED`), `docFilter` (`ALL|WITH_RECEIPT|WHATSAPP|MISSING_LABEL`), `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`), `page` (`>= 1`), `pageSize` (`10|20|50`).
- Response `200 OK`: `{ items, total, page, pageSize, totalPages, counts: { total, created, paid, sent, canceled } }`.

## 2. `GET /api/admin/supplier-orders/[id]`
- Path param: `id` (UUID).
- Response `200 OK`: detalhe do pedido com vendedor (`name`, `email`), `externalOrderId`, `supplierName`, `brand`, `variantSku`, `quantity`, `unitCostSnapshot`, `pixAmount`, `pixKeyMasked`, `shippingLabelUrl`, `paymentReceiptUrls`, `sendViaWhatsapp`, `copyableSummary`, `status`, `createdAt`, `updatedAt`.

## 3. `PATCH /api/admin/supplier-orders/[id]/status`
- Body: `{ status: "PAID" | "SENT" | "CANCELED", reason?: string | null (<= 300) }`.
- Regras:
  - Mesmo status atual → `200 OK` `{ changed: false, stockRestored: 0 }` (idempotente).
  - Transições válidas: `CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT`, `PAID → CANCELED`.
  - Transição inválida → `409 INVALID_STATUS_TRANSITION`.
  - Ao cancelar (`→ CANCELED`), devolve `quantity` ao estoque na mesma transação quando `trackQuantity = true` (`OUT_OF_STOCK → IN_STOCK` se `> 0`) e grava `ADMIN_SUPPLIER_ORDER_STATUS_CHANGED` em `admin_audit_logs`.
- Response `200 OK`: `{ id, previousStatus, status, changed, stockRestored, updatedAt }`.
