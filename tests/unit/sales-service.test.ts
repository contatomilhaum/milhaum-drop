import { describe, expect, it } from "vitest";
import { SalesAuditService } from "@/modules/sales/audit.service";
import { SalesService } from "@/modules/sales/sales.service";
import { InMemorySalesRepository } from "../helpers/in-memory-sales-repository";

function createTestSalesService() {
  const repo = new InMemorySalesRepository();
  const audit = new SalesAuditService(repo);
  const service = new SalesService(repo, audit);
  return { repo, audit, service };
}

describe("SalesService — Venda Manual, Pedidos, Custos Eventuais, Imposto e Sync", () => {
  it("efetua venda manual apenas para anúncio NOT_CONNECTED e bloqueia anúncio CONNECTED (RF-10, RN-08)", async () => {
    const { repo, service } = createTestSalesService();
    await repo.saveTaxSettings({
      userId: "user-1",
      defaultTaxRatePct: 10,
      connectionOverrides: [],
    });

    repo.listings.set("listing-not-conn", {
      id: "listing-not-conn",
      userId: "user-1",
      title: "Garrafa Térmica Drop",
      status: "NOT_CONNECTED",
      isKit: false,
      deletedAt: null,
      items: [
        {
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: "sup-1",
          supplierVariantId: "var-1",
          quantity: 1,
          salePrice: 100,
          title: "Garrafa Térmica 500ml",
          sku: "TSL-GAR-500-PT",
          imageUrl: "/uploads/dropshipping/samples/tsl-gar-1.png",
          unitCost: 40,
          extraCost: 5,
        },
      ],
    });

    repo.listings.set("listing-conn", {
      id: "listing-conn",
      userId: "user-1",
      title: "Anúncio Já Conectado",
      status: "CONNECTED",
      isKit: false,
      deletedAt: null,
      items: [],
    });

    const created = await service.createManualSaleFromListing(
      "user-1",
      "listing-not-conn",
      { grossSaleAmount: 100 },
      "192.168.0.10"
    );

    expect(created.originType).toBe("MANUAL");
    expect(created.originLabel).toBe("Venda Manual");
    expect(created.grossTotal).toBe(100);
    expect(created.marketplaceCommission).toBe(0);
    expect(created.shippingFee).toBe(0);
    expect(created.taxRatePct).toBe(10);
    expect(created.taxAmount).toBe(10);
    expect(created.productCostTotal).toBe(40);
    expect(created.extraCostTotal).toBe(5);
    expect(created.netProfit).toBe(45);
    expect(created.marginPct).toBe(45);
    expect(created.items[0].sourceType).toBe("DROPSHIPPING");
    expect(created.items[0].supplierProductId).toBe("sup-1");

    await expect(
      service.createManualSaleFromListing(
        "user-1",
        "listing-conn",
        { grossSaleAmount: 100 },
        null
      )
    ).rejects.toMatchObject({
      status: 409,
      code: "LISTING_CONNECTED_MANUAL_SALE_FORBIDDEN",
    });
  });

  it("seleciona apenas variação(ões) e quantidade vendida em anúncio multivariação sem somar custo de todas", async () => {
    const { repo, service } = createTestSalesService();
    await repo.saveTaxSettings({
      userId: "user-1",
      defaultTaxRatePct: 10,
      connectionOverrides: [],
    });

    repo.listings.set("listing-multi-var", {
      id: "listing-multi-var",
      userId: "user-1",
      title: "Garrafa Térmica 3 Cores",
      status: "NOT_CONNECTED",
      isKit: false,
      deletedAt: null,
      items: [
        {
          id: "li-1",
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: "sup-1",
          supplierVariantId: "var-preto",
          quantity: 1,
          salePrice: 90,
          title: "Garrafa Térmica (Preto)",
          sku: "TSL-GAR-PRT",
          imageUrl: null,
          unitCost: 30,
          extraCost: 0,
        },
        {
          id: "li-2",
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: "sup-1",
          supplierVariantId: "var-branco",
          quantity: 1,
          salePrice: 90,
          title: "Garrafa Térmica (Branco)",
          sku: "TSL-GAR-BRC",
          imageUrl: null,
          unitCost: 30,
          extraCost: 0,
        },
        {
          id: "li-3",
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: "sup-1",
          supplierVariantId: "var-azul",
          quantity: 1,
          salePrice: 95,
          title: "Garrafa Térmica (Azul)",
          sku: "TSL-GAR-AZL",
          imageUrl: null,
          unitCost: 35,
          extraCost: 0,
        },
      ],
    });

    await expect(
      service.createManualSaleFromListing(
        "user-1",
        "listing-multi-var",
        { grossSaleAmount: 200 },
        null
      )
    ).rejects.toMatchObject({
      status: 400,
      code: "VARIATION_SELECTION_REQUIRED",
    });

    const created = await service.createManualSaleFromListing(
      "user-1",
      "listing-multi-var",
      {
        grossSaleAmount: 200,
        selectedItems: [{ listingItemId: "li-1", quantity: 2 }],
      },
      null
    );

    expect(created.items).toHaveLength(1);
    expect(created.items[0].externalSku).toBe("TSL-GAR-PRT");
    expect(created.items[0].quantity).toBe(2);
    expect(created.productCostTotal).toBe(60); // 2 * 30, não soma 30+30+35
    expect(created.taxAmount).toBe(20);
    expect(created.netProfit).toBe(120);
  });

  it("adiciona e remove custo eventual recalculando lucro e margem no ato (RF-05)", async () => {
    const { repo, service } = createTestSalesService();
    const order = await repo.createOrder({
      userId: "user-1",
      originType: "MARKETPLACE",
      connectionId: null,
      marketplace: "SHOPEE",
      catalogListingId: null,
      externalOrderId: "SHP-100",
      externalListingId: "SHP-ITEM-1",
      status: "PAID",
      logisticType: "Shopee Xpress",
      orderCreatedAt: new Date(),
      orderApprovedAt: new Date(),
      grossTotal: 60,
      marketplaceCommission: 12,
      shippingFee: 11.05,
      marketplaceNetAmount: 36.95,
      taxRatePct: 10,
      taxAmount: 6,
      productCostTotal: 20,
      extraCostTotal: 0,
      eventualCostTotal: 0,
      netProfit: 10.95,
      marginPct: 18.25,
      isEstimated: false,
      items: [
        {
          sourceType: "OWN",
          internalProductId: "own-1",
          productVariantId: null,
          supplierProductId: null,
          supplierVariantId: null,
          externalListingId: "SHP-ITEM-1",
          externalSku: "SKU-1",
          title: "Camiseta Básica",
          imageUrl: null,
          quantity: 1,
          unitPrice: 60,
          totalPrice: 60,
          unitCostSnapshot: 20,
          extraCostSnapshot: 0,
          costLinked: true,
          itemNetAmount: 36.95,
          itemTaxAmount: 6,
          itemProfit: 10.95,
          itemMarginPct: 18.25,
        },
      ],
    });

    const updated = await service.addEventualCost(
      "user-1",
      order.id,
      { amount: 2.95, description: "Embalagem reforçada" },
      null
    );

    expect(updated.netProfit).toBe(8);
    expect(updated.eventualCostTotal).toBe(2.95);
    expect(updated.eventualCosts).toHaveLength(1);

    const afterDelete = await service.removeEventualCost(
      "user-1",
      order.id,
      updated.eventualCosts[0].id,
      null
    );
    expect(afterDelete.netProfit).toBe(10.95);
    expect(afterDelete.eventualCosts).toHaveLength(0);
  });

  it("aplica alíquota por conta conectada com fallback global e sincroniza idempotente (RF-01, RF-06)", async () => {
    const { repo, service } = createTestSalesService();
    const connA = "11111111-1111-4111-8111-111111111111";
    const connB = "22222222-2222-4222-8222-222222222222";
    repo.connections.set(connA, {
      id: connA,
      userId: "user-1",
      marketplace: "MERCADO_LIVRE",
      label: "Loja A",
    });
    repo.connections.set(connB, {
      id: connB,
      userId: "user-1",
      marketplace: "SHOPEE",
      label: "Loja B",
    });

    await service.updateTaxSettings(
      "user-1",
      {
        defaultTaxRatePct: 8,
        connectionOverrides: [{ connectionId: connA, taxRatePct: 12 }],
      },
      null
    );

    const payload = [
      {
        connectionId: connA,
        marketplace: "MERCADO_LIVRE" as const,
        externalOrderId: "ML-9001",
        status: "PAID" as const,
        orderCreatedAt: new Date(),
        grossTotal: 100,
        marketplaceCommission: 10,
        shippingFee: 10,
        marketplaceNetAmount: 80,
        isEstimated: false,
        items: [
          {
            externalSku: "SKU-X",
            title: "Item ML",
            quantity: 1,
            unitPrice: 100,
            totalPrice: 100,
          },
        ],
      },
      {
        connectionId: connB,
        marketplace: "SHOPEE" as const,
        externalOrderId: "SHP-9002",
        status: "PAID" as const,
        orderCreatedAt: new Date(),
        grossTotal: 100,
        marketplaceCommission: 10,
        shippingFee: 10,
        marketplaceNetAmount: 80,
        isEstimated: false,
        items: [
          {
            externalSku: "SKU-Y",
            title: "Item Shopee",
            quantity: 1,
            unitPrice: 100,
            totalPrice: 100,
          },
        ],
      },
    ];

    const first = await service.syncOrders("user-1", { orders: payload }, null);
    expect(first.syncedCount).toBe(2);
    expect(first.skippedDuplicates).toBe(0);

    const second = await service.syncOrders("user-1", { orders: payload }, null);
    expect(second.syncedCount).toBe(0);
    expect(second.skippedDuplicates).toBe(2);

    const list = await service.listOrders("user-1", { period: "30d" });
    const orderA = list.items.find((o) => o.externalOrderId === "ML-9001");
    const orderB = list.items.find((o) => o.externalOrderId === "SHP-9002");
    expect(orderA?.taxAmount).toBe(12);
    expect(orderB?.taxAmount).toBe(8);
  });

  it("associa item sem custo a um InternalProduct e recalcula lucro (Fluxo Alternativo A)", async () => {
    const { repo, service } = createTestSalesService();
    const productId = "33333333-3333-4333-8333-333333333333";
    repo.linkableProducts.set(`OWN:${productId}:root`, {
      sourceType: "OWN",
      internalProductId: productId,
      productVariantId: null,
      supplierProductId: null,
      supplierVariantId: null,
      sku: "OWN-SKU-1",
      title: "Produto Próprio",
      imageUrl: null,
      unitCost: 30,
      extraCost: 5,
    });

    const order = await repo.createOrder({
      userId: "user-1",
      originType: "MARKETPLACE",
      connectionId: null,
      marketplace: "TIKTOK_SHOP",
      catalogListingId: null,
      externalOrderId: "TTK-1",
      externalListingId: null,
      status: "PAID",
      logisticType: null,
      orderCreatedAt: new Date(),
      orderApprovedAt: null,
      grossTotal: 100,
      marketplaceCommission: 10,
      shippingFee: 0,
      marketplaceNetAmount: 90,
      taxRatePct: 0,
      taxAmount: 0,
      productCostTotal: 0,
      extraCostTotal: 0,
      eventualCostTotal: 0,
      netProfit: 90,
      marginPct: 90,
      isEstimated: false,
      items: [
        {
          sourceType: null,
          internalProductId: null,
          productVariantId: null,
          supplierProductId: null,
          supplierVariantId: null,
          externalListingId: null,
          externalSku: null,
          title: "Item Sem Custo",
          imageUrl: null,
          quantity: 2,
          unitPrice: 50,
          totalPrice: 100,
          unitCostSnapshot: 0,
          extraCostSnapshot: 0,
          costLinked: false,
          itemNetAmount: 90,
          itemTaxAmount: 0,
          itemProfit: 90,
          itemMarginPct: 90,
        },
      ],
    });

    const updated = await service.linkOrderItemToProduct(
      "user-1",
      order.id,
      order.items[0].id,
      { sourceType: "OWN", productId },
      null
    );

    expect(updated.productCostTotal).toBe(60);
    expect(updated.extraCostTotal).toBe(10);
    expect(updated.netProfit).toBe(20);
    expect(updated.items[0].costLinked).toBe(true);
  });
});
