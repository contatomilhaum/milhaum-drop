import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/http/error-response";
import { SalesAuditService } from "./audit.service";
import {
  allocateCentsProportionally,
  classifyMarginBadge,
  computeAbcCurve,
  computeOrderFinancials,
  fromCents,
  resolvePeriodRange,
  roundMoney,
  toCents,
} from "./calculations";
import {
  SALES_ORDERS_PAGE_SIZE,
  abcCurveQuerySchema,
  eventualCostInputSchema,
  linkOrderItemSchema,
  manualSaleInputSchema,
  salesOrdersQuerySchema,
  syncOrdersRequestSchema,
  taxSettingsUpdateSchema,
  type AbcCurveResultDto,
  type ExternalSyncedOrderPayload,
  type MarketplaceOrderSyncPort,
  type PublicSalesOrderDto,
  type SalesOrderRecord,
  type SalesOrdersPageDto,
  type SalesRepository,
  type SalesTaxSettingsDto,
} from "./types";

const MARKETPLACE_LABELS: Record<string, string> = {
  MERCADO_LIVRE: "Mercado Livre",
  SHOPEE: "Shopee",
  TIKTOK_SHOP: "TikTok Shop",
};

export class NoopMarketplaceOrderSyncPort implements MarketplaceOrderSyncPort {
  async fetchRecentOrdersForUser(): Promise<{
    orders: ExternalSyncedOrderPayload[];
    warnings: string[];
  }> {
    return { orders: [], warnings: [] };
  }
}

export class SalesService {
  constructor(
    private readonly repo: SalesRepository,
    private readonly audit: SalesAuditService,
    private readonly syncPort: MarketplaceOrderSyncPort = new NoopMarketplaceOrderSyncPort()
  ) {}

