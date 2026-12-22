import {
  classifyMarginBadge,
  computeMarginPct,
  fromCents,
  toCents,
} from "@/modules/sales/calculations";
import {
  addDaysToDateKey,
  enumerateDateKeys,
  formatDateKeyBrt,
  formatDateLabelPt,
  formatMonthKeyBrt,
  getRecentMonthKeysBrt,
  startOfDayBrt,
  type ResolvedAnalyticsRange,
} from "./timezone";
import {
  ANALYTICS_TIMEZONE,
  CHANNEL_DISPLAY_LABEL,
  type AnalyticsChannelFilter,
  type AnalyticsConnectionSummaryDto,
  type AnalyticsOrderItemRow,
  type AnalyticsOrderRow,
  type AnalyticsOriginFilter,
  type AnalyticsSortDir,
  type FinancialSummaryChannelDto,
  type FinancialSummaryResultDto,
  type ListingPerformanceResultDto,
  type ListingPerformanceRowDto,
  type ListingPerformanceSortBy,
  type OverviewResultDto,
  type OverviewSeriesPointDto,
  type ProductPerformanceResultDto,
  type ProductPerformanceRowDto,
  type ProductPerformanceSortBy,
  type ProductSeriesResultDto,
} from "./types";

function isValidOrder(order: AnalyticsOrderRow): boolean {
  return order.status !== "CANCELED" && order.status !== "REFUNDED";
}

function buildProductKey(item: Pick<
  AnalyticsOrderItemRow,
  "internalProductId" | "supplierProductId" | "externalSku" | "title"
>): string {
  if (item.internalProductId) return `OWN:${item.internalProductId}`;
  if (item.supplierProductId) return `DROP:${item.supplierProductId}`;
  if (item.externalSku) return `SKU:${item.externalSku.toUpperCase()}`;
  return `TITLE:${item.title.trim().toLowerCase()}`;
}

function buildListingKey(
  order: AnalyticsOrderRow,
  item: AnalyticsOrderItemRow
): string {
  if (order.catalogListingId) {
    return order.catalogListingId;
  }
  const channelScope = order.connectionId ?? "MANUAL";
  const extKey =
    item.externalListingId ??
    order.externalListingId ??
    item.externalSku ??
    item.title.trim().toLowerCase();
  return `EXT:${channelScope}:${extKey}`;
}

export function computeOverview(params: {
  orders: AnalyticsOrderRow[];
  range: ResolvedAnalyticsRange;
}): OverviewResultDto {
  const validOrders = params.orders.filter(isValidOrder);
  const dateKeys = enumerateDateKeys(params.range.fromKey, params.range.toKey);

  const buckets = new Map<
    string,
    {
      grossCents: number;
      netCents: number;
      profitCents: number;
      ordersCount: number;
      unitsSold: number;
    }
  >();

  for (const key of dateKeys) {
    buckets.set(key, {
      grossCents: 0,
      netCents: 0,
      profitCents: 0,
      ordersCount: 0,
      unitsSold: 0,
    });
  }

  let totalGrossCents = 0;
  let totalNetCents = 0;
  let totalProfitCents = 0;
  let totalOrdersCount = 0;
  let totalUnitsSold = 0;

  for (const order of validOrders) {
    const grossCents = toCents(order.grossTotal);
    const netCents = toCents(order.marketplaceNetAmount);
    const profitCents = toCents(order.netProfit);
    const units = order.items.reduce((acc, item) => acc + Math.max(0, item.quantity), 0);

    totalGrossCents += grossCents;
    totalNetCents += netCents;
    totalProfitCents += profitCents;
    totalOrdersCount += 1;
    totalUnitsSold += units;

    const dateKey = formatDateKeyBrt(order.orderCreatedAt);
    const bucket = buckets.get(dateKey);
    if (bucket) {
      bucket.grossCents += grossCents;
      bucket.netCents += netCents;
      bucket.profitCents += profitCents;
      bucket.ordersCount += 1;
      bucket.unitsSold += units;
    }
  }

  const series: OverviewSeriesPointDto[] = dateKeys.map((dateKey) => {
    const b = buckets.get(dateKey)!;
    const avgTicketCents =
      b.ordersCount > 0 ? Math.round(b.grossCents / b.ordersCount) : 0;
    return {
      date: dateKey,
      label: formatDateLabelPt(dateKey),
      grossRevenue: fromCents(b.grossCents),
      marketplaceNet: fromCents(b.netCents),
      grossProfit: fromCents(b.profitCents),
      averageTicket: fromCents(avgTicketCents),
      ordersCount: b.ordersCount,
      unitsSold: b.unitsSold,
    };
  });

  const overallMarginPct = computeMarginPct(totalProfitCents, totalGrossCents);
  const averageTicketCents =
    totalOrdersCount > 0 ? Math.round(totalGrossCents / totalOrdersCount) : 0;

  return {
    period: {
      key: params.range.key,
      from: params.range.fromKey,
      to: params.range.toKey,
      timezone: params.range.timezone,
    },
    kpis: {
      grossRevenue: fromCents(totalGrossCents),
      marketplaceNet: fromCents(totalNetCents),
      grossProfit: fromCents(totalProfitCents),
      marginPct: overallMarginPct,
      marginBadge: classifyMarginBadge(overallMarginPct),
      ordersCount: totalOrdersCount,
      unitsSold: totalUnitsSold,
      averageTicket: fromCents(averageTicketCents),
    },
    series,
    hasAnyOrders: totalOrdersCount > 0,
  };
}

