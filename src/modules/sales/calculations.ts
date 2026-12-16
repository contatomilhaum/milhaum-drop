import type {
  AbcCurveCardDto,
  AbcCurveClass,
  AbcCurveResultDto,
  AbcCurveRowDto,
  CatalogProductForAbcZero,
  MarginHealthBadge,
  SalesOrderRecord,
} from "./types";

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export function computeMarginPct(
  netProfitCents: number,
  grossTotalCents: number
): number {
  if (grossTotalCents <= 0) {
    return 0;
  }
  return Math.round((netProfitCents * 10000) / grossTotalCents) / 100;
}

export function classifyMarginBadge(marginPct: number): MarginHealthBadge {
  if (marginPct >= 20) return "GREEN";
  if (marginPct > 0) return "YELLOW";
  return "RED";
}

/**
 * Rateia um montante em centavos proporcionalmente aos pesos informados,
 * garantindo que a soma exata dos itens feche com o total (resto no último item).
 */
export function allocateCentsProportionally(
  totalCents: number,
  weights: number[]
): number[] {
  if (weights.length === 0) return [];
  if (weights.length === 1) return [totalCents];

  const normalized = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sumWeights = normalized.reduce((acc, w) => acc + w, 0);

  if (sumWeights <= 0) {
    const equalBase = Math.trunc(totalCents / weights.length);
    const result = new Array<number>(weights.length).fill(equalBase);
    const remainder = totalCents - equalBase * weights.length;
    result[result.length - 1] += remainder;
    return result;
  }

  const result: number[] = [];
  let allocated = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    if (i === normalized.length - 1) {
      result.push(totalCents - allocated);
    } else {
      const share = Math.round((totalCents * normalized[i]) / sumWeights);
      result.push(share);
      allocated += share;
    }
  }
  return result;
}

export interface OrderFinancialComputationInput {
  grossTotal: number;
  marketplaceNetAmount: number;
  taxRatePct: number;
  eventualCostTotal: number;
  items: Array<{
    totalPrice: number;
    quantity: number;
    unitCostSnapshot: number;
    extraCostSnapshot: number;
  }>;
}

export interface OrderFinancialComputationOutput {
  taxAmount: number;
  productCostTotal: number;
  extraCostTotal: number;
  eventualCostTotal: number;
  netProfit: number;
  marginPct: number;
  items: Array<{
    itemNetAmount: number;
    itemTaxAmount: number;
    itemProfit: number;
    itemMarginPct: number;
  }>;
}

export function computeOrderFinancials(
  input: OrderFinancialComputationInput
): OrderFinancialComputationOutput {
  const grossCents = toCents(input.grossTotal);
  const netMarketplaceCents = toCents(input.marketplaceNetAmount);
  const eventualCents = Math.max(0, toCents(input.eventualCostTotal));
  const rateBasisPoints = Math.max(
    0,
    Math.min(10000, Math.round(input.taxRatePct * 100))
  );
  const taxCents = Math.round((grossCents * rateBasisPoints) / 10000);

  const itemTotalCents = input.items.map((item) =>
    Math.max(0, toCents(item.totalPrice))
  );
  const netByItemCents = allocateCentsProportionally(
    netMarketplaceCents,
    itemTotalCents
  );
  const taxByItemCents = allocateCentsProportionally(taxCents, itemTotalCents);
  const eventualByItemCents = allocateCentsProportionally(
    eventualCents,
    itemTotalCents
  );

  let productCostSumCents = 0;
  let itemExtraCostSumCents = 0;

  const computedItems = input.items.map((item, idx) => {
    const qty = Math.max(1, item.quantity);
    const itemProdCostCents = toCents(item.unitCostSnapshot) * qty;
    const itemExtraCents = toCents(item.extraCostSnapshot) * qty;
    productCostSumCents += itemProdCostCents;
    itemExtraCostSumCents += itemExtraCents;

    const itemNetCents = netByItemCents[idx] ?? 0;
    const itemTaxCents = taxByItemCents[idx] ?? 0;
    const itemEventualCents = eventualByItemCents[idx] ?? 0;
    const itemProfitCents =
      itemNetCents -
      itemTaxCents -
      itemProdCostCents -
      itemExtraCents -
      itemEventualCents;

    return {
      itemNetAmount: fromCents(itemNetCents),
      itemTaxAmount: fromCents(itemTaxCents),
      itemProfit: fromCents(itemProfitCents),
      itemMarginPct: computeMarginPct(
        itemProfitCents,
        itemTotalCents[idx] ?? 0
      ),
    };
  });

  const totalExtraCostCents = itemExtraCostSumCents + eventualCents;
  const netProfitCents =
    netMarketplaceCents - taxCents - productCostSumCents - totalExtraCostCents;

  return {
    taxAmount: fromCents(taxCents),
    productCostTotal: fromCents(productCostSumCents),
    extraCostTotal: fromCents(totalExtraCostCents),
    eventualCostTotal: fromCents(eventualCents),
    netProfit: fromCents(netProfitCents),
    marginPct: computeMarginPct(netProfitCents, grossCents),
    items: computedItems,
  };
}