  toPublicOrderDto(record: SalesOrderRecord): PublicSalesOrderDto {
    const originLabel =
      record.originType === "MANUAL"
        ? "Venda Manual"
        : record.connectionLabel ??
          (record.marketplace
            ? MARKETPLACE_LABELS[record.marketplace] ?? record.marketplace
            : "Marketplace");

    return {
      id: record.id,
      originType: record.originType,
      connectionId: record.connectionId,
      marketplace: record.marketplace,
      originLabel,
      catalogListingId: record.catalogListingId,
      externalOrderId: record.externalOrderId,
      externalListingId: record.externalListingId,
      status: record.status,
      logisticType: record.logisticType,
      orderCreatedAt: record.orderCreatedAt.toISOString(),
      orderApprovedAt: record.orderApprovedAt
        ? record.orderApprovedAt.toISOString()
        : null,
      grossTotal: record.grossTotal,
      marketplaceCommission: record.marketplaceCommission,
      shippingFee: record.shippingFee,
      marketplaceNetAmount: record.marketplaceNetAmount,
      taxRatePct: record.taxRatePct,
      taxAmount: record.taxAmount,
      productCostTotal: record.productCostTotal,
      extraCostTotal: record.extraCostTotal,
      eventualCostTotal: record.eventualCostTotal,
      netProfit: record.netProfit,
      marginPct: record.marginPct,
      marginBadge: classifyMarginBadge(record.marginPct),
      isEstimated: record.isEstimated,
      syncedAt: record.syncedAt.toISOString(),
      items: record.items.map((item) => ({
        id: item.id,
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
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
        unitCostSnapshot: item.unitCostSnapshot,
        extraCostSnapshot: item.extraCostSnapshot,
        costLinked: item.costLinked,
        itemNetAmount: item.itemNetAmount,
        itemTaxAmount: item.itemTaxAmount,
        itemProfit: item.itemProfit,
        itemMarginPct: item.itemMarginPct,
        marginBadge: classifyMarginBadge(item.itemMarginPct),
        supplierOrder: item.supplierOrder
          ? {
              id: item.supplierOrder.id,
              salesOrderItemId: item.supplierOrder.salesOrderItemId,
              supplierProductId: item.supplierOrder.supplierProductId,
              supplierVariantId: item.supplierOrder.supplierVariantId,
              supplierName: item.supplierOrder.supplierName,
              brand: item.supplierOrder.brand,
              variantSku: item.supplierOrder.variantSku,
              quantity: item.supplierOrder.quantity,
              unitCostSnapshot: item.supplierOrder.unitCostSnapshot,
              pixKey: item.supplierOrder.pixKey,
              pixPayload: item.supplierOrder.pixPayload,
              pixAmount: item.supplierOrder.pixAmount,
              shippingLabelUrl: item.supplierOrder.shippingLabelUrl,
              paymentReceiptUrls: item.supplierOrder.paymentReceiptUrls,
              sendViaWhatsapp: item.supplierOrder.sendViaWhatsapp,
              recipientSummary: item.supplierOrder.recipientSummary,
              copyableSummary: item.supplierOrder.copyableSummary,
              status: item.supplierOrder.status,
              createdAt: item.supplierOrder.createdAt.toISOString(),
            }
          : null,
      })),
      eventualCosts: record.eventualCosts.map((c) => ({
        id: c.id,
        amount: c.amount,
        description: c.description,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async listOrders(
    userId: string,
    rawQuery: unknown
  ): Promise<SalesOrdersPageDto> {
    const parsed = salesOrdersQuerySchema.parse(rawQuery ?? {});
    const { from, to } = resolvePeriodRange({
      period: parsed.period,
      from: parsed.from,
      to: parsed.to,
    });

    const [{ items, total }, connections] = await Promise.all([
      this.repo.listOrders({
        userId,
        from,
        to,
        origin: parsed.origin,
        connectionId: parsed.connectionId ?? null,
        q: parsed.q,
        status: parsed.status,
        logisticType: parsed.logisticType,
        marginFilter: parsed.marginFilter,
        page: parsed.page,
        pageSize: SALES_ORDERS_PAGE_SIZE,
      }),
      this.repo.listUserConnections(userId),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / SALES_ORDERS_PAGE_SIZE));
    return {
      items: items.map((item) => this.toPublicOrderDto(item)),
      total,
      page: Math.min(parsed.page, totalPages),
      pageSize: SALES_ORDERS_PAGE_SIZE,
      totalPages,
      connections,
      lastSyncWarning: null,
    };
  }

  async createManualSaleFromListing(
    userId: string,
    listingId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicSalesOrderDto> {
    const parsed = manualSaleInputSchema.parse(rawInput);
    const listing = await this.repo.findListingForManualSale({
      listingId,
      userId,
    });

    if (!listing) {
      throw new AppError({
        status: 404,
        code: "LISTING_NOT_FOUND",
        message: "Anúncio não encontrado.",
      });
    }

    if (listing.status !== "NOT_CONNECTED") {
      throw new AppError({
        status: 409,
        code: "LISTING_CONNECTED_MANUAL_SALE_FORBIDDEN",
        message:
          "Vendas manuais só podem ser registradas para anúncios com status Não conectado.",
      });
    }

    if (listing.items.length === 0) {
      throw new AppError({
        status: 400,
        code: "LISTING_WITHOUT_ITEMS",
        message: "O anúncio não possui produtos vinculados para venda manual.",
      });
    }

    const isMultiVariantNonKit = !listing.isKit && listing.items.length > 1;
    let soldEntries: Array<{
      item: (typeof listing.items)[number];
      quantity: number;
    }> = [];

    if (isMultiVariantNonKit) {
      if (!parsed.selectedItems || parsed.selectedItems.length === 0) {
        throw new AppError({
          status: 400,
          code: "VARIATION_SELECTION_REQUIRED",
          message:
            "Selecione pelo menos uma variação vendida e informe a quantidade.",
        });
      }

      for (const sel of parsed.selectedItems) {
        const match = listing.items.find((li) => {
          if (sel.listingItemId && li.id) {
            return li.id === sel.listingItemId;
          }
          if (sel.productVariantId) {
            return li.productVariantId === sel.productVariantId;
          }
          if (sel.supplierVariantId) {
            return li.supplierVariantId === sel.supplierVariantId;
          }
          return false;
        });

        if (!match) {
          throw new AppError({
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Variação selecionada não pertence a este anúncio.",
          });
        }

        soldEntries.push({
          item: match,
          quantity: Math.max(1, sel.quantity),
        });
      }
    } else if (listing.isKit) {
      const kitQty = Math.max(
        1,
        parsed.quantity ?? parsed.selectedItems?.[0]?.quantity ?? 1
      );
      soldEntries = listing.items.map((item) => ({
        item,
        quantity: Math.max(1, item.quantity) * kitQty,
      }));
    } else {
      const singleQty = Math.max(
        1,
        parsed.quantity ??
          parsed.selectedItems?.[0]?.quantity ??
          listing.items[0].quantity
      );
      soldEntries = [{ item: listing.items[0], quantity: singleQty }];
    }

    const grossCents = toCents(parsed.grossSaleAmount);
    const grossTotal = fromCents(grossCents);
    const taxRatePct = await this.repo.resolveEffectiveTaxRate({
      userId,
      connectionId: null,
    });

    const weights = soldEntries.map(({ item, quantity }) => {
      if (item.salePrice !== null && item.salePrice > 0) {
        return toCents(item.salePrice) * quantity;
      }
      const fallbackCost = Math.max(
        1,
        toCents(item.unitCost + item.extraCost) * quantity
      );
      return fallbackCost;
    });

    const allocatedItemTotalsCents = allocateCentsProportionally(
      grossCents,
      weights
    );

    const calcItems = soldEntries.map(({ item, quantity }, idx) => {
      const totalCents = allocatedItemTotalsCents[idx] ?? 0;
      return {
        totalPrice: fromCents(totalCents),
        quantity,
        unitPrice: fromCents(Math.round(totalCents / quantity)),
        unitCostSnapshot: roundMoney(item.unitCost),
        extraCostSnapshot: roundMoney(item.extraCost),
      };
    });

    const financials = computeOrderFinancials({
      grossTotal,
      marketplaceNetAmount: grossTotal,
      taxRatePct,
      eventualCostTotal: 0,
      items: calcItems,
    });

    const now = new Date();
    const externalOrderId = `MANUAL-${randomUUID()}`;
    const created = await this.repo.createOrder({
      userId,
      originType: "MANUAL",
      connectionId: null,
      marketplace: null,
      catalogListingId: listing.id,
      externalOrderId,
      externalListingId: listing.id,
      status: "PAID",
      logisticType: "Venda Manual",
      orderCreatedAt: now,
      orderApprovedAt: now,
      grossTotal,
      marketplaceCommission: 0,
      shippingFee: 0,
      marketplaceNetAmount: grossTotal,
      taxRatePct,
      taxAmount: financials.taxAmount,
      productCostTotal: financials.productCostTotal,
      extraCostTotal: financials.extraCostTotal,
      eventualCostTotal: 0,
      netProfit: financials.netProfit,
      marginPct: financials.marginPct,
      isEstimated: false,
      items: soldEntries.map(({ item }, idx) => ({
        sourceType: item.sourceType,
        internalProductId: item.internalProductId,
        productVariantId: item.productVariantId,
        supplierProductId: item.dropshippingProductId,
        supplierVariantId: item.supplierVariantId,
        externalListingId: listing.id,
        externalSku: item.sku,
        title: item.title,
        imageUrl: item.imageUrl,
        quantity: calcItems[idx].quantity,
        unitPrice: calcItems[idx].unitPrice,
        totalPrice: calcItems[idx].totalPrice,
        unitCostSnapshot: calcItems[idx].unitCostSnapshot,
        extraCostSnapshot: calcItems[idx].extraCostSnapshot,
        costLinked: true,
        itemNetAmount: financials.items[idx].itemNetAmount,
        itemTaxAmount: financials.items[idx].itemTaxAmount,
        itemProfit: financials.items[idx].itemProfit,
        itemMarginPct: financials.items[idx].itemMarginPct,
      })),
    });

    await this.audit.log({
      userId,
      entityType: "SALES_ORDER",
      entityId: created.id,
      eventType: "MANUAL_SALE_CREATED",
      ipAddress,
      metadata: {
        listingId: listing.id,
        grossTotal,
        netProfit: financials.netProfit,
      },
    });

    return this.toPublicOrderDto(created);
  }

  async addEventualCost(
    userId: string,
    orderId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicSalesOrderDto> {
    const parsed = eventualCostInputSchema.parse(rawInput);
    const existing = await this.repo.findOrderById(orderId, userId);
    if (!existing) {
      throw new AppError({
        status: 404,
        code: "ORDER_NOT_FOUND",
        message: "Pedido não encontrado.",
      });
    }

    const nextEventualCents =
      toCents(existing.eventualCostTotal) + toCents(parsed.amount);
    const recomputed = computeOrderFinancials({
      grossTotal: existing.grossTotal,
      marketplaceNetAmount: existing.marketplaceNetAmount,
      taxRatePct: existing.taxRatePct,
      eventualCostTotal: fromCents(nextEventualCents),
      items: existing.items,
    });

    const updated = await this.repo.addEventualCost({
      orderId,
      userId,
      amount: roundMoney(parsed.amount),
      description: parsed.description ?? null,
      nextTotals: {
        extraCostTotal: recomputed.extraCostTotal,
        eventualCostTotal: recomputed.eventualCostTotal,
        netProfit: recomputed.netProfit,
        marginPct: recomputed.marginPct,
      },
    });

    await this.audit.log({
      userId,
      entityType: "SALES_ORDER",
      entityId: orderId,
      eventType: "EVENTUAL_COST_ADDED",
      ipAddress,
      metadata: {
        amount: roundMoney(parsed.amount),
        description: parsed.description ?? null,
      },
    });

    return this.toPublicOrderDto(updated);
  }

  async removeEventualCost(
    userId: string,
    orderId: string,
    costId: string,
    ipAddress: string | null | undefined
  ): Promise<PublicSalesOrderDto> {
    const existing = await this.repo.findOrderById(orderId, userId);
    if (!existing) {
      throw new AppError({
        status: 404,
        code: "ORDER_NOT_FOUND",
        message: "Pedido não encontrado.",
      });
    }

    const updated = await this.repo.removeEventualCost({
      orderId,
      costId,
      userId,
      recompute: (remainingSum) => {
        const comp = computeOrderFinancials({
          grossTotal: existing.grossTotal,
          marketplaceNetAmount: existing.marketplaceNetAmount,
          taxRatePct: existing.taxRatePct,
          eventualCostTotal: roundMoney(remainingSum),
          items: existing.items,
        });
        return {
          extraCostTotal: comp.extraCostTotal,
          eventualCostTotal: comp.eventualCostTotal,
          netProfit: comp.netProfit,
          marginPct: comp.marginPct,
        };
      },
    });

    if (!updated) {
      throw new AppError({
        status: 404,
        code: "EVENTUAL_COST_NOT_FOUND",
        message: "Custo eventual não encontrado.",
      });
    }

    await this.audit.log({
      userId,
      entityType: "SALES_ORDER",
      entityId: orderId,
      eventType: "EVENTUAL_COST_REMOVED",
      ipAddress,
      metadata: { costId },
    });

    return this.toPublicOrderDto(updated);
  }

  async linkOrderItemToProduct(
    userId: string,
    orderId: string,
    itemId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicSalesOrderDto> {
    const parsed = linkOrderItemSchema.parse(rawInput);
    const existing = await this.repo.findOrderById(orderId, userId);
    if (!existing) {
      throw new AppError({
        status: 404,
        code: "ORDER_NOT_FOUND",
        message: "Pedido não encontrado.",
      });
    }

    const targetIdx = existing.items.findIndex((i) => i.id === itemId);
    if (targetIdx < 0) {
      throw new AppError({
        status: 404,
        code: "ORDER_ITEM_NOT_FOUND",
        message: "Item do pedido não encontrado.",
      });
    }

    const product = await this.repo.findLinkableProduct({
      userId,
      sourceType: parsed.sourceType,
      productId: parsed.productId,
      variantId: parsed.variantId ?? null,
    });

    if (!product) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto não encontrado para associação.",
      });
    }

    const nextItems = existing.items.map((item, idx) =>
      idx === targetIdx
        ? {
            ...item,
            sourceType: product.sourceType,
            internalProductId: product.internalProductId,
            productVariantId: product.productVariantId,
            supplierProductId: product.supplierProductId,
            supplierVariantId: product.supplierVariantId,
            externalSku: item.externalSku ?? product.sku,
            unitCostSnapshot: product.unitCost,
            extraCostSnapshot: product.extraCost,
            costLinked: true,
          }
        : item
    );

    const recomputed = computeOrderFinancials({
      grossTotal: existing.grossTotal,
      marketplaceNetAmount: existing.marketplaceNetAmount,
      taxRatePct: existing.taxRatePct,
      eventualCostTotal: existing.eventualCostTotal,
      items: nextItems,
    });

    const updated = await this.repo.updateOrderTotalsAndItems({
      orderId,
      userId,
      taxRatePct: existing.taxRatePct,
      taxAmount: recomputed.taxAmount,
      productCostTotal: recomputed.productCostTotal,
      extraCostTotal: recomputed.extraCostTotal,
      eventualCostTotal: recomputed.eventualCostTotal,
      netProfit: recomputed.netProfit,
      marginPct: recomputed.marginPct,
      items: nextItems.map((item, idx) => ({
        id: item.id,
        sourceType: item.sourceType,
        internalProductId: item.internalProductId,
        productVariantId: item.productVariantId,
        supplierProductId: item.supplierProductId,
        supplierVariantId: item.supplierVariantId,
        externalSku: item.externalSku,
        unitCostSnapshot: item.unitCostSnapshot,
        extraCostSnapshot: item.extraCostSnapshot,
        costLinked: item.costLinked,
        itemTaxAmount: recomputed.items[idx].itemTaxAmount,
        itemProfit: recomputed.items[idx].itemProfit,
        itemMarginPct: recomputed.items[idx].itemMarginPct,
      })),
    });

    await this.audit.log({
      userId,
      entityType: "SALES_ORDER_ITEM",
      entityId: itemId,
      eventType: "ORDER_ITEM_COST_LINKED",
      ipAddress,
      metadata: {
        orderId,
        sourceType: product.sourceType,
        productId: parsed.productId,
      },
    });

    return this.toPublicOrderDto(updated);
  }

  async getAbcCurve(
    userId: string,
    rawQuery: unknown
  ): Promise<AbcCurveResultDto> {
    const parsed = abcCurveQuerySchema.parse(rawQuery ?? {});
    const { from, to } = resolvePeriodRange({
      period: parsed.period,
      from: parsed.from,
      to: parsed.to,
    });

    const [orders, catalogProducts] = await Promise.all([
      this.repo.listOrdersForAbc({
        userId,
        from,
        to,
        origin: parsed.origin,
        connectionId: parsed.connectionId ?? null,
      }),
      this.repo.listCatalogProductsForAbcZero(userId),
    ]);

    return computeAbcCurve({
      orders,
      catalogProducts,
      sortBy: parsed.sortBy,
      sortDir: parsed.sortDir,
    });
  }

  async getTaxSettings(userId: string): Promise<SalesTaxSettingsDto> {
    return this.repo.getTaxSettings(userId);
  }

  async updateTaxSettings(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<SalesTaxSettingsDto> {
    const parsed = taxSettingsUpdateSchema.parse(rawInput);
    try {
      const saved = await this.repo.saveTaxSettings({
        userId,
        defaultTaxRatePct: roundMoney(parsed.defaultTaxRatePct),
        connectionOverrides: parsed.connectionOverrides.map((c) => ({
          connectionId: c.connectionId,
          taxRatePct: c.taxRatePct === null ? null : roundMoney(c.taxRatePct),
        })),
      });

      await this.audit.log({
        userId,
        entityType: "TAX_SETTINGS",
        entityId: userId,
        eventType: "TAX_SETTINGS_UPDATED",
        ipAddress,
        metadata: {
          defaultTaxRatePct: saved.defaultTaxRatePct,
          overridesCount: saved.connectionOverrides.length,
        },
      });

      return saved;
    } catch (err) {
      if (err instanceof Error && err.message === "CONNECTION_NOT_FOUND") {
        throw new AppError({
          status: 404,
          code: "CONNECTION_NOT_FOUND",
          message: "Conta de marketplace não encontrada.",
        });
      }
      throw err;
    }
  }

  async syncOrders(
    userId: string,
    rawBody: unknown,
    ipAddress: string | null | undefined
  ): Promise<{
    syncedCount: number;
    skippedDuplicates: number;
    warnings: string[];
  }> {
    const parsed = syncOrdersRequestSchema.parse(rawBody);
    const warnings: string[] = [];
    let payloads: ExternalSyncedOrderPayload[] = [];

    if (parsed?.orders && parsed.orders.length > 0) {
      payloads = parsed.orders.map((o) => ({
        connectionId: o.connectionId,
        marketplace: o.marketplace,
        externalOrderId: o.externalOrderId,
        externalListingId: o.externalListingId ?? null,
        status: o.status,
        logisticType: o.logisticType ?? null,
        orderCreatedAt: o.orderCreatedAt,
        orderApprovedAt: o.orderApprovedAt ?? null,
        grossTotal: o.grossTotal,
        marketplaceCommission: o.marketplaceCommission,
        shippingFee: o.shippingFee,
        marketplaceNetAmount: o.marketplaceNetAmount,
        isEstimated: o.isEstimated,
        items: o.items,
      }));
    } else {
      try {
        const pulled = await this.syncPort.fetchRecentOrdersForUser(userId);
        payloads = pulled.orders;
        warnings.push(...pulled.warnings);
      } catch {
        warnings.push(
          "Não foi possível sincronizar novos pedidos com os marketplaces agora; pedidos locais preservados."
        );
      }
    }

    let syncedCount = 0;
    let skippedDuplicates = 0;

    for (const payload of payloads) {
      const duplicate = await this.repo.findOrderByExternalKey({
        userId,
        connectionId: payload.connectionId,
        externalOrderId: payload.externalOrderId,
      });
      if (duplicate) {
        skippedDuplicates += 1;
        continue;
      }

      const taxRatePct = await this.repo.resolveEffectiveTaxRate({
        userId,
        connectionId: payload.connectionId,
      });

      const financials = computeOrderFinancials({
        grossTotal: payload.grossTotal,
        marketplaceNetAmount: payload.marketplaceNetAmount,
        taxRatePct,
        eventualCostTotal: 0,
        items: payload.items.map((item) => ({
          totalPrice: item.totalPrice,
          quantity: item.quantity,
          unitCostSnapshot: 0,
          extraCostSnapshot: 0,
        })),
      });

      await this.repo.createOrder({
        userId,
        originType: "MARKETPLACE",
        connectionId: payload.connectionId,
        marketplace: payload.marketplace,
        catalogListingId: null,
        externalOrderId: payload.externalOrderId,
        externalListingId: payload.externalListingId ?? null,
        status: payload.status,
        logisticType: payload.logisticType ?? null,
        orderCreatedAt: payload.orderCreatedAt,
        orderApprovedAt: payload.orderApprovedAt ?? null,
        grossTotal: roundMoney(payload.grossTotal),
        marketplaceCommission: roundMoney(payload.marketplaceCommission),
        shippingFee: roundMoney(payload.shippingFee),
        marketplaceNetAmount: roundMoney(payload.marketplaceNetAmount),
        taxRatePct,
        taxAmount: financials.taxAmount,
        productCostTotal: financials.productCostTotal,
        extraCostTotal: financials.extraCostTotal,
        eventualCostTotal: 0,
        netProfit: financials.netProfit,
        marginPct: financials.marginPct,
        isEstimated: Boolean(payload.isEstimated),
        items: payload.items.map((item, idx) => ({
          sourceType: null,
          internalProductId: null,
          productVariantId: null,
          supplierProductId: null,
          supplierVariantId: null,
          externalListingId: item.externalListingId ?? null,
          externalSku: item.externalSku ?? null,
          title: item.title,
          imageUrl: item.imageUrl ?? null,
          quantity: item.quantity,
          unitPrice: roundMoney(item.unitPrice),
          totalPrice: roundMoney(item.totalPrice),
          unitCostSnapshot: 0,
          extraCostSnapshot: 0,
          costLinked: false,
          itemNetAmount: financials.items[idx].itemNetAmount,
          itemTaxAmount: financials.items[idx].itemTaxAmount,
          itemProfit: financials.items[idx].itemProfit,
          itemMarginPct: financials.items[idx].itemMarginPct,
        })),
      });
      syncedCount += 1;
    }

    if (syncedCount > 0) {
      await this.audit.log({
        userId,
        entityType: "SALES_SYNC",
        entityId: userId,
        eventType: "ORDERS_SYNCED",
        ipAddress,
        metadata: { syncedCount, skippedDuplicates },
      });
    }

    return { syncedCount, skippedDuplicates, warnings };
  }
}
