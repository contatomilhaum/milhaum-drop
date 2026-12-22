import {
  computeFinancialSummary,
  computeListingPerformance,
  computeOverview,
  computeProductPerformance,
  computeProductSeries,
} from "./calculations";
import { exportProductPerformanceBuffer } from "./export.service";
import {
  addDaysToDateKey,
  endOfDayBrt,
  formatDateKeyBrt,
  getRecentMonthKeysBrt,
  resolveAnalyticsPeriodRangeBrt,
  startOfDayBrt,
} from "./timezone";
import {
  financialSummaryQuerySchema,
  listingPerformanceQuerySchema,
  overviewQuerySchema,
  productPerformanceExportQuerySchema,
  productPerformanceQuerySchema,
  productSeriesQuerySchema,
  type AnalyticsConnectionSummaryDto,
  type AnalyticsExportFormat,
  type AnalyticsRepository,
  type FinancialSummaryResultDto,
  type ListingPerformanceResultDto,
  type OverviewResultDto,
  type ProductPerformanceResultDto,
  type ProductSeriesResultDto,
} from "./types";

export class AnalyticsService {
  constructor(private readonly repo: AnalyticsRepository) {}

  async listConnections(
    userId: string
  ): Promise<AnalyticsConnectionSummaryDto[]> {
    return this.repo.listUserConnections(userId);
  }

  async getOverview(
    userId: string,
    rawQuery: Record<string, unknown>,
    now: Date = new Date()
  ): Promise<OverviewResultDto> {
    const query = overviewQuerySchema.parse(rawQuery);
    const range = resolveAnalyticsPeriodRangeBrt({
      period: query.period,
      from: query.from,
      to: query.to,
      now,
    });
    const orders = await this.repo.listValidOrders(userId, {
      from: range.from,
      to: range.to,
      channel: query.channel,
      connectionId: query.connectionId,
    });
    return computeOverview({ orders, range });
  }

  async getFinancialSummary(
    userId: string,
    rawQuery: Record<string, unknown>,
    now: Date = new Date()
  ): Promise<FinancialSummaryResultDto> {
    const query = financialSummaryQuerySchema.parse(rawQuery);
    const months = getRecentMonthKeysBrt(query.months, now);
    const firstMonthKey = months[0]?.key ?? formatDateKeyBrt(now).slice(0, 7);
    const lastDayKey = formatDateKeyBrt(now);

    const orders = await this.repo.listValidOrders(userId, {
      from: startOfDayBrt(`${firstMonthKey}-01`),
      to: endOfDayBrt(lastDayKey),
      connectionId: query.connectionId,
    });

    return computeFinancialSummary({
      orders,
      monthsCount: query.months,
      now,
    });
  }

  async getListingPerformance(
    userId: string,
    rawQuery: Record<string, unknown>,
    now: Date = new Date()
  ): Promise<ListingPerformanceResultDto> {
    const query = listingPerformanceQuerySchema.parse(rawQuery);
    const todayKey = formatDateKeyBrt(now);
    const from = startOfDayBrt(addDaysToDateKey(todayKey, -119));
    const to = endOfDayBrt(todayKey);

    const [orders, connections] = await Promise.all([
      this.repo.listValidOrders(userId, {
        from,
        to,
        channel: query.channel,
        connectionId: query.connectionId,
      }),
      this.repo.listUserConnections(userId),
    ]);

    return computeListingPerformance({
      orders,
      connections,
      now,
      q: query.q,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });
  }

  async getProductPerformance(
    userId: string,
    rawQuery: Record<string, unknown>,
    now: Date = new Date()
  ): Promise<ProductPerformanceResultDto> {
    const query = productPerformanceQuerySchema.parse(rawQuery);
    const range = resolveAnalyticsPeriodRangeBrt({
      period: query.period,
      from: query.from,
      to: query.to,
      now,
    });

    const orders = await this.repo.listValidOrders(userId, {
      from: range.from,
      to: range.to,
      channel: query.channel,
      connectionId: query.connectionId,
    });

    return computeProductPerformance({
      orders,
      range,
      origin: query.origin,
      q: query.q,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });
  }

  async getProductSeries(
    userId: string,
    productKey: string,
    rawQuery: Record<string, unknown>,
    now: Date = new Date()
  ): Promise<ProductSeriesResultDto> {
    const query = productSeriesQuerySchema.parse(rawQuery);
    const range = resolveAnalyticsPeriodRangeBrt({
      period: query.period,
      from: query.from,
      to: query.to,
      now,
    });

    const orders = await this.repo.listValidOrders(userId, {
      from: range.from,
      to: range.to,
      channel: query.channel,
      connectionId: query.connectionId,
    });

    return computeProductSeries({
      orders,
      range,
      productKey,
    });
  }

  async exportProductPerformance(
    userId: string,
    rawQuery: Record<string, unknown>,
    ipAnonymized: string | null,
    now: Date = new Date()
  ): Promise<{
    buffer: Buffer;
    contentType: string;
    filename: string;
    format: AnalyticsExportFormat;
    rowCount: number;
  }> {
    const query = productPerformanceExportQuerySchema.parse(rawQuery);
    const range = resolveAnalyticsPeriodRangeBrt({
      period: query.period,
      from: query.from,
      to: query.to,
      now,
    });

    const orders = await this.repo.listValidOrders(userId, {
      from: range.from,
      to: range.to,
      channel: query.channel,
      connectionId: query.connectionId,
    });

    const result = computeProductPerformance({
      orders,
      range,
      origin: query.origin,
      q: query.q,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });

    const exported = await exportProductPerformanceBuffer({
      format: query.format,
      rows: result.rows,
    });

    try {
      await this.repo.createAuditLog({
        userId,
        eventType: "PRODUCT_PERFORMANCE_EXPORTED",
        ipAnonymized,
        metadata: {
          format: query.format,
          rowCount: result.rows.length,
          period: range.key,
          from: range.fromKey,
          to: range.toKey,
          channel: query.channel,
          origin: query.origin,
          connectionId: query.connectionId ?? null,
          q: query.q ?? null,
        },
      });
    } catch (err) {
      console.error("[analytics] falha ao gravar auditoria de exportação:", err);
    }

    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `desempenho-produtos-${formatDateKeyBrt(now)}.${exported.extension}`,
      format: exported.extension,
      rowCount: result.rows.length,
    };
  }
}