export function resolvePeriodRange(params: {
  period: "7d" | "15d" | "30d" | "this_month" | "custom";
  from?: string;
  to?: string;
  now?: Date;
}): { from: Date | null; to: Date | null } {
  const now = params.now ?? new Date();
  if (params.period === "custom") {
    const fromDate = params.from ? new Date(params.from) : null;
    const toDate = params.to ? new Date(params.to) : null;
    return {
      from:
        fromDate && !Number.isNaN(fromDate.getTime())
          ? startOfDayUtc(fromDate)
          : null,
      to:
        toDate && !Number.isNaN(toDate.getTime()) ? endOfDayUtc(toDate) : null,
    };
  }

  if (params.period === "this_month") {
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)
    );
    return { from: start, to: endOfDayUtc(now) };
  }

  const days =
    params.period === "7d" ? 7 : params.period === "15d" ? 15 : 30;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { from: start, to: endOfDayUtc(now) };
}

function startOfDayUtc(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0)
  );
}

function endOfDayUtc(d: Date): Date {
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      23,
      59,
      59,
      999
    )
  );
}

function buildProductAbcKey(item: {
  internalProductId: string | null;
  supplierProductId: string | null;
  externalSku: string | null;
  title: string;
}): string {
  if (item.internalProductId) return `OWN:${item.internalProductId}`;
  if (item.supplierProductId) return `DROP:${item.supplierProductId}`;
  if (item.externalSku) return `SKU:${item.externalSku.toUpperCase()}`;
  return `TITLE:${item.title.trim().toLowerCase()}`;
}