const SUMMARY_CHANNELS: Array<"MERCADO_LIVRE" | "SHOPEE" | "TIKTOK_SHOP" | "MANUAL"> = [
  "MERCADO_LIVRE",
  "SHOPEE",
  "TIKTOK_SHOP",
  "MANUAL",
];

export function computeFinancialSummary(params: {
  orders: AnalyticsOrderRow[];
  monthsCount: number;
  now?: Date;
}): FinancialSummaryResultDto {
  const validOrders = params.orders.filter(isValidOrder);
  const months = getRecentMonthKeysBrt(params.monthsCount, params.now);

  const channelMap = new Map<
    "MERCADO_LIVRE" | "SHOPEE" | "TIKTOK_SHOP" | "MANUAL",
    Map<string, { grossCents: number; netCents: number; profitCents: number; ordersCount: number }>
  >();

  for (const ch of SUMMARY_CHANNELS) {
    const monthBuckets = new Map<
      string,
      { grossCents: number; netCents: number; profitCents: number; ordersCount: number }
    >();
    for (const m of months) {
      monthBuckets.set(m.key, {
        grossCents: 0,
        netCents: 0,
        profitCents: 0,
        ordersCount: 0,
      });
    }
    channelMap.set(ch, monthBuckets);
  }

  for (const order of validOrders) {
    const ch: "MERCADO_LIVRE" | "SHOPEE" | "TIKTOK_SHOP" | "MANUAL" =
      order.originType === "MANUAL"
        ? "MANUAL"
        : (order.marketplace ?? "MANUAL");
    const monthKey = formatMonthKeyBrt(order.orderCreatedAt);
    const bucket = channelMap.get(ch)?.get(monthKey);
    if (!bucket) continue;

    bucket.grossCents += toCents(order.grossTotal);
    bucket.netCents += toCents(order.marketplaceNetAmount);
    bucket.profitCents += toCents(order.netProfit);
    bucket.ordersCount += 1;
  }

  const channels: FinancialSummaryChannelDto[] = SUMMARY_CHANNELS.map((ch) => {
    const monthBuckets = channelMap.get(ch)!;
    let totalGrossCents = 0;
    let totalNetCents = 0;
    let totalProfitCents = 0;
    let totalOrdersCount = 0;

    const byMonth = months.map((m) => {
      const b = monthBuckets.get(m.key)!;
      totalGrossCents += b.grossCents;
      totalNetCents += b.netCents;
      totalProfitCents += b.profitCents;
      totalOrdersCount += b.ordersCount;
      const marginPct = computeMarginPct(b.profitCents, b.grossCents);
      return {
        month: m.key,
        label: m.label,
        grossRevenue: fromCents(b.grossCents),
        marketplaceNet: fromCents(b.netCents),
        grossProfit: fromCents(b.profitCents),
        marginPct,
        marginBadge: classifyMarginBadge(marginPct),
        ordersCount: b.ordersCount,
      };
    });

    const totalMarginPct = computeMarginPct(totalProfitCents, totalGrossCents);
    return {
      channel: ch,
      label: CHANNEL_DISPLAY_LABEL[ch],
      totals: {
        grossRevenue: fromCents(totalGrossCents),
        marketplaceNet: fromCents(totalNetCents),
        grossProfit: fromCents(totalProfitCents),
        marginPct: totalMarginPct,
        marginBadge: classifyMarginBadge(totalMarginPct),
        ordersCount: totalOrdersCount,
      },
      byMonth,
    };
  });

  return {
    timezone: ANALYTICS_TIMEZONE,
    months,
    channels,
  };
}

