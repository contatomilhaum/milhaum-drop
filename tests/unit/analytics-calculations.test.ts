import { describe, expect, it } from "vitest";
import {
  computeFinancialSummary,
  computeListingPerformance,
  computeOverview,
  computeProductPerformance,
  computeProductSeries,
} from "@/modules/analytics/calculations";
import {
  formatDateKeyBrt,
  formatMonthKeyBrt,
  resolveAnalyticsPeriodRangeBrt,
} from "@/modules/analytics/timezone";
import type { AnalyticsOrderRow } from "@/modules/analytics/types";

function makeOrder(
  overrides: Partial<AnalyticsOrderRow> & { id: string; orderCreatedAt: Date }
): AnalyticsOrderRow {
  return {
    userId: "u1",
    originType: "MARKETPLACE",
    connectionId: "conn-ml-1",
    marketplace: "MERCADO_LIVRE",
    catalogListingId: "lst-1",
    externalListingId: "MLB-1",
    status: "PAID",
    grossTotal: 100,
    marketplaceNetAmount: 80,
    netProfit: 30,
    items: [
      {
        id: `${overrides.id}-item-1`,
        sourceType: "OWN",
        internalProductId: "prod-1",
        supplierProductId: null,
        externalListingId: "MLB-1",
        externalSku: "SKU-1",
        title: "Produto Teste",
        imageUrl: null,
        quantity: 2,
        unitPrice: 50,
        totalPrice: 100,
        unitCostSnapshot: 20,
        extraCostSnapshot: 5,
        itemNetAmount: 80,
        itemTaxAmount: 0,
        itemProfit: 30,
      },
    ],
    ...overrides,
  };
}

describe("analytics timezone BRT", () => {
  it("mantém pedido de 22:30 BRT (01:30 UTC do dia seguinte) no mesmo dia civil BRT", () => {
    const instant = new Date("2026-12-11T01:30:00.000Z"); // 2026-12-10 22:30 BRT
    expect(formatDateKeyBrt(instant)).toBe("2026-12-10");
    expect(formatMonthKeyBrt(instant)).toBe("2026-12");
  });

  it("resolve Últimos 7 dias incluindo hoje em BRT", () => {
    const now = new Date("2026-12-22T15:00:00.000Z");
    const range = resolveAnalyticsPeriodRangeBrt({ period: "7d", now });
    expect(range.fromKey).toBe("2026-12-16");
    expect(range.toKey).toBe("2026-12-22");
    expect(range.timezone).toBe("America/Sao_Paulo");
  });
});

