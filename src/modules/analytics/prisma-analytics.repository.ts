import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import {
  CHANNEL_DISPLAY_LABEL,
  type AnalyticsAuditInput,
  type AnalyticsConnectionSummaryDto,
  type AnalyticsOrderRow,
  type AnalyticsOrdersQuery,
  type AnalyticsRepository,
} from "./types";

function toNumber(val: Prisma.Decimal | number | null | undefined): number {
  if (val === null || val === undefined) return 0;
  return typeof val === "number" ? val : Number(val);
}

export class PrismaAnalyticsRepository implements AnalyticsRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma?: PrismaClient) {
    this.prisma = prisma ?? getPrisma();
  }

  async listValidOrders(
    userId: string,
    query: AnalyticsOrdersQuery
  ): Promise<AnalyticsOrderRow[]> {
    const where: Prisma.SalesOrderWhereInput = {
      userId,
      status: { notIn: ["CANCELED", "REFUNDED"] },
      orderCreatedAt: {
        gte: query.from,
        lte: query.to,
      },
    };

    if (query.channel && query.channel !== "ALL") {
      if (query.channel === "MANUAL") {
        where.originType = "MANUAL";
      } else {
        where.originType = "MARKETPLACE";
        where.marketplace = query.channel;
      }
    }

    if (query.connectionId) {
      where.connectionId = query.connectionId;
    }

    const rows = await this.prisma.salesOrder.findMany({
      where,
      select: {
        id: true,
        userId: true,
        originType: true,
        connectionId: true,
        marketplace: true,
        catalogListingId: true,
        externalListingId: true,
        status: true,
        orderCreatedAt: true,
        grossTotal: true,
        marketplaceNetAmount: true,
        netProfit: true,
        items: {
          select: {
            id: true,
            sourceType: true,
            internalProductId: true,
            supplierProductId: true,
            externalListingId: true,
            externalSku: true,
            title: true,
            imageUrl: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
            unitCostSnapshot: true,
            extraCostSnapshot: true,
            itemNetAmount: true,
            itemTaxAmount: true,
            itemProfit: true,
          },
        },
      },
      orderBy: { orderCreatedAt: "asc" },
    });

    return rows.map((order) => ({
      id: order.id,
      userId: order.userId,
      originType: order.originType,
      connectionId: order.connectionId,
      marketplace: order.marketplace,
      catalogListingId: order.catalogListingId,
      externalListingId: order.externalListingId,
      status: order.status,
      orderCreatedAt: order.orderCreatedAt,
      grossTotal: toNumber(order.grossTotal),
      marketplaceNetAmount: toNumber(order.marketplaceNetAmount),
      netProfit: toNumber(order.netProfit),
      items: order.items.map((item) => ({
        id: item.id,
        sourceType: item.sourceType,
        internalProductId: item.internalProductId,
        supplierProductId: item.supplierProductId,
        externalListingId: item.externalListingId,
        externalSku: item.externalSku,
        title: item.title,
        imageUrl: item.imageUrl,
        quantity: item.quantity,
        unitPrice: toNumber(item.unitPrice),
        totalPrice: toNumber(item.totalPrice),
        unitCostSnapshot: toNumber(item.unitCostSnapshot),
        extraCostSnapshot: toNumber(item.extraCostSnapshot),
        itemNetAmount: toNumber(item.itemNetAmount),
        itemTaxAmount: toNumber(item.itemTaxAmount),
        itemProfit: toNumber(item.itemProfit),
      })),
    }));
  }

  async listUserConnections(
    userId: string
  ): Promise<AnalyticsConnectionSummaryDto[]> {
    const connections = await this.prisma.marketplaceConnection.findMany({
      where: { userId },
      select: {
        id: true,
        marketplace: true,
        storeName: true,
        customLabel: true,
      },
      orderBy: [{ marketplace: "asc" }, { storeName: "asc" }],
    });

    return connections.map((c) => {
      const label = c.customLabel?.trim() || c.storeName;
      return {
        id: c.id,
        marketplace: c.marketplace,
        storeName: c.storeName,
        customLabel: c.customLabel,
        displayLabel: `${CHANNEL_DISPLAY_LABEL[c.marketplace]} · ${label}`,
      };
    });
  }

  async createAuditLog(input: AnalyticsAuditInput): Promise<void> {
    await this.prisma.analyticsAuditLog.create({
      data: {
        userId: input.userId,
        eventType: input.eventType,
        ipAnonymized: input.ipAnonymized ?? null,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
