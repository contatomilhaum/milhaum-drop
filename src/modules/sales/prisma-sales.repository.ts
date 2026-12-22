import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import type { ManagementItemSource } from "@/modules/management/types";
import type { MarketplaceChannel } from "@/modules/marketplaces/types";
import { computeOrderFinancials } from "./calculations";
import { normalizeBrandKey, type BrandPixSeedEntry } from "./pix";
import type {
  CatalogProductForAbcZero,
  CreateSalesOrderInput,
  LinkableProductSnapshot,
  OrderEventualCostRecord,
  SalesAuditLogInput,
  SalesListingForManualSale,
  SalesOrderItemRecord,
  SalesOrderOrigin,
  SalesOrderRecord,
  SalesOrderStatus,
  SalesOrdersFilterParams,
  SalesRepository,
  SalesTaxSettingsDto,
  SupplierBrandPixKeyRecord,
  SupplierOrderRecord,
  SupplierOrderStatus,
  SupplierRecipientSummary,
  UserGuardProfile,
} from "./types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseRecipientSummary(
  raw: Prisma.JsonValue
): SupplierRecipientSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.recipientName !== "string" || !obj.recipientName) {
    return null;
  }
  return {
    recipientName: obj.recipientName,
    zipCode: typeof obj.zipCode === "string" ? obj.zipCode : "",
    street: typeof obj.street === "string" ? obj.street : "",
    number: typeof obj.number === "string" ? obj.number : "",
    complement: typeof obj.complement === "string" ? obj.complement : null,
    neighborhood: typeof obj.neighborhood === "string" ? obj.neighborhood : "",
    city: typeof obj.city === "string" ? obj.city : "",
    state: typeof obj.state === "string" ? obj.state : "",
  };
}