export function computeListingPerformance(params: {
  orders: AnalyticsOrderRow[];
  connections: AnalyticsConnectionSummaryDto[];
  now?: Date;
  q?: string;
  page: number;
  pageSize: number;
  sortBy: ListingPerformanceSortBy;
  sortDir: AnalyticsSortDir;
}): ListingPerformanceResultDto {
  const now = params.now ?? new Date();
  const todayKey = formatDateKeyBrt(now);
  const start30 = startOfDayBrt(addDaysToDateKey(todayKey, -29));
  const start60 = startOfDayBrt(addDaysToDateKey(todayKey, -59));
  const start90 = startOfDayBrt(addDaysToDateKey(todayKey, -89));
  const start120 = startOfDayBrt(addDaysToDateKey(todayKey, -119));

  const connectionMap = new Map(params.connections.map((c) => [c.id, c]));
  const buckets = new Map<string, ListingPerformanceRowDto>();

  for (const order of params.orders) {
    if (!isValidOrder(order)) continue;
    if (order.orderCreatedAt < start120) continue;

    const channel: "MERCADO_LIVRE" | "SHOPEE" | "TIKTOK_SHOP" | "MANUAL" =
      order.originType === "MANUAL"
        ? "MANUAL"
        : (order.marketplace ?? "MANUAL");
    const conn = order.connectionId ? connectionMap.get(order.connectionId) : null;
    const accountLabel =
      order.originType === "MANUAL"
        ? "Venda Manual"
        : conn?.displayLabel ?? CHANNEL_DISPLAY_LABEL[channel];

    for (const item of order.items) {
      const key = buildListingKey(order, item);
      let row = buckets.get(key);
      if (!row) {
        row = {
          listingKey: key,
          sku: item.externalSku,
          imageUrl: item.imageUrl,
          title: item.title,
          channel,
          accountLabel,
          units30d: 0,
          units60d: 0,
          units90d: 0,
          units120d: 0,
        };
        buckets.set(key, row);
      }
      const qty = Math.max(0, item.quantity);
      row.units120d += qty;
      if (order.orderCreatedAt >= start90) row.units90d += qty;
      if (order.orderCreatedAt >= start60) row.units60d += qty;
      if (order.orderCreatedAt >= start30) row.units30d += qty;

      if (!row.imageUrl && item.imageUrl) row.imageUrl = item.imageUrl;
      if (!row.sku && item.externalSku) row.sku = item.externalSku;
    }
  }

  let rows = Array.from(buckets.values());
  const normalizedQ = params.q?.trim().toLowerCase();
  if (normalizedQ) {
    rows = rows.filter(
      (r) =>
        r.title.toLowerCase().includes(normalizedQ) ||
        (r.sku?.toLowerCase().includes(normalizedQ) ?? false) ||
        r.accountLabel.toLowerCase().includes(normalizedQ)
    );
  }

  const dir = params.sortDir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    switch (params.sortBy) {
      case "title":
        return a.title.localeCompare(b.title, "pt-BR") * dir;
      case "sku":
        return (a.sku ?? "").localeCompare(b.sku ?? "", "pt-BR") * dir;
      case "units60d":
        return (a.units60d - b.units60d) * dir;
      case "units90d":
        return (a.units90d - b.units90d) * dir;
      case "units120d":
        return (a.units120d - b.units120d) * dir;
      case "units30d":
      default:
        return (a.units30d - b.units30d) * dir;
    }
  });

  const total = rows.length;
  const maxPage = Math.max(1, Math.ceil(total / params.pageSize));
  const safePage = Math.min(Math.max(1, params.page), maxPage);
  const offset = (safePage - 1) * params.pageSize;

  return {
    page: safePage,
    pageSize: params.pageSize,
    total,
    rows: rows.slice(offset, offset + params.pageSize),
  };
}