describe("analytics calculations", () => {
  it("calcula KPIs em Visão Geral excluindo cancelados/devolvidos e evitando divisão por zero", () => {
    const now = new Date("2026-12-22T15:00:00.000Z");
    const range = resolveAnalyticsPeriodRangeBrt({ period: "7d", now });

    const empty = computeOverview({ orders: [], range });
    expect(empty.kpis.grossRevenue).toBe(0);
    expect(empty.kpis.averageTicket).toBe(0);
    expect(empty.kpis.marginPct).toBe(0);
    expect(empty.series).toHaveLength(7);
    expect(empty.hasAnyOrders).toBe(false);

    const lateNightBrt = new Date("2026-12-21T01:30:00.000Z"); // 2026-12-20 22:30 BRT
    const orders: AnalyticsOrderRow[] = [
      makeOrder({ id: "o1", orderCreatedAt: lateNightBrt, grossTotal: 200, marketplaceNetAmount: 160, netProfit: 60 }),
      makeOrder({ id: "o2", orderCreatedAt: new Date("2026-12-22T13:00:00.000Z"), grossTotal: 100, marketplaceNetAmount: 80, netProfit: -20 }),
      makeOrder({ id: "o3", orderCreatedAt: lateNightBrt, status: "CANCELED", grossTotal: 999, marketplaceNetAmount: 800, netProfit: 500 }),
      makeOrder({ id: "o4", orderCreatedAt: lateNightBrt, status: "REFUNDED", grossTotal: 888, marketplaceNetAmount: 700, netProfit: 400 }),
    ];

    const overview = computeOverview({ orders, range });
    expect(overview.kpis.grossRevenue).toBe(300);
    expect(overview.kpis.marketplaceNet).toBe(240);
    expect(overview.kpis.grossProfit).toBe(40);
    expect(overview.kpis.ordersCount).toBe(2);
    expect(overview.kpis.unitsSold).toBe(4);
    expect(overview.kpis.averageTicket).toBe(150);
    expect(overview.hasAnyOrders).toBe(true);

    const dec20 = overview.series.find((p) => p.date === "2026-12-20");
    expect(dec20?.grossRevenue).toBe(200);
    expect(dec20?.ordersCount).toBe(1);
    expect(dec20?.averageTicket).toBe(200);
  });

  it("trata margem negativa com badge RED", () => {
    const now = new Date("2026-12-22T15:00:00.000Z");
    const range = resolveAnalyticsPeriodRangeBrt({ period: "7d", now });
    const orders = [
      makeOrder({
        id: "loss",
        orderCreatedAt: new Date("2026-12-22T12:00:00.000Z"),
        grossTotal: 100,
        marketplaceNetAmount: 80,
        netProfit: -15,
      }),
    ];
    const overview = computeOverview({ orders, range });
    expect(overview.kpis.grossProfit).toBe(-15);
    expect(overview.kpis.marginPct).toBe(-15);
    expect(overview.kpis.marginBadge).toBe("RED");
  });

  it("fecha Represent. (%) exatamente em 100,00% e filtra por origem", () => {
    const now = new Date("2026-12-22T15:00:00.000Z");
    const range = resolveAnalyticsPeriodRangeBrt({ period: "30d", now });
    const orders: AnalyticsOrderRow[] = [
      makeOrder({
        id: "p1",
        orderCreatedAt: now,
        grossTotal: 300,
        marketplaceNetAmount: 240,
        netProfit: 90,
        items: [
          {
            id: "i1",
            sourceType: "OWN",
            internalProductId: "own-1",
            supplierProductId: null,
            externalListingId: null,
            externalSku: "OWN-1",
            title: "Próprio A",
            imageUrl: null,
            quantity: 1,
            unitPrice: 100,
            totalPrice: 100,
            unitCostSnapshot: 30,
            extraCostSnapshot: 0,
            itemNetAmount: 80,
            itemTaxAmount: 10,
            itemProfit: 40,
          },
          {
            id: "i2",
            sourceType: "OWN",
            internalProductId: "own-2",
            supplierProductId: null,
            externalListingId: null,
            externalSku: "OWN-2",
            title: "Próprio B",
            imageUrl: null,
            quantity: 1,
            unitPrice: 100,
            totalPrice: 100,
            unitCostSnapshot: 40,
            extraCostSnapshot: 0,
            itemNetAmount: 80,
            itemTaxAmount: 10,
            itemProfit: 30,
          },
          {
            id: "i3",
            sourceType: "DROPSHIPPING",
            internalProductId: null,
            supplierProductId: "drop-1",
            externalListingId: null,
            externalSku: "DRP-1",
            title: "Dropshipping C",
            imageUrl: null,
            quantity: 1,
            unitPrice: 100,
            totalPrice: 100,
            unitCostSnapshot: 50,
            extraCostSnapshot: 0,
            itemNetAmount: 80,
            itemTaxAmount: 10,
            itemProfit: 20,
          },
        ],
      }),
    ];

    const all = computeProductPerformance({
      orders,
      range,
      origin: "ALL",
      sortBy: "totalRevenue",
      sortDir: "desc",
    });
    expect(all.rows).toHaveLength(3);
    const shareSum = all.rows.reduce(
      (acc, row) => acc + Math.round(row.revenueSharePct * 100),
      0
    );
    expect(shareSum).toBe(10000);

    const onlyOwn = computeProductPerformance({
      orders,
      range,
      origin: "OWN",
      sortBy: "totalRevenue",
      sortDir: "desc",
    });
    expect(onlyOwn.rows).toHaveLength(2);
    expect(onlyOwn.rows.every((r) => r.sourceType === "OWN")).toBe(true);

    const series = computeProductSeries({
      orders,
      range,
      productKey: "DROP:drop-1",
    });
    expect(series.title).toBe("Dropshipping C");
    expect(series.series.find((p) => p.unitsSold > 0)?.totalRevenue).toBe(100);
  });

  it("gera matriz mensal incluindo bloco Venda Manual e janelas 30/60/90/120d", () => {
    const now = new Date("2026-12-22T15:00:00.000Z");
    const orders: AnalyticsOrderRow[] = [
      makeOrder({
        id: "ml-1",
        orderCreatedAt: new Date("2026-12-10T15:00:00.000Z"),
        originType: "MARKETPLACE",
        marketplace: "MERCADO_LIVRE",
        connectionId: "c1",
        catalogListingId: "lst-a",
      }),
      makeOrder({
        id: "man-1",
        orderCreatedAt: new Date("2026-10-15T15:00:00.000Z"),
        originType: "MANUAL",
        marketplace: null,
        connectionId: null,
        catalogListingId: "lst-a",
        items: [
          {
            id: "man-item-1",
            sourceType: "DROPSHIPPING",
            internalProductId: null,
            supplierProductId: "drop-1",
            externalListingId: null,
            externalSku: "SKU-MAN",
            title: "Fone Manual",
            imageUrl: null,
            quantity: 3,
            unitPrice: 50,
            totalPrice: 150,
            unitCostSnapshot: 20,
            extraCostSnapshot: 0,
            itemNetAmount: 150,
            itemTaxAmount: 10,
            itemProfit: 80,
          },
        ],
      }),
    ];

    const summary = computeFinancialSummary({ orders, monthsCount: 6, now });
    expect(summary.months).toHaveLength(6);
    expect(summary.channels.map((c) => c.channel)).toEqual([
      "MERCADO_LIVRE",
      "SHOPEE",
      "TIKTOK_SHOP",
      "MANUAL",
    ]);
    const manualBlock = summary.channels.find((c) => c.channel === "MANUAL");
    expect(manualBlock?.totals.ordersCount).toBe(1);

    const perf = computeListingPerformance({
      orders,
      connections: [
        {
          id: "c1",
          marketplace: "MERCADO_LIVRE",
          storeName: "Loja ML",
          customLabel: null,
          displayLabel: "Loja ML",
        },
      ],
      now,
      page: 1,
      pageSize: 10,
      sortBy: "units30d",
      sortDir: "desc",
    });
    expect(perf.rows).toHaveLength(1);
    expect(perf.rows[0].units30d).toBe(2);
    expect(perf.rows[0].units60d).toBe(2);
    expect(perf.rows[0].units90d).toBe(5);
    expect(perf.rows[0].units120d).toBe(5);
  });
});