function mapSupplierOrder(row: {
  id: string;
  userId: string;
  salesOrderItemId: string;
  supplierProductId: string;
  supplierVariantId: string | null;
  supplierName: string;
  brand: string | null;
  variantSku: string;
  quantity: number;
  unitCostSnapshot: Prisma.Decimal;
  pixKey: string | null;
  pixPayload: string | null;
  pixAmount: Prisma.Decimal | null;
  shippingLabelUrl: string | null;
  paymentReceiptUrls: string[];
  sendViaWhatsapp: boolean;
  recipientSummary: Prisma.JsonValue;
  copyableSummary: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): SupplierOrderRecord {
  return {
    id: row.id,
    userId: row.userId,
    salesOrderItemId: row.salesOrderItemId,
    supplierProductId: row.supplierProductId,
    supplierVariantId: row.supplierVariantId,
    supplierName: row.supplierName,
    brand: row.brand,
    variantSku: row.variantSku,
    quantity: row.quantity,
    unitCostSnapshot: Number(row.unitCostSnapshot),
    pixKey: row.pixKey,
    pixPayload: row.pixPayload,
    pixAmount: row.pixAmount !== null ? Number(row.pixAmount) : null,
    shippingLabelUrl: row.shippingLabelUrl,
    paymentReceiptUrls: row.paymentReceiptUrls ?? [],
    sendViaWhatsapp: row.sendViaWhatsapp,
    recipientSummary: parseRecipientSummary(row.recipientSummary),
    copyableSummary: row.copyableSummary,
    status: row.status as SupplierOrderStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const ORDER_INCLUDE = {
  connection: {
    select: { customLabel: true, storeName: true },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
    include: { supplierOrder: true },
  },
  eventualCosts: {
    orderBy: { createdAt: "asc" as const },
  },
} satisfies Prisma.SalesOrderInclude;

type OrderWithRelations = Prisma.SalesOrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

function mapOrder(row: OrderWithRelations): SalesOrderRecord {
  const items: SalesOrderItemRecord[] = row.items.map((i) => ({
    id: i.id,
    salesOrderId: i.salesOrderId,
    sourceType: (i.sourceType as ManagementItemSource | null) ?? null,
    internalProductId: i.internalProductId,
    productVariantId: i.productVariantId,
    supplierProductId: i.supplierProductId,
    supplierVariantId: i.supplierVariantId,
    externalListingId: i.externalListingId,
    externalSku: i.externalSku,
    title: i.title,
    imageUrl: i.imageUrl,
    quantity: i.quantity,
    unitPrice: Number(i.unitPrice),
    totalPrice: Number(i.totalPrice),
    unitCostSnapshot: Number(i.unitCostSnapshot),
    extraCostSnapshot: Number(i.extraCostSnapshot),
    costLinked: i.costLinked,
    itemNetAmount: Number(i.itemNetAmount),
    itemTaxAmount: Number(i.itemTaxAmount),
    itemProfit: Number(i.itemProfit),
    itemMarginPct: Number(i.itemMarginPct),
    createdAt: i.createdAt,
    supplierOrder: i.supplierOrder ? mapSupplierOrder(i.supplierOrder) : null,
  }));

  const eventualCosts: OrderEventualCostRecord[] = row.eventualCosts.map(
    (c) => ({
      id: c.id,
      salesOrderId: c.salesOrderId,
      userId: c.userId,
      amount: Number(c.amount),
      description: c.description,
      createdAt: c.createdAt,
    })
  );

  return {
    id: row.id,
    userId: row.userId,
    originType: row.originType as SalesOrderOrigin,
    connectionId: row.connectionId,
    marketplace: (row.marketplace as MarketplaceChannel | null) ?? null,
    connectionLabel:
      row.connection?.customLabel ?? row.connection?.storeName ?? null,
    catalogListingId: row.catalogListingId,
    externalOrderId: row.externalOrderId,
    externalListingId: row.externalListingId,
    status: row.status as SalesOrderStatus,
    logisticType: row.logisticType,
    orderCreatedAt: row.orderCreatedAt,
    orderApprovedAt: row.orderApprovedAt,
    grossTotal: Number(row.grossTotal),
    marketplaceCommission: Number(row.marketplaceCommission),
    shippingFee: Number(row.shippingFee),
    marketplaceNetAmount: Number(row.marketplaceNetAmount),
    taxRatePct: Number(row.taxRatePct),
    taxAmount: Number(row.taxAmount),
    productCostTotal: Number(row.productCostTotal),
    extraCostTotal: Number(row.extraCostTotal),
    eventualCostTotal: Number(row.eventualCostTotal),
    netProfit: Number(row.netProfit),
    marginPct: Number(row.marginPct),
    isEstimated: row.isEstimated,
    syncedAt: row.syncedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    items,
    eventualCosts,
  };
}

export class PrismaSalesRepository implements SalesRepository {
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrisma();
  }

  private buildWhere(
    params: Pick<
      SalesOrdersFilterParams,
      "userId" | "from" | "to" | "origin" | "connectionId"
    > &
      Partial<
        Pick<
          SalesOrdersFilterParams,
          "q" | "status" | "logisticType" | "marginFilter"
        >
      >
  ): Prisma.SalesOrderWhereInput {
    const where: Prisma.SalesOrderWhereInput = {
      userId: params.userId,
    };

    if (params.from || params.to) {
      where.orderCreatedAt = {
        ...(params.from ? { gte: params.from } : {}),
        ...(params.to ? { lte: params.to } : {}),
      };
    }

    if (params.origin === "MANUAL") {
      where.originType = "MANUAL";
    } else if (params.origin !== "ALL") {
      where.marketplace = params.origin;
    }

    if (params.connectionId) {
      where.connectionId = params.connectionId;
    }

    if (params.status && params.status !== "ALL") {
      where.status = params.status;
    }

    if (params.logisticType) {
      where.logisticType = {
        equals: params.logisticType,
        mode: "insensitive",
      };
    }

    if (params.marginFilter === "POSITIVE") {
      where.netProfit = { gt: new Prisma.Decimal(0) };
    } else if (params.marginFilter === "NEGATIVE") {
      where.netProfit = { lte: new Prisma.Decimal(0) };
    }

    const q = params.q?.trim();
    if (q) {
      const orClauses: Prisma.SalesOrderWhereInput[] = [
        { externalOrderId: { contains: q, mode: "insensitive" } },
        { externalListingId: { contains: q, mode: "insensitive" } },
        {
          items: {
            some: {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { externalSku: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
      if (UUID_REGEX.test(q)) {
        orClauses.push({ id: q });
      }
      where.OR = orClauses;
    }

    return where;
  }

  async listOrders(
    params: SalesOrdersFilterParams
  ): Promise<{ items: SalesOrderRecord[]; total: number }> {
    const where = this.buildWhere(params);
    const skip = (params.page - 1) * params.pageSize;

    const [rows, total] = await Promise.all([
      this.prisma.salesOrder.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { orderCreatedAt: "desc" },
        skip,
        take: params.pageSize,
      }),
      this.prisma.salesOrder.count({ where }),
    ]);

    return { items: rows.map(mapOrder), total };
  }

  async listOrdersForAbc(params: {
    userId: string;
    from: Date | null;
    to: Date | null;
    origin: "ALL" | MarketplaceChannel | "MANUAL";
    connectionId: string | null;
  }): Promise<SalesOrderRecord[]> {
    const where = this.buildWhere(params);
    const rows = await this.prisma.salesOrder.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { orderCreatedAt: "desc" },
    });
    return rows.map(mapOrder);
  }

  async listCatalogProductsForAbcZero(
    userId: string
  ): Promise<CatalogProductForAbcZero[]> {
    const [ownProducts, savedDropItems] = await Promise.all([
      this.prisma.internalProduct.findMany({
        where: { userId, deletedAt: null },
        select: { id: true, internalSku: true, title: true, imageUrl: true },
      }),
      this.prisma.userSavedCatalogItem.findMany({
        where: { userId, supplierProduct: { active: true } },
        include: {
          supplierProduct: {
            select: {
              id: true,
              supplierSku: true,
              title: true,
              mainImageUrl: true,
            },
          },
        },
      }),
    ]);

    const result: CatalogProductForAbcZero[] = ownProducts.map((p) => ({
      productKey: `OWN:${p.id}`,
      sourceType: "OWN",
      productId: p.id,
      sku: p.internalSku,
      title: p.title,
      imageUrl: p.imageUrl,
    }));

    for (const saved of savedDropItems) {
      result.push({
        productKey: `DROP:${saved.supplierProduct.id}`,
        sourceType: "DROPSHIPPING",
        productId: saved.supplierProduct.id,
        sku: saved.supplierProduct.supplierSku,
        title: saved.supplierProduct.title,
        imageUrl: saved.supplierProduct.mainImageUrl,
      });
    }

    return result;
  }

  async findOrderById(
    orderId: string,
    userId: string
  ): Promise<SalesOrderRecord | null> {
    const row = await this.prisma.salesOrder.findFirst({
      where: { id: orderId, userId },
      include: ORDER_INCLUDE,
    });
    return row ? mapOrder(row) : null;
  }

  async findOrderByExternalKey(params: {
    userId: string;
    connectionId: string;
    externalOrderId: string;
  }): Promise<SalesOrderRecord | null> {
    const row = await this.prisma.salesOrder.findUnique({
      where: {
        userId_connectionId_externalOrderId: {
          userId: params.userId,
          connectionId: params.connectionId,
          externalOrderId: params.externalOrderId,
        },
      },
      include: ORDER_INCLUDE,
    });
    return row ? mapOrder(row) : null;
  }

  async createOrder(input: CreateSalesOrderInput): Promise<SalesOrderRecord> {
    const created = await this.prisma.salesOrder.create({
      data: {
        userId: input.userId,
        originType: input.originType,
        connectionId: input.connectionId,
        marketplace: input.marketplace,
        catalogListingId: input.catalogListingId,
        externalOrderId: input.externalOrderId,
        externalListingId: input.externalListingId,
        status: input.status,
        logisticType: input.logisticType,
        orderCreatedAt: input.orderCreatedAt,
        orderApprovedAt: input.orderApprovedAt,
        grossTotal: new Prisma.Decimal(input.grossTotal.toFixed(2)),
        marketplaceCommission: new Prisma.Decimal(
          input.marketplaceCommission.toFixed(2)
        ),
        shippingFee: new Prisma.Decimal(input.shippingFee.toFixed(2)),
        marketplaceNetAmount: new Prisma.Decimal(
          input.marketplaceNetAmount.toFixed(2)
        ),
        taxRatePct: new Prisma.Decimal(input.taxRatePct.toFixed(2)),
        taxAmount: new Prisma.Decimal(input.taxAmount.toFixed(2)),
        productCostTotal: new Prisma.Decimal(input.productCostTotal.toFixed(2)),
        extraCostTotal: new Prisma.Decimal(input.extraCostTotal.toFixed(2)),
        eventualCostTotal: new Prisma.Decimal(
          input.eventualCostTotal.toFixed(2)
        ),
        netProfit: new Prisma.Decimal(input.netProfit.toFixed(2)),
        marginPct: new Prisma.Decimal(input.marginPct.toFixed(2)),
        isEstimated: input.isEstimated,
        items: {
          create: input.items.map((item) => ({
            sourceType: item.sourceType,
            internalProductId: item.internalProductId,
            productVariantId: item.productVariantId,
            supplierProductId: item.supplierProductId,
            supplierVariantId: item.supplierVariantId,
            externalListingId: item.externalListingId,
            externalSku: item.externalSku,
            title: item.title,
            imageUrl: item.imageUrl,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(item.unitPrice.toFixed(2)),
            totalPrice: new Prisma.Decimal(item.totalPrice.toFixed(2)),
            unitCostSnapshot: new Prisma.Decimal(
              item.unitCostSnapshot.toFixed(2)
            ),
            extraCostSnapshot: new Prisma.Decimal(
              item.extraCostSnapshot.toFixed(2)
            ),
            costLinked: item.costLinked,
            itemNetAmount: new Prisma.Decimal(item.itemNetAmount.toFixed(2)),
            itemTaxAmount: new Prisma.Decimal(item.itemTaxAmount.toFixed(2)),
            itemProfit: new Prisma.Decimal(item.itemProfit.toFixed(2)),
            itemMarginPct: new Prisma.Decimal(item.itemMarginPct.toFixed(2)),
          })),
        },
      },
      include: ORDER_INCLUDE,
    });

    return mapOrder(created);
  }

  async updateOrderTotalsAndItems(params: {
    orderId: string;
    userId: string;
    taxRatePct: number;
    taxAmount: number;
    productCostTotal: number;
    extraCostTotal: number;
    eventualCostTotal: number;
    netProfit: number;
    marginPct: number;
    items: Array<{
      id: string;
      sourceType: ManagementItemSource | null;
      internalProductId: string | null;
      productVariantId: string | null;
      supplierProductId: string | null;
      supplierVariantId: string | null;
      externalSku: string | null;
      unitCostSnapshot: number;
      extraCostSnapshot: number;
      costLinked: boolean;
      itemTaxAmount: number;
      itemProfit: number;
      itemMarginPct: number;
    }>;
  }): Promise<SalesOrderRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      for (const patch of params.items) {
        await tx.salesOrderItem.update({
          where: { id: patch.id },
          data: {
            sourceType: patch.sourceType,
            internalProductId: patch.internalProductId,
            productVariantId: patch.productVariantId,
            supplierProductId: patch.supplierProductId,
            supplierVariantId: patch.supplierVariantId,
            externalSku: patch.externalSku,
            unitCostSnapshot: new Prisma.Decimal(
              patch.unitCostSnapshot.toFixed(2)
            ),
            extraCostSnapshot: new Prisma.Decimal(
              patch.extraCostSnapshot.toFixed(2)
            ),
            costLinked: patch.costLinked,
            itemTaxAmount: new Prisma.Decimal(patch.itemTaxAmount.toFixed(2)),
            itemProfit: new Prisma.Decimal(patch.itemProfit.toFixed(2)),
            itemMarginPct: new Prisma.Decimal(patch.itemMarginPct.toFixed(2)),
          },
        });
      }

      return tx.salesOrder.update({
        where: { id: params.orderId },
        data: {
          taxRatePct: new Prisma.Decimal(params.taxRatePct.toFixed(2)),
          taxAmount: new Prisma.Decimal(params.taxAmount.toFixed(2)),
          productCostTotal: new Prisma.Decimal(
            params.productCostTotal.toFixed(2)
          ),
          extraCostTotal: new Prisma.Decimal(params.extraCostTotal.toFixed(2)),
          eventualCostTotal: new Prisma.Decimal(
            params.eventualCostTotal.toFixed(2)
          ),
          netProfit: new Prisma.Decimal(params.netProfit.toFixed(2)),
          marginPct: new Prisma.Decimal(params.marginPct.toFixed(2)),
        },
        include: ORDER_INCLUDE,
      });
    });

    return mapOrder(updated);
  }

  async addEventualCost(params: {
    orderId: string;
    userId: string;
    amount: number;
    description: string | null;
    nextTotals: {
      extraCostTotal: number;
      eventualCostTotal: number;
      netProfit: number;
      marginPct: number;
    };
  }): Promise<SalesOrderRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.orderEventualCost.create({
        data: {
          salesOrderId: params.orderId,
          userId: params.userId,
          amount: new Prisma.Decimal(params.amount.toFixed(2)),
          description: params.description,
        },
      });

      const current = await tx.salesOrder.findUniqueOrThrow({
        where: { id: params.orderId },
        include: { items: { orderBy: { createdAt: "asc" } } },
      });

      const recomputed = computeOrderFinancials({
        grossTotal: Number(current.grossTotal),
        marketplaceNetAmount: Number(current.marketplaceNetAmount),
        taxRatePct: Number(current.taxRatePct),
        eventualCostTotal: params.nextTotals.eventualCostTotal,
        items: current.items.map((i) => ({
          totalPrice: Number(i.totalPrice),
          quantity: i.quantity,
          unitCostSnapshot: Number(i.unitCostSnapshot),
          extraCostSnapshot: Number(i.extraCostSnapshot),
        })),
      });

      for (let idx = 0; idx < current.items.length; idx += 1) {
        const comp = recomputed.items[idx];
        await tx.salesOrderItem.update({
          where: { id: current.items[idx].id },
          data: {
            itemTaxAmount: new Prisma.Decimal(comp.itemTaxAmount.toFixed(2)),
            itemProfit: new Prisma.Decimal(comp.itemProfit.toFixed(2)),
            itemMarginPct: new Prisma.Decimal(comp.itemMarginPct.toFixed(2)),
          },
        });
      }

      return tx.salesOrder.update({
        where: { id: params.orderId },
        data: {
          extraCostTotal: new Prisma.Decimal(
            recomputed.extraCostTotal.toFixed(2)
          ),
          eventualCostTotal: new Prisma.Decimal(
            recomputed.eventualCostTotal.toFixed(2)
          ),
          netProfit: new Prisma.Decimal(recomputed.netProfit.toFixed(2)),
          marginPct: new Prisma.Decimal(recomputed.marginPct.toFixed(2)),
        },
        include: ORDER_INCLUDE,
      });
    });

    return mapOrder(updated);
  }

  async removeEventualCost(params: {
    orderId: string;
    costId: string;
    userId: string;
    recompute: (remainingEventualSum: number) => {
      extraCostTotal: number;
      eventualCostTotal: number;
      netProfit: number;
      marginPct: number;
    };
  }): Promise<SalesOrderRecord | null> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const deleted = await tx.orderEventualCost.deleteMany({
        where: {
          id: params.costId,
          salesOrderId: params.orderId,
          userId: params.userId,
        },
      });
      if (deleted.count === 0) return null;

      const remaining = await tx.orderEventualCost.findMany({
        where: { salesOrderId: params.orderId },
      });
      const remainingSum = remaining.reduce(
        (acc, c) => acc + Number(c.amount),
        0
      );
      const next = params.recompute(remainingSum);

      const current = await tx.salesOrder.findUniqueOrThrow({
        where: { id: params.orderId },
        include: { items: { orderBy: { createdAt: "asc" } } },
      });

      const recomputed = computeOrderFinancials({
        grossTotal: Number(current.grossTotal),
        marketplaceNetAmount: Number(current.marketplaceNetAmount),
        taxRatePct: Number(current.taxRatePct),
        eventualCostTotal: next.eventualCostTotal,
        items: current.items.map((i) => ({
          totalPrice: Number(i.totalPrice),
          quantity: i.quantity,
          unitCostSnapshot: Number(i.unitCostSnapshot),
          extraCostSnapshot: Number(i.extraCostSnapshot),
        })),
      });

      for (let idx = 0; idx < current.items.length; idx += 1) {
        const comp = recomputed.items[idx];
        await tx.salesOrderItem.update({
          where: { id: current.items[idx].id },
          data: {
            itemTaxAmount: new Prisma.Decimal(comp.itemTaxAmount.toFixed(2)),
            itemProfit: new Prisma.Decimal(comp.itemProfit.toFixed(2)),
            itemMarginPct: new Prisma.Decimal(comp.itemMarginPct.toFixed(2)),
          },
        });
      }

      return tx.salesOrder.update({
        where: { id: params.orderId },
        data: {
          extraCostTotal: new Prisma.Decimal(
            recomputed.extraCostTotal.toFixed(2)
          ),
          eventualCostTotal: new Prisma.Decimal(
            recomputed.eventualCostTotal.toFixed(2)
          ),
          netProfit: new Prisma.Decimal(recomputed.netProfit.toFixed(2)),
          marginPct: new Prisma.Decimal(recomputed.marginPct.toFixed(2)),
        },
        include: ORDER_INCLUDE,
      });
    });

    return updated ? mapOrder(updated) : null;
  }

  async getTaxSettings(userId: string): Promise<SalesTaxSettingsDto> {
    const [settings, connections, overrides] = await Promise.all([
      this.prisma.salesUserSettings.findUnique({ where: { userId } }),
      this.prisma.marketplaceConnection.findMany({
        where: { userId, status: { not: "DISCONNECTED" } },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.salesConnectionTaxOverride.findMany({ where: { userId } }),
    ]);

    const overrideMap = new Map(
      overrides.map((o) => [o.connectionId, Number(o.taxRatePct)])
    );

    return {
      defaultTaxRatePct: settings ? Number(settings.defaultTaxRatePct) : 0,
      connectionOverrides: connections.map((c) => ({
        connectionId: c.id,
        marketplace: c.marketplace as MarketplaceChannel,
        label: c.customLabel ?? c.storeName,
        taxRatePct: overrideMap.get(c.id) ?? null,
      })),
    };
  }

  async resolveEffectiveTaxRate(params: {
    userId: string;
    connectionId: string | null;
  }): Promise<number> {
    if (params.connectionId) {
      const override = await this.prisma.salesConnectionTaxOverride.findFirst({
        where: { connectionId: params.connectionId, userId: params.userId },
      });
      if (override) {
        return Number(override.taxRatePct);
      }
    }
    const settings = await this.prisma.salesUserSettings.findUnique({
      where: { userId: params.userId },
    });
    return settings ? Number(settings.defaultTaxRatePct) : 0;
  }

  async saveTaxSettings(params: {
    userId: string;
    defaultTaxRatePct: number;
    connectionOverrides: Array<{
      connectionId: string;
      taxRatePct: number | null;
    }>;
  }): Promise<SalesTaxSettingsDto> {
    await this.prisma.$transaction(async (tx) => {
      await tx.salesUserSettings.upsert({
        where: { userId: params.userId },
        create: {
          userId: params.userId,
          defaultTaxRatePct: new Prisma.Decimal(
            params.defaultTaxRatePct.toFixed(2)
          ),
        },
        update: {
          defaultTaxRatePct: new Prisma.Decimal(
            params.defaultTaxRatePct.toFixed(2)
          ),
        },
      });

      for (const item of params.connectionOverrides) {
        const conn = await tx.marketplaceConnection.findFirst({
          where: { id: item.connectionId, userId: params.userId },
        });
        if (!conn) {
          throw new Error("CONNECTION_NOT_FOUND");
        }
        if (item.taxRatePct === null) {
          await tx.salesConnectionTaxOverride.deleteMany({
            where: { connectionId: item.connectionId, userId: params.userId },
          });
        } else {
          await tx.salesConnectionTaxOverride.upsert({
            where: { connectionId: item.connectionId },
            create: {
              connectionId: item.connectionId,
              userId: params.userId,
              taxRatePct: new Prisma.Decimal(item.taxRatePct.toFixed(2)),
            },
            update: {
              taxRatePct: new Prisma.Decimal(item.taxRatePct.toFixed(2)),
            },
          });
        }
      }
    });

    return this.getTaxSettings(params.userId);
  }

  async listUserConnections(userId: string) {
    const rows = await this.prisma.marketplaceConnection.findMany({
      where: { userId, status: { not: "DISCONNECTED" } },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((c) => ({
      id: c.id,
      marketplace: c.marketplace as MarketplaceChannel,
      label: c.customLabel ?? c.storeName,
    }));
  }

  async findListingForManualSale(params: {
    listingId: string;
    userId: string;
  }): Promise<SalesListingForManualSale | null> {
    const listing = await this.prisma.catalogListing.findFirst({
      where: {
        id: params.listingId,
        userId: params.userId,
        deletedAt: null,
      },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            internalProduct: true,
            productVariant: true,
            dropshippingProduct: true,
            supplierVariant: true,
          },
        },
      },
    });

    if (!listing) return null;

    return {
      id: listing.id,
      userId: listing.userId,
      title: listing.title,
      status: listing.status,
      isKit: listing.isKit,
      deletedAt: listing.deletedAt,
      items: listing.items.map((item) => {
        if (item.sourceType === "OWN") {
          const prod = item.internalProduct;
          const variant = item.productVariant;
          const unitCost =
            variant?.costPrice !== null && variant?.costPrice !== undefined
              ? Number(variant.costPrice)
              : prod
                ? Number(prod.costPrice)
                : 0;
          const extraCost =
            variant?.extraCost !== null && variant?.extraCost !== undefined
              ? Number(variant.extraCost)
              : prod
                ? Number(prod.extraCost)
                : 0;
          return {
            id: item.id,
            sourceType: "OWN",
            internalProductId: item.internalProductId,
            productVariantId: item.productVariantId,
            dropshippingProductId: null,
            supplierVariantId: null,
            quantity: item.quantity,
            salePrice: item.salePrice ? Number(item.salePrice) : null,
            title: variant
              ? `${prod?.title ?? listing.title} (${variant.label})`
              : (prod?.title ?? listing.title),
            sku: variant?.variantSku ?? prod?.internalSku ?? null,
            imageUrl: variant?.imageUrl ?? prod?.imageUrl ?? listing.imageUrl,
            unitCost,
            extraCost,
          };
        }

        const supProd = item.dropshippingProduct;
        const supVar = item.supplierVariant;
        const unitCost = supVar
          ? Number(supVar.costPrice)
          : supProd
            ? Number(supProd.baseCostPrice)
            : 0;
        return {
          id: item.id,
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: item.dropshippingProductId,
          supplierVariantId: item.supplierVariantId,
          quantity: item.quantity,
          salePrice: item.salePrice ? Number(item.salePrice) : null,
          title: supVar
            ? `${supProd?.title ?? listing.title} (${supVar.variantName})`
            : (supProd?.title ?? listing.title),
          sku: supVar?.variantSku ?? supProd?.supplierSku ?? null,
          imageUrl:
            supProd?.mainImageUrl ??
            supProd?.imageUrls[0] ??
            listing.imageUrl ??
            null,
          unitCost,
          extraCost: 0,
        };
      }),
    };
  }

  async findLinkableProduct(params: {
    userId: string;
    sourceType: ManagementItemSource;
    productId: string;
    variantId: string | null;
  }): Promise<LinkableProductSnapshot | null> {
    if (params.sourceType === "OWN") {
      const product = await this.prisma.internalProduct.findFirst({
        where: { id: params.productId, userId: params.userId, deletedAt: null },
        include: { variants: { where: { deletedAt: null } } },
      });
      if (!product) return null;
      const variant = params.variantId
        ? product.variants.find((v) => v.id === params.variantId) ?? null
        : null;
      return {
        sourceType: "OWN",
        internalProductId: product.id,
        productVariantId: variant?.id ?? null,
        supplierProductId: null,
        supplierVariantId: null,
        sku: variant?.variantSku ?? product.internalSku,
        title: variant ? `${product.title} (${variant.label})` : product.title,
        imageUrl: variant?.imageUrl ?? product.imageUrl,
        unitCost:
          variant?.costPrice !== null && variant?.costPrice !== undefined
            ? Number(variant.costPrice)
            : Number(product.costPrice),
        extraCost:
          variant?.extraCost !== null && variant?.extraCost !== undefined
            ? Number(variant.extraCost)
            : Number(product.extraCost),
      };
    }

    const sup = await this.prisma.supplierProduct.findFirst({
      where: { id: params.productId, active: true },
      include: { variants: true },
    });
    if (!sup) return null;
    const supVar = params.variantId
      ? sup.variants.find((v) => v.id === params.variantId) ?? null
      : null;

    return {
      sourceType: "DROPSHIPPING",
      internalProductId: null,
      productVariantId: null,
      supplierProductId: sup.id,
      supplierVariantId: supVar?.id ?? null,
      supplierName: sup.supplierName,
      brand: sup.brand,
      sku: supVar?.variantSku ?? sup.supplierSku,
      title: supVar ? `${sup.title} (${supVar.variantName})` : sup.title,
      imageUrl: sup.mainImageUrl ?? sup.imageUrls[0] ?? null,
      unitCost: supVar ? Number(supVar.costPrice) : Number(sup.baseCostPrice),
      extraCost: 0,
    };
  }

  async findUserGuardProfile(userId: string): Promise<UserGuardProfile | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        accessTier: true,
        profileCompleted: true,
        cpf: true,
      },
    });
    if (!user) return null;
    return {
      id: user.id,
      accessTier: user.accessTier,
      profileCompleted: user.profileCompleted,
      cpf: user.cpf,
    };
  }

  async findSupplierOrderByOrderItemId(
    salesOrderItemId: string
  ): Promise<SupplierOrderRecord | null> {
    const row = await this.prisma.supplierOrder.findUnique({
      where: { salesOrderItemId },
    });
    return row ? mapSupplierOrder(row) : null;
  }

  async findSupplierOrderById(
    supplierOrderId: string,
    userId: string
  ): Promise<SupplierOrderRecord | null> {
    const row = await this.prisma.supplierOrder.findFirst({
      where: { id: supplierOrderId, userId },
    });
    return row ? mapSupplierOrder(row) : null;
  }

  async createSupplierOrder(params: {
    userId: string;
    salesOrderItemId: string;
    supplierProductId: string;
    supplierVariantId: string | null;
    supplierName: string;
    brand: string | null;
    variantSku: string;
    quantity: number;
    unitCostSnapshot: number;
    pixKey: string | null;
    pixPayload: string | null;
    pixAmount: number | null;
    shippingLabelUrl: string | null;
    paymentReceiptUrls: string[];
    sendViaWhatsapp: boolean;
    recipientSummary: SupplierRecipientSummary | null;
    copyableSummary: string;
  }): Promise<SupplierOrderRecord> {
    const created = await this.prisma.supplierOrder.create({
      data: {
        userId: params.userId,
        salesOrderItemId: params.salesOrderItemId,
        supplierProductId: params.supplierProductId,
        supplierVariantId: params.supplierVariantId,
        supplierName: params.supplierName,
        brand: params.brand,
        variantSku: params.variantSku,
        quantity: params.quantity,
        unitCostSnapshot: new Prisma.Decimal(params.unitCostSnapshot.toFixed(2)),
        pixKey: params.pixKey,
        pixPayload: params.pixPayload,
        pixAmount:
          params.pixAmount !== null
            ? new Prisma.Decimal(params.pixAmount.toFixed(2))
            : null,
        shippingLabelUrl: params.shippingLabelUrl,
        paymentReceiptUrls: params.paymentReceiptUrls,
        sendViaWhatsapp: params.sendViaWhatsapp,
        recipientSummary: (params.recipientSummary ??
          {}) as unknown as Prisma.InputJsonValue,
        copyableSummary: params.copyableSummary,
        status: "CREATED",
      },
    });
    return mapSupplierOrder(created);
  }

  async updateSupplierOrderDocuments(params: {
    supplierOrderId: string;
    userId: string;
    shippingLabelUrl?: string | null;
    paymentReceiptUrls?: string[];
    sendViaWhatsapp?: boolean;
  }): Promise<SupplierOrderRecord | null> {
    const existing = await this.prisma.supplierOrder.findFirst({
      where: { id: params.supplierOrderId, userId: params.userId },
    });
    if (!existing) return null;

    const updated = await this.prisma.supplierOrder.update({
      where: { id: existing.id },
      data: {
        ...(params.shippingLabelUrl !== undefined
          ? { shippingLabelUrl: params.shippingLabelUrl }
          : {}),
        ...(params.paymentReceiptUrls !== undefined
          ? { paymentReceiptUrls: params.paymentReceiptUrls }
          : {}),
        ...(params.sendViaWhatsapp !== undefined
          ? { sendViaWhatsapp: params.sendViaWhatsapp }
          : {}),
      },
    });
    return mapSupplierOrder(updated);
  }

  async findBrandPixKeyByBrand(
    brand: string | null | undefined
  ): Promise<SupplierBrandPixKeyRecord | null> {
    const key = normalizeBrandKey(brand);
    if (!key) return null;
    const row = await this.prisma.supplierBrandPixKey.findFirst({
      where: { brandKey: key, active: true },
    });
    if (!row) return null;
    return {
      id: row.id,
      brandKey: row.brandKey,
      brandName: row.brandName,
      pixKey: row.pixKey,
      merchantName: row.merchantName,
      merchantCity: row.merchantCity,
      active: row.active,
    };
  }

  async ensureBrandPixKeysSeeded(entries: BrandPixSeedEntry[]): Promise<void> {
    for (const entry of entries) {
      await this.prisma.supplierBrandPixKey.upsert({
        where: { brandKey: entry.brandKey },
        create: {
          brandKey: entry.brandKey,
          brandName: entry.brandName,
          pixKey: entry.pixKey,
          merchantName: entry.merchantName,
          merchantCity: entry.merchantCity,
          active: true,
        },
        update: {},
      });
    }
  }

  async createAuditLog(entry: SalesAuditLogInput): Promise<void> {
    await this.prisma.salesAuditLog.create({
      data: {
        userId: entry.userId ?? null,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        eventType: entry.eventType,
        ipAnonymized: entry.ipAnonymized ?? null,
        metadata: entry.metadata
          ? (entry.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }
}
