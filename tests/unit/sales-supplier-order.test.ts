import { describe, expect, it, vi } from "vitest";
import type { SupplierStockReservationPort } from "@/modules/dropshipping/types";
import { SalesAuditService } from "@/modules/sales/audit.service";
import { SupplierOrderService } from "@/modules/sales/supplier-order.service";
import { InMemorySalesRepository } from "../helpers/in-memory-sales-repository";

function createOrderWithDropItem(repo: InMemorySalesRepository, userId: string) {
  return repo.createOrder({
    userId,
    originType: "MANUAL",
    connectionId: null,
    marketplace: null,
    catalogListingId: "listing-1",
    externalOrderId: "MANUAL-001",
    externalListingId: null,
    status: "PAID",
    logisticType: "Venda Manual",
    orderCreatedAt: new Date(),
    orderApprovedAt: new Date(),
    grossTotal: 120,
    marketplaceCommission: 0,
    shippingFee: 0,
    marketplaceNetAmount: 120,
    taxRatePct: 10,
    taxAmount: 12,
    productCostTotal: 45,
    extraCostTotal: 0,
    eventualCostTotal: 0,
    netProfit: 63,
    marginPct: 52.5,
    isEstimated: false,
    items: [
      {
        sourceType: "DROPSHIPPING",
        internalProductId: null,
        productVariantId: null,
        supplierProductId: "sup-prod-1",
        supplierVariantId: "sup-var-1",
        externalListingId: null,
        externalSku: "TSL-GAR-500-PT",
        title: "Garrafa Térmica 500ml",
        imageUrl: null,
        quantity: 2,
        unitPrice: 60,
        totalPrice: 120,
        unitCostSnapshot: 22.5,
        extraCostSnapshot: 0,
        costLinked: true,
        itemNetAmount: 120,
        itemTaxAmount: 12,
        itemProfit: 63,
        itemMarginPct: 52.5,
      },
    ],
  });
}

const VALID_RECIPIENT = {
  recipientName: "Arthur Silva",
  zipCode: "01001-000",
  street: "Praça da Sé",
  number: "100",
  complement: "Sala 2",
  neighborhood: "Sé",
  city: "São Paulo",
  state: "SP",
};

describe("SupplierOrderService — Despacho de Dropshipping (RF-09, RN-04)", () => {
  it("bloqueia usuário em tier DEMO (403 SUBSCRIPTION_REQUIRED)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-demo", {
      id: "user-demo",
      accessTier: "DEMO",
      profileCompleted: true,
      cpf: "12345678909",
    });
    const order = await createOrderWithDropItem(repo, "user-demo");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi.fn(),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-demo",
        order.id,
        order.items[0].id,
        { recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 403, code: "SUBSCRIPTION_REQUIRED" });
    expect(stockPort.reserveVariantStock).not.toHaveBeenCalled();
  });

  it("bloqueia usuário ACTIVE sem CPF/perfil completo (403 PROFILE_INCOMPLETE_CPF)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: false,
      cpf: null,
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi.fn(),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-active",
        order.id,
        order.items[0].id,
        { recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 403, code: "PROFILE_INCOMPLETE_CPF" });
  });

  it("bloqueia quando estoque atômico está esgotado (409 SUPPLIER_OUT_OF_STOCK)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi
        .fn()
        .mockResolvedValue({ reserved: false, remainingQuantity: 0 }),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-active",
        order.id,
        order.items[0].id,
        { recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 409, code: "SUPPLIER_OUT_OF_STOCK" });
  });

  it("reserva estoque atomicamente, cria pedido ao fabricante e gera resumo copiável", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });
    repo.linkableProducts.set("DROPSHIPPING:sup-prod-1:sup-var-1", {
      sourceType: "DROPSHIPPING",
      internalProductId: null,
      productVariantId: null,
      supplierProductId: "sup-prod-1",
      supplierVariantId: "sup-var-1",
      sku: "TSL-GAR-500-PT",
      title: "Garrafa Térmica 500ml",
      imageUrl: null,
      unitCost: 22.5,
      extraCost: 0,
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi
        .fn()
        .mockResolvedValue({ reserved: true, remainingQuantity: 8 }),
    };
    const hook = { onSupplierOrderCreated: vi.fn().mockResolvedValue(undefined) };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort,
      hook
    );

    const created = await service.createSupplierOrder(
      "user-active",
      order.id,
      order.items[0].id,
      { recipientSummary: VALID_RECIPIENT },
      "192.168.0.1"
    );

    expect(created.variantSku).toBe("TSL-GAR-500-PT");
    expect(created.quantity).toBe(2);
    expect(created.copyableSummary).toContain("Arthur Silva");
    expect(created.copyableSummary).toContain("CEP: 01001000");
    expect(created.copyableSummary).toContain("TSL-GAR-500-PT");
    expect(stockPort.reserveVariantStock).toHaveBeenCalledWith({
      supplierProductId: "sup-prod-1",
      supplierVariantId: "sup-var-1",
      quantity: 2,
    });
    expect(hook.onSupplierOrderCreated).toHaveBeenCalledTimes(1);
  });
});