function allocateShareBasisPoints(revenuesCents: number[]): number[] {
  const total = revenuesCents.reduce((acc, v) => acc + Math.max(0, v), 0);
  if (total <= 0 || revenuesCents.length === 0) {
    return revenuesCents.map(() => 0);
  }
  const shares = revenuesCents.map((rev) =>
    Math.round((Math.max(0, rev) * 10000) / total)
  );
  const sum = shares.reduce((acc, v) => acc + v, 0);
  const diff = 10000 - sum;
  if (diff !== 0) {
    let largestIdx = 0;
    for (let i = 1; i < revenuesCents.length; i += 1) {
      if (revenuesCents[i] > revenuesCents[largestIdx]) {
        largestIdx = i;
      }
    }
    shares[largestIdx] = Math.max(0, shares[largestIdx] + diff);
  }
  return shares;
}

export function computeProductPerformance(params: {
  orders: AnalyticsOrderRow[];
  range: ResolvedAnalyticsRange;
  origin: AnalyticsOriginFilter;
  q?: string;
  sortBy: ProductPerformanceSortBy;
  sortDir: AnalyticsSortDir;
}): ProductPerformanceResultDto {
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
      unitCostSumCents: number;
      revenueCents: number;
      profitCents: number;
    }
  >();

  for (const order of params.orders) {
    if (!isValidOrder(order)) continue;
    for (const item of order.items) {
      if (params.origin !== "ALL" && item.sourceType !== params.origin) {
        continue;
      }
      const key = buildProductKey(item);
      const qty = Math.max(0, item.quantity);
      const unitCostCents = toCents(item.unitCostSnapshot) + toCents(item.extraCostSnapshot);
      const revCents = toCents(item.totalPrice);
      const profCents = toCents(item.itemProfit);

      const existing = buckets.get(key);
      if (existing) {
        existing.unitsSold += qty;
        existing.unitCostSumCents += unitCostCents * qty;
        existing.revenueCents += revCents;
        existing.profitCents += profCents;
        if (!existing.imageUrl && item.imageUrl) existing.imageUrl = item.imageUrl;
        if (!existing.sku && item.externalSku) existing.sku = item.externalSku;
      } else {
        buckets.set(key, {
          productKey: key,
          sourceType: item.sourceType,
          productId: item.internalProductId ?? item.supplierProductId ?? null,
          sku: item.externalSku,
          title: item.title,
          imageUrl: item.imageUrl,
          unitsSold: qty,
          unitCostSumCents: unitCostCents * qty,
          revenueCents: revCents,
          profitCents: profCents,
        });
      }
    }
  }

  let list = Array.from(buckets.values());
  const normalizedQ = params.q?.trim().toLowerCase();
  if (normalizedQ) {
    list = list.filter(
      (entry) =>
        entry.title.toLowerCase().includes(normalizedQ) ||
        (entry.sku?.toLowerCase().includes(normalizedQ) ?? false)
    );
  }

  const shareBasisPoints = allocateShareBasisPoints(
    list.map((entry) => entry.revenueCents)
  );

  let totalUnits = 0;
  let totalRevenueCents = 0;
  let totalProfitCents = 0;

  const rows: ProductPerformanceRowDto[] = list.map((entry, idx) => {
    totalUnits += entry.unitsSold;
    totalRevenueCents += entry.revenueCents;
    totalProfitCents += entry.profitCents;

    const avgUnitCostCents =
      entry.unitsSold > 0 ? Math.round(entry.unitCostSumCents / entry.unitsSold) : 0;
    const avgUnitPriceCents =
      entry.unitsSold > 0 ? Math.round(entry.revenueCents / entry.unitsSold) : 0;
    const marginPct = computeMarginPct(entry.profitCents, entry.revenueCents);

    return {
      productKey: entry.productKey,
      sourceType: entry.sourceType,
      productId: entry.productId,
      sku: entry.sku,
      title: entry.title,
      imageUrl: entry.imageUrl,
      avgUnitCost: fromCents(avgUnitCostCents),
      avgUnitPrice: fromCents(avgUnitPriceCents),
      unitsSold: entry.unitsSold,
      totalRevenue: fromCents(entry.revenueCents),
      revenueSharePct: (shareBasisPoints[idx] ?? 0) / 100,
      grossProfit: fromCents(entry.profitCents),
      marginPct,
      marginBadge: classifyMarginBadge(marginPct),
    };
  });

  const dir = params.sortDir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    switch (params.sortBy) {
      case "title":
        return a.title.localeCompare(b.title, "pt-BR") * dir;
      case "unitsSold":
        return (a.unitsSold - b.unitsSold) * dir;
      case "revenueSharePct":
        return (a.revenueSharePct - b.revenueSharePct) * dir;
      case "grossProfit":
        return (a.grossProfit - b.grossProfit) * dir;
      case "marginPct":
        return (a.marginPct - b.marginPct) * dir;
      case "totalRevenue":
      default:
        return (a.totalRevenue - b.totalRevenue) * dir;
    }
  });

  const overallMarginPct = computeMarginPct(totalProfitCents, totalRevenueCents);
  return {
    period: {
      key: params.range.key,
      from: params.range.fromKey,
      to: params.range.toKey,
      timezone: params.range.timezone,
    },
    totals: {
      unitsSold: totalUnits,
      totalRevenue: fromCents(totalRevenueCents),
      grossProfit: fromCents(totalProfitCents),
      marginPct: overallMarginPct,
      marginBadge: classifyMarginBadge(overallMarginPct),
    },
    rows,
  };
}

