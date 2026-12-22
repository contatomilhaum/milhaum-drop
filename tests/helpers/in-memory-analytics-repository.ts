import type {
  AnalyticsAuditInput,
  AnalyticsConnectionSummaryDto,
  AnalyticsOrderRow,
  AnalyticsOrdersQuery,
  AnalyticsRepository,
} from "@/modules/analytics/types";

export class InMemoryAnalyticsRepository implements AnalyticsRepository {
  orders: AnalyticsOrderRow[] = [];
  connections: Array<AnalyticsConnectionSummaryDto & { userId: string }> = [];
  auditLogs: Array<AnalyticsAuditInput & { createdAt: Date }> = [];

  async listValidOrders(
    userId: string,
    query: AnalyticsOrdersQuery
  ): Promise<AnalyticsOrderRow[]> {
    return this.orders.filter((order) => {
      if (order.userId !== userId) return false;
      if (order.status === "CANCELED" || order.status === "REFUNDED") {
        return false;
      }
      if (order.orderCreatedAt < query.from || order.orderCreatedAt > query.to) {
        return false;
      }
      if (query.channel && query.channel !== "ALL") {
        if (query.channel === "MANUAL") {
          if (order.originType !== "MANUAL") return false;
        } else if (
          order.originType !== "MARKETPLACE" ||
          order.marketplace !== query.channel
        ) {
          return false;
        }
      }
      if (query.connectionId && order.connectionId !== query.connectionId) {
        return false;
      }
      return true;
    });
  }

  async listUserConnections(
    userId: string
  ): Promise<AnalyticsConnectionSummaryDto[]> {
    return this.connections
      .filter((c) => c.userId === userId)
      .map(({ id, marketplace, storeName, customLabel, displayLabel }) => ({
        id,
        marketplace,
        storeName,
        customLabel,
        displayLabel,
      }));
  }

  async createAuditLog(input: AnalyticsAuditInput): Promise<void> {
    this.auditLogs.push({ ...input, createdAt: new Date() });
  }
}
