import { describe, expect, it } from "vitest";
import {
  allocateCentsProportionally,
  classifyMarginBadge,
  computeAbcCurve,
  computeOrderFinancials,
} from "@/modules/sales/calculations";
import type { SalesOrderRecord } from "@/modules/sales/types";

function makeOrder(
  overrides: Partial<SalesOrderRecord> & {
    items: SalesOrderRecord["items"];
  }
): SalesOrderRecord {
  const now = new Date();
  return {
    id: "ord-1",
    userId: "user-1",
    originType: "MARKETPLACE",
    connectionId: "conn-1",
    marketplace: "SHOPEE",
    connectionLabel: "Loja Principal",
    catalogListingId: null,
    externalOrderId: "EXT-1",
    externalListingId: "MLB-1",
    status: "PAID",
    logisticType: "Envio Próprio",
    orderCreatedAt: now,
    orderApprovedAt: now,
    grossTotal: 100,
    marketplaceCommission: 0,
    shippingFee: 0,
    marketplaceNetAmount: 100,
    taxRatePct: 0,
    taxAmount: 0,
    productCostTotal: 0,
    extraCostTotal: 0,
    eventualCostTotal: 0,
    netProfit: 100,
    marginPct: 100,
    isEstimated: false,
    syncedAt: now,
    createdAt: now,
    updatedAt: now,
    eventualCosts: [],
    ...overrides,
  };
}

describe("Cálculos Financeiros e Curva ABC (sales/calculations)", () => {
  it("calcula lucro, margem e selos coloridos com precisão decimal sem IEEE 754 drift", () => {
    const res = computeOrderFinancials({
      grossTotal: 60,
      marketplaceNetAmount: 36.95,
      taxRatePct: 10,
      eventualCostTotal: 0,
      items: [
        {
          totalPrice: 60,
          quantity: 1,
          unitCostSnapshot: 20,
          extraCostSnapshot: 0,
        },
      ],
    });

    expect(res.taxAmount).toBe(6);
    expect(res.productCostTotal).toBe(20);
    expect(res.netProfit).toBe(10.95);
    expect(res.marginPct).toBe(18.25);
    expect(classifyMarginBadge(res.marginPct)).toBe("YELLOW");
    expect(classifyMarginBadge(20)).toBe("GREEN");
    expect(classifyMarginBadge(0)).toBe("RED");
    expect(classifyMarginBadge(-4.5)).toBe("RED");
  });

  it("evita divisão por zero quando total bruto for 0,00 (EC-05)", () => {
    const res = computeOrderFinancials({
      grossTotal: 0,
      marketplaceNetAmount: 0,
      taxRatePct: 10,
      eventualCostTotal: 5,
      items: [
        {
          totalPrice: 0,
          quantity: 1,
          unitCostSnapshot: 0,
          extraCostSnapshot: 0,
        },
      ],
    });

    expect(res.netProfit).toBe(-5);
    expect(res.marginPct).toBe(0);
    expect(res.items[0].itemMarginPct).toBe(0);
  });

  it("rateia centavos proporcionalmente em kits preservando soma exata", () => {
    const allocated = allocateCentsProportionally(10000, [100, 100, 100]);
    expect(allocated).toEqual([3333, 3333, 3334]);
    expect(allocated.reduce((a, b) => a + b, 0)).toBe(10000);
  });

  it("classifica Curva ABC por faturamento bruto acumulado, exclui cancelados e envia sem venda para Z", () => {
    const now = new Date();
    const baseItem = {
      salesOrderId: "o",
      sourceType: "OWN" as const,
      internalProductId: null,
      productVariantId: null,
      supplierProductId: null,
      supplierVariantId: null,
      externalListingId: null,
      imageUrl: null,
      quantity: 1,
      unitCostSnapshot: 10,
      extraCostSnapshot: 0,
      costLinked: true,
      itemTaxAmount: 0,
      createdAt: now,
      supplierOrder: null,
    };

    const orders: SalesOrderRecord[] = [
      makeOrder({
        id: "o1",
        grossTotal: 750,
        items: [
          {
            ...baseItem,
            id: "i1",
            internalProductId: "p-a",
            externalSku: "SKU-A",
            title: "Produto A",
            unitPrice: 750,
            totalPrice: 750,
            itemNetAmount: 750,
            itemProfit: 300,
            itemMarginPct: 40,
          },
        ],
      }),
      makeOrder({
        id: "o2",
        grossTotal: 150,
        items: [
          {
            ...baseItem,
            id: "i2",
            internalProductId: "p-b",
            externalSku: "SKU-B",
            title: "Produto B",
            unitPrice: 150,
            totalPrice: 150,
            itemNetAmount: 150,
            itemProfit: 45,
            itemMarginPct: 30,
          },
        ],
      }),
      makeOrder({
        id: "o3",
        grossTotal: 100,
        items: [
          {
            ...baseItem,
            id: "i3",
            internalProductId: "p-c",
            externalSku: "SKU-C",
            title: "Produto C",
            unitPrice: 100,
            totalPrice: 100,
            itemNetAmount: 100,
            itemProfit: -10,
            itemMarginPct: -10,
          },
        ],
      }),
      makeOrder({
        id: "o4",
        status: "CANCELED",
        grossTotal: 5000,
        items: [
          {
            ...baseItem,
            id: "i4",
            internalProductId: "p-z",
            externalSku: "SKU-Z",
            title: "Produto Cancelado",
            unitPrice: 5000,
            totalPrice: 5000,
            itemNetAmount: 5000,
            itemProfit: 2000,
            itemMarginPct: 40,
          },
        ],
      }),
    ];

    const result = computeAbcCurve({
      orders,
      catalogProducts: [
        {
          productKey: "OWN:p-z",
          sourceType: "OWN",
          productId: "p-z",
          sku: "SKU-Z",
          title: "Produto Cancelado",
          imageUrl: null,
        },
      ],
      sortBy: "revenue",
      sortDir: "desc",
    });

    expect(result.totalRevenue).toBe(1000);
    expect(result.rows.find((r) => r.sku === "SKU-A")?.curve).toBe("A");
    expect(result.rows.find((r) => r.sku === "SKU-B")?.curve).toBe("B");
    expect(result.rows.find((r) => r.sku === "SKU-C")?.curve).toBe("C");
    expect(result.rows.find((r) => r.sku === "SKU-Z")?.curve).toBe("Z");
    expect(result.rows.find((r) => r.sku === "SKU-Z")?.unitsSold).toBe(0);
    expect(result.cards.find((c) => c.curve === "Z")?.distinctProducts).toBe(1);
  });
});