export function computeAbcCurve(params: {
  orders: SalesOrderRecord[];
  catalogProducts: CatalogProductForAbcZero[];
  sortBy: "revenue" | "profit" | "marginPct" | "unitsSold" | "title";
  sortDir: "asc" | "desc";
}): AbcCurveResultDto {
  const validOrders = params.orders.filter(
    (o) => o.status !== "CANCELED" && o.status !== "REFUNDED"
  );

  const buckets = new Map<
    string,
    {
      productKey: string;
      sourceType: "OWN" | "DROPSHIPPING" | null;
      productId: string | null;
      sku: string | null;
      title: string;
      imageUrl: string | null;
      unitsSold: number;
      revenueCents: number;
      profitCents: number;
    }
  >();

  for (const order of validOrders) {
    for (const item of order.items) {
      const key = buildProductAbcKey(item);
      const existing = buckets.get(key);
      const revCents = toCents(item.totalPrice);
      const profCents = toCents(item.itemProfit);
      if (existing) {
        existing.unitsSold += item.quantity;
        existing.revenueCents += revCents;
        existing.profitCents += profCents;
      } else {
        buckets.set(key, {
          productKey: key,
          sourceType: item.sourceType,
          productId: item.internalProductId ?? item.supplierProductId ?? null,
          sku: item.externalSku,
          title: item.title,
          imageUrl: item.imageUrl,
          unitsSold: item.quantity,
          revenueCents: revCents,
          profitCents: profCents,
        });
      }
    }
  }

  const soldList = Array.from(buckets.values()).sort(
    (a, b) => b.revenueCents - a.revenueCents
  );
  const totalRevenueCents = soldList.reduce(
    (acc, row) => acc + row.revenueCents,
    0
  );
  const totalProfitCents = soldList.reduce(
    (acc, row) => acc + row.profitCents,
    0
  );

  let accumulatedCents = 0;
  const rows: AbcCurveRowDto[] = soldList.map((entry) => {
    const prevPct =
      totalRevenueCents > 0 ? (accumulatedCents * 100) / totalRevenueCents : 0;
    accumulatedCents += entry.revenueCents;
    const accumulatedPct =
      totalRevenueCents > 0 ? (accumulatedCents * 100) / totalRevenueCents : 0;
    const accumulatedSharePct =
      totalRevenueCents > 0
        ? Math.round((accumulatedCents * 10000) / totalRevenueCents) / 100
        : 0;
    const revenueSharePct =
      totalRevenueCents > 0
        ? Math.round((entry.revenueCents * 10000) / totalRevenueCents) / 100
        : 0;

    let curve: AbcCurveClass = "C";
    if (entry.unitsSold <= 0) {
      curve = "Z";
    } else if (prevPct === 0 || accumulatedPct <= 80) {
      curve = "A";
    } else if (accumulatedPct <= 95) {
      curve = "B";
    } else {
      curve = "C";
    }

    const marginPct = computeMarginPct(entry.profitCents, entry.revenueCents);
    return {
      productKey: entry.productKey,
      sourceType: entry.sourceType,
      productId: entry.productId,
      sku: entry.sku,
      title: entry.title,
      imageUrl: entry.imageUrl,
      curve,
      unitsSold: entry.unitsSold,
      revenue: fromCents(entry.revenueCents),
      revenueSharePct,
      accumulatedSharePct,
      grossProfit: fromCents(entry.profitCents),
      marginPct,
      marginBadge: classifyMarginBadge(marginPct),
    };
  });

  // Produtos ativos do catálogo sem venda no período entram na Curva Z
  for (const cat of params.catalogProducts) {
    if (!buckets.has(cat.productKey)) {
      rows.push({
        productKey: cat.productKey,
        sourceType: cat.sourceType,
        productId: cat.productId,
        sku: cat.sku,
        title: cat.title,
        imageUrl: cat.imageUrl,
        curve: "Z",
        unitsSold: 0,
        revenue: 0,
        revenueSharePct: 0,
        accumulatedSharePct: 100,
        grossProfit: 0,
        marginPct: 0,
        marginBadge: "RED",
      });
    }
  }

  const curveOrder: AbcCurveClass[] = ["A", "B", "C", "Z"];
  const cards: AbcCurveCardDto[] = curveOrder.map((curve) => {
    const group = rows.filter((r) => r.curve === curve);
    const unitsSold = group.reduce((acc, r) => acc + r.unitsSold, 0);
    const revenueCents = group.reduce((acc, r) => acc + toCents(r.revenue), 0);
    const profitCents = group.reduce(
      (acc, r) => acc + toCents(r.grossProfit),
      0
    );
    return {
      curve,
      unitsSold,
      distinctProducts: group.length,
      revenue: fromCents(revenueCents),
      grossProfit: fromCents(profitCents),
      marginPct: computeMarginPct(profitCents, revenueCents),
    };
  });

  const sortedRows = [...rows].sort((a, b) => {
    const dir = params.sortDir === "asc" ? 1 : -1;
    switch (params.sortBy) {
      case "title":
        return a.title.localeCompare(b.title) * dir;
      case "unitsSold":
        return (a.unitsSold - b.unitsSold) * dir;
      case "profit":
        return (a.grossProfit - b.grossProfit) * dir;
      case "marginPct":
        return (a.marginPct - b.marginPct) * dir;
      case "revenue":
      default:
        return (a.revenue - b.revenue) * dir;
    }
  });

  return {
    cards,
    rows: sortedRows,
    totalRevenue: fromCents(totalRevenueCents),
    totalGrossProfit: fromCents(totalProfitCents),
    overallMarginPct: computeMarginPct(totalProfitCents, totalRevenueCents),
  };
}
