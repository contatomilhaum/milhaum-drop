import { describe, expect, it } from "vitest";
import { AdminSupplierOrdersService } from "@/modules/admin/supplier-orders.service";
import type { AdminSupplierOrderEntity } from "@/modules/admin/supplier-orders.types";
import { InMemoryAdminSupplierOrdersRepository } from "../helpers/in-memory-admin-supplier-orders-repository";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORD_1 = "11111111-1111-4111-8111-111111111111";
const ORD_2 = "22222222-2222-4222-8222-222222222222";
const VAR_1 = "33333333-3333-4333-8333-333333333333";

function makeOrder(
  overrides: Partial<AdminSupplierOrderEntity> = {}
): AdminSupplierOrderEntity {
  const now = new Date("2026-12-22T01:30:00.000Z"); // 2026-12-21 22:30 BRT
  return {
    id: ORD_1,
    sellerId: "seller-1",
    sellerName: "João Seller",
    sellerEmail: "joao@loja.com",
    externalOrderId: "MLB-999",
    supplierProductId: "prod-1",
    supplierVariantId: VAR_1,
    supplierName: "TermoSul",
    brand: "TermoSul",
    productTitle: "Garrafa Térmica",
    variantSku: "TS-GAR-PRT",
    quantity: 2,
    unitCostSnapshot: 45,
    pixAmount: 90,
    pixKey: "financeiro@termosul.com.br",
    shippingLabelUrl: null,
    paymentReceiptUrls: ["/uploads/supplier-orders/comp.pdf"],
    sendViaWhatsapp: true,
    copyableSummary: "Pedido MLB-999",
    status: "CREATED",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("AdminSupplierOrdersService", () => {
  it("filtra por data em BRT, status, pendência documental e mascara pixKey no detalhe", async () => {
    const repo = new InMemoryAdminSupplierOrdersRepository();
    repo.orders.push(makeOrder());
    const service = new AdminSupplierOrdersService(repo);

    // 2026-12-22T01:30Z é 2026-12-21 em BRT
    const day21 = await service.listOrders({
      from: "2026-12-21",
      to: "2026-12-21",
      docFilter: "WHATSAPP",
    });
    expect(day21.total).toBe(1);
    expect(day21.counts.created).toBe(1);

    const day22 = await service.listOrders({
      from: "2026-12-22",
      to: "2026-12-22",
    });
    expect(day22.total).toBe(0);

    const detail = await service.getOrderById(ORD_1);
    expect(detail.pixKeyMasked).toBe("****m.br");
    expect(JSON.stringify(detail)).not.toContain("financeiro@termosul.com.br");
  });

  it("impõe ciclo CREATED → PAID → SENT, bloqueia transições inválidas e cancela com estorno automático", async () => {
    const repo = new InMemoryAdminSupplierOrdersRepository();
    repo.orders.push(makeOrder({ id: ORD_1, status: "CREATED" }));
    repo.orders.push(
      makeOrder({ id: ORD_2, status: "PAID", supplierVariantId: VAR_1, quantity: 2 })
    );
    repo.variantStock.set(VAR_1, {
      quantity: 0,
      trackQuantity: true,
      availabilityStatus: "OUT_OF_STOCK",
    });
    const service = new AdminSupplierOrdersService(repo);

    // Bloqueia pular PAID
    await expect(
      service.updateOrderStatus({
        actorUserId: ADMIN_ID,
        rawId: ORD_1,
        rawInput: { status: "SENT" },
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 409, code: "INVALID_STATUS_TRANSITION" });

    // Avança CREATED -> PAID -> SENT
    const paid = await service.updateOrderStatus({
      actorUserId: ADMIN_ID,
      rawId: ORD_1,
      rawInput: { status: "PAID", reason: "PIX conferido" },
      ipAnonymized: null,
    });
    expect(paid.status).toBe("PAID");

    const sent = await service.updateOrderStatus({
      actorUserId: ADMIN_ID,
      rawId: ORD_1,
      rawInput: { status: "SENT", reason: "Despachado" },
      ipAnonymized: null,
    });
    expect(sent.status).toBe("SENT");

    // Bloqueia SENT -> CANCELED
    await expect(
      service.updateOrderStatus({
        actorUserId: ADMIN_ID,
        rawId: ORD_1,
        rawInput: { status: "CANCELED" },
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 409, code: "INVALID_STATUS_TRANSITION" });

    // Cancela PAID -> CANCELED e estorna estoque automaticamente
    const canceled = await service.updateOrderStatus({
      actorUserId: ADMIN_ID,
      rawId: ORD_2,
      rawInput: { status: "CANCELED", reason: "Sem estoque no fabricante" },
      ipAnonymized: null,
    });
    expect(canceled.status).toBe("CANCELED");
    expect(canceled.stockRestored).toBe(2);
    expect(repo.variantStock.get(VAR_1)).toEqual({
      quantity: 2,
      trackQuantity: true,
      availabilityStatus: "IN_STOCK",
    });

    // Idempotência: repetir CANCELED não devolve estoque novamente
    const again = await service.updateOrderStatus({
      actorUserId: ADMIN_ID,
      rawId: ORD_2,
      rawInput: { status: "CANCELED" },
      ipAnonymized: null,
    });
    expect(again.changed).toBe(false);
    expect(again.stockRestored).toBe(0);
    expect(repo.variantStock.get(VAR_1)?.quantity).toBe(2);
  });
});