export function computeProductSeries(params: {
  orders: AnalyticsOrderRow[];
  range: ResolvedAnalyticsRange;
  productKey: string;
}): ProductSeriesResultDto {
  const dateKeys = enumerateDateKeys(params.range.fromKey, params.range.toKey);
  const buckets = new Map<
    string,
    { unitsSold: number; revenueCents: number; profitCents: number }
  >();
  for (const key of dateKeys) {
    buckets.set(key, { unitsSold: 0, revenueCents: 0, profitCents: 0 });
  }

  let title = params.productKey;

  for (const order of params.orders) {
    if (!isValidOrder(order)) continue;
    const dateKey = formatDateKeyBrt(order.orderCreatedAt);
    const bucket = buckets.get(dateKey);
    if (!bucket) continue;

    for (const item of order.items) {
      if (buildProductKey(item) !== params.productKey) continue;
      title = item.title;
      bucket.unitsSold += Math.max(0, item.quantity);
      bucket.revenueCents += toCents(item.totalPrice);
      bucket.profitCents += toCents(item.itemProfit);
    }
  }

  return {
    productKey: params.productKey,
    title,
    period: {
      key: params.range.key,
      from: params.range.fromKey,
      to: params.range.toKey,
      timezone: params.range.timezone,
    },
    series: dateKeys.map((dateKey) => {
      const b = buckets.get(dateKey)!;
      return {
        date: dateKey,
        label: formatDateLabelPt(dateKey),
        unitsSold: b.unitsSold,
        totalRevenue: fromCents(b.revenueCents),
        grossProfit: fromCents(b.profitCents),
      };
    }),
  };
}

export function matchesChannelFilter(
  order: AnalyticsOrderRow,
  channel: AnalyticsChannelFilter
): boolean {
  if (channel === "ALL") return true;
  if (channel === "MANUAL") return order.originType === "MANUAL";
  return order.originType === "MARKETPLACE" && order.marketplace === channel;
}
