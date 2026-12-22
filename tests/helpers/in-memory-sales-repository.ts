import { randomUUID } from "node:crypto";
import type { ManagementItemSource } from "@/modules/management/types";
import type { MarketplaceChannel } from "@/modules/marketplaces/types";
import { computeOrderFinancials } from "@/modules/sales/calculations";
import {
  normalizeBrandKey,
  type BrandPixSeedEntry,
} from "@/modules/sales/pix";
import type {
  CatalogProductForAbcZero,
  CreateSalesOrderInput,
  LinkableProductSnapshot,
  OrderEventualCostRecord,
  SalesAuditLogInput,
  SalesListingForManualSale,
  SalesOrderRecord,
  SalesOrdersFilterParams,
  SalesRepository,
  SalesTaxSettingsDto,
  SupplierBrandPixKeyRecord,
  SupplierOrderRecord,
  SupplierRecipientSummary,
  UserGuardProfile,
} from "@/modules/sales/types";

export class InMemorySalesRepository implements SalesRepository {
  readonly orders = new Map<string, SalesOrderRecord>();
  readonly userTaxRates = new Map<string, number>();
  readonly connectionTaxOverrides = new Map<
    string,
    { userId: string; taxRatePct: number }
  >();
  readonly connections = new Map<
    string,
    { id: string; userId: string; marketplace: MarketplaceChannel; label: string }
  >();
  readonly listings = new Map<string, SalesListingForManualSale>();
  readonly linkableProducts = new Map<string, LinkableProductSnapshot>();
  readonly catalogProductsForAbc = new Map<string, CatalogProductForAbcZero[]>();
  readonly userProfiles = new Map<string, UserGuardProfile>();
  readonly supplierOrders = new Map<string, SupplierOrderRecord>();
  readonly brandPixKeys = new Map<string, SupplierBrandPixKeyRecord>();
  readonly auditLogs: Array<
    SalesAuditLogInput & { id: string; createdAt: Date }
  > = [];

  async listOrders(
    params: SalesOrdersFilterParams
  ): Promise<{ items: SalesOrderRecord[]; total: number }> {
    const q = params.q.trim().toLowerCase();
    const filtered = Array.from(this.orders.values())
      .filter((order) => {
        if (order.userId !== params.userId) return false;
        if (params.from && order.orderCreatedAt < params.from) return false;
        if (params.to && order.orderCreatedAt > params.to) return false;
        if (params.origin === "MANUAL" && order.originType !== "MANUAL") {
          return false;
        }
        if (
          params.origin !== "ALL" &&
          params.origin !== "MANUAL" &&
          order.marketplace !== params.origin
        ) {
          return false;
        }
        if (params.connectionId && order.connectionId !== params.connectionId) {
          return false;
        }
        if (params.status !== "ALL" && order.status !== params.status) {
          return false;
        }
        if (
          params.logisticType &&
          (order.logisticType ?? "").toLowerCase() !==
            params.logisticType.toLowerCase()
        ) {
          return false;
        }
        if (params.marginFilter === "POSITIVE" && order.netProfit <= 0) {
          return false;
        }
        if (params.marginFilter === "NEGATIVE" && order.netProfit > 0) {
          return false;
        }
        if (q) {
          const hitOrder =
            order.id.toLowerCase().includes(q) ||
            order.externalOrderId.toLowerCase().includes(q) ||
            (order.externalListingId ?? "").toLowerCase().includes(q);
          const hitItem = order.items.some(
            (i) =>
              i.title.toLowerCase().includes(q) ||
              (i.externalSku ?? "").toLowerCase().includes(q)
          );
          if (!hitOrder && !hitItem) return false;
        }
        return true;
      })
      .sort((a, b) => b.orderCreatedAt.getTime() - a.orderCreatedAt.getTime());

    const start = (params.page - 1) * params.pageSize;
    return {
      items: filtered.slice(start, start + params.pageSize),
      total: filtered.length,
    };
  }

  async listOrdersForAbc(params: {
    userId: string;
    from: Date | null;
    to: Date | null;
    origin: "ALL" | MarketplaceChannel | "MANUAL";
    connectionId: string | null;
  }): Promise<SalesOrderRecord[]> {
    return Array.from(this.orders.values()).filter((order) => {
      if (order.userId !== params.userId) return false;
      if (params.from && order.orderCreatedAt < params.from) return false;
      if (params.to && order.orderCreatedAt > params.to) return false;
      if (params.origin === "MANUAL" && order.originType !== "MANUAL") {
        return false;
      }
      if (
        params.origin !== "ALL" &&
        params.origin !== "MANUAL" &&
        order.marketplace !== params.origin
      ) {
        return false;
      }
      if (params.connectionId && order.connectionId !== params.connectionId) {
        return false;
      }
      return true;
    });
  }

  async listCatalogProductsForAbcZero(
    userId: string
  ): Promise<CatalogProductForAbcZero[]> {
    return this.catalogProductsForAbc.get(userId) ?? [];
  }

  async findOrderById(
    orderId: string,
    userId: string
  ): Promise<SalesOrderRecord | null> {
    const order = this.orders.get(orderId);
    if (!order || order.userId !== userId) return null;
    return order;
  }

  async findOrderByExternalKey(params: {
    userId: string;
    connectionId: string;
    externalOrderId: string;
  }): Promise<SalesOrderRecord | null> {
    for (const order of this.orders.values()) {
      if (
        order.userId === params.userId &&
        order.connectionId === params.connectionId &&
        order.externalOrderId === params.externalOrderId
      ) {
        return order;
      }
    }
    return null;
  }

  async createOrder(input: CreateSalesOrderInput): Promise<SalesOrderRecord> {
    const now = new Date();
    const orderId = randomUUID();
    const conn = input.connectionId
      ? this.connections.get(input.connectionId) ?? null
      : null;

    const record: SalesOrderRecord = {
      id: orderId,
      userId: input.userId,
      originType: input.originType,
      connectionId: input.connectionId,
      marketplace: input.marketplace,
      connectionLabel: conn?.label ?? null,
      catalogListingId: input.catalogListingId,
      externalOrderId: input.externalOrderId,
      externalListingId: input.externalListingId,
      status: input.status,
      logisticType: input.logisticType,
      orderCreatedAt: input.orderCreatedAt,
      orderApprovedAt: input.orderApprovedAt,
      grossTotal: input.grossTotal,
      marketplaceCommission: input.marketplaceCommission,
      shippingFee: input.shippingFee,
      marketplaceNetAmount: input.marketplaceNetAmount,
      taxRatePct: input.taxRatePct,
      taxAmount: input.taxAmount,
      productCostTotal: input.productCostTotal,
      extraCostTotal: input.extraCostTotal,
      eventualCostTotal: input.eventualCostTotal,
      netProfit: input.netProfit,
      marginPct: input.marginPct,
      isEstimated: input.isEstimated,
      syncedAt: now,
      createdAt: now,
      updatedAt: now,
      items: input.items.map((item) => ({
        id: randomUUID(),
        salesOrderId: orderId,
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
        createdAt: now,
        supplierOrder: null,
      })),
      eventualCosts: [],
    };
    this.orders.set(orderId, record);
    return record;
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
    const order = this.orders.get(params.orderId);
    if (!order || order.userId !== params.userId) {
      throw new Error("Order not found");
    }
    order.taxRatePct = params.taxRatePct;
    order.taxAmount = params.taxAmount;
    order.productCostTotal = params.productCostTotal;
    order.extraCostTotal = params.extraCostTotal;
    order.eventualCostTotal = params.eventualCostTotal;
    order.netProfit = params.netProfit;
    order.marginPct = params.marginPct;
    order.updatedAt = new Date();
    for (const patch of params.items) {
      const target = order.items.find((i) => i.id === patch.id);
      if (target) {
        Object.assign(target, patch);
      }
    }
    return order;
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
    const order = this.orders.get(params.orderId);
    if (!order || order.userId !== params.userId) {
      throw new Error("Order not found");
    }
    const cost: OrderEventualCostRecord = {
      id: randomUUID(),
      salesOrderId: order.id,
      userId: params.userId,
      amount: params.amount,
      description: params.description,
      createdAt: new Date(),
    };
    order.eventualCosts.push(cost);
    const recomputed = computeOrderFinancials({
      grossTotal: order.grossTotal,
      marketplaceNetAmount: order.marketplaceNetAmount,
      taxRatePct: order.taxRatePct,
      eventualCostTotal: params.nextTotals.eventualCostTotal,
      items: order.items,
    });
    order.extraCostTotal = recomputed.extraCostTotal;
    order.eventualCostTotal = recomputed.eventualCostTotal;
    order.netProfit = recomputed.netProfit;
    order.marginPct = recomputed.marginPct;
    order.items.forEach((item, idx) => {
      item.itemTaxAmount = recomputed.items[idx].itemTaxAmount;
      item.itemProfit = recomputed.items[idx].itemProfit;
      item.itemMarginPct = recomputed.items[idx].itemMarginPct;
    });
    order.updatedAt = new Date();
    return order;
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
    const order = this.orders.get(params.orderId);
    if (!order || order.userId !== params.userId) return null;
    const idx = order.eventualCosts.findIndex((c) => c.id === params.costId);
    if (idx < 0) return null;
    order.eventualCosts.splice(idx, 1);
    const remainingSum = order.eventualCosts.reduce(
      (acc, c) => acc + c.amount,
      0
    );
    const next = params.recompute(remainingSum);
    const recomputed = computeOrderFinancials({
      grossTotal: order.grossTotal,
      marketplaceNetAmount: order.marketplaceNetAmount,
      taxRatePct: order.taxRatePct,
      eventualCostTotal: next.eventualCostTotal,
      items: order.items,
    });
    order.extraCostTotal = recomputed.extraCostTotal;
    order.eventualCostTotal = recomputed.eventualCostTotal;
    order.netProfit = recomputed.netProfit;
    order.marginPct = recomputed.marginPct;
    order.items.forEach((item, itemIdx) => {
      item.itemTaxAmount = recomputed.items[itemIdx].itemTaxAmount;
      item.itemProfit = recomputed.items[itemIdx].itemProfit;
      item.itemMarginPct = recomputed.items[itemIdx].itemMarginPct;
    });
    order.updatedAt = new Date();
    return order;
  }

  async getTaxSettings(userId: string): Promise<SalesTaxSettingsDto> {
    const defaultTaxRatePct = this.userTaxRates.get(userId) ?? 0;
    const connectionOverrides = Array.from(this.connections.values())
      .filter((c) => c.userId === userId)
      .map((c) => ({
        connectionId: c.id,
        marketplace: c.marketplace,
        label: c.label,
        taxRatePct: this.connectionTaxOverrides.get(c.id)?.taxRatePct ?? null,
      }));
    return { defaultTaxRatePct, connectionOverrides };
  }

  async resolveEffectiveTaxRate(params: {
    userId: string;
    connectionId: string | null;
  }): Promise<number> {
    if (params.connectionId) {
      const override = this.connectionTaxOverrides.get(params.connectionId);
      if (override && override.userId === params.userId) {
        return override.taxRatePct;
      }
    }
    return this.userTaxRates.get(params.userId) ?? 0;
  }

  async saveTaxSettings(params: {
    userId: string;
    defaultTaxRatePct: number;
    connectionOverrides: Array<{
      connectionId: string;
      taxRatePct: number | null;
    }>;
  }): Promise<SalesTaxSettingsDto> {
    this.userTaxRates.set(params.userId, params.defaultTaxRatePct);
    for (const item of params.connectionOverrides) {
      const conn = this.connections.get(item.connectionId);
      if (!conn || conn.userId !== params.userId) {
        throw new Error("CONNECTION_NOT_FOUND");
      }
      if (item.taxRatePct === null) {
        this.connectionTaxOverrides.delete(item.connectionId);
      } else {
        this.connectionTaxOverrides.set(item.connectionId, {
          userId: params.userId,
          taxRatePct: item.taxRatePct,
        });
      }
    }
    return this.getTaxSettings(params.userId);
  }

  async listUserConnections(userId: string) {
    return Array.from(this.connections.values())
      .filter((c) => c.userId === userId)
      .map((c) => ({ id: c.id, marketplace: c.marketplace, label: c.label }));
  }

  async findListingForManualSale(params: {
    listingId: string;
    userId: string;
  }): Promise<SalesListingForManualSale | null> {
    const listing = this.listings.get(params.listingId);
    if (!listing || listing.userId !== params.userId || listing.deletedAt) {
      return null;
    }
    return listing;
  }

  async findLinkableProduct(params: {
    userId: string;
    sourceType: ManagementItemSource;
    productId: string;
    variantId: string | null;
  }): Promise<LinkableProductSnapshot | null> {
    const key = `${params.sourceType}:${params.productId}:${params.variantId ?? "root"}`;
    return (
      this.linkableProducts.get(key) ??
      this.linkableProducts.get(`${params.sourceType}:${params.productId}:root`) ??
      null
    );
  }

  async findUserGuardProfile(userId: string): Promise<UserGuardProfile | null> {
    return this.userProfiles.get(userId) ?? null;
  }

  async findSupplierOrderByOrderItemId(
    salesOrderItemId: string
  ): Promise<SupplierOrderRecord | null> {
    for (const so of this.supplierOrders.values()) {
      if (so.salesOrderItemId === salesOrderItemId) return so;
    }
    return null;
  }

  async findSupplierOrderById(
    supplierOrderId: string,
    userId: string
  ): Promise<SupplierOrderRecord | null> {
    const so = this.supplierOrders.get(supplierOrderId);
    if (!so || so.userId !== userId) return null;
    return so;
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
    const now = new Date();
    const record: SupplierOrderRecord = {
      id: randomUUID(),
      userId: params.userId,
      salesOrderItemId: params.salesOrderItemId,
      supplierProductId: params.supplierProductId,
      supplierVariantId: params.supplierVariantId,
      supplierName: params.supplierName,
      brand: params.brand,
      variantSku: params.variantSku,
      quantity: params.quantity,
      unitCostSnapshot: params.unitCostSnapshot,
      pixKey: params.pixKey,
      pixPayload: params.pixPayload,
      pixAmount: params.pixAmount,
      shippingLabelUrl: params.shippingLabelUrl,
      paymentReceiptUrls: params.paymentReceiptUrls,
      sendViaWhatsapp: params.sendViaWhatsapp,
      recipientSummary: params.recipientSummary,
      copyableSummary: params.copyableSummary,
      status: "CREATED",
      createdAt: now,
      updatedAt: now,
    };
    this.supplierOrders.set(record.id, record);
    for (const order of this.orders.values()) {
      const target = order.items.find((i) => i.id === params.salesOrderItemId);
      if (target) {
        target.supplierOrder = record;
      }
    }
    return record;
  }

  async updateSupplierOrderDocuments(params: {
    supplierOrderId: string;
    userId: string;
    shippingLabelUrl?: string | null;
    paymentReceiptUrls?: string[];
    sendViaWhatsapp?: boolean;
  }): Promise<SupplierOrderRecord | null> {
    const existing = this.supplierOrders.get(params.supplierOrderId);
    if (!existing || existing.userId !== params.userId) return null;
    if (params.shippingLabelUrl !== undefined) {
      existing.shippingLabelUrl = params.shippingLabelUrl;
    }
    if (params.paymentReceiptUrls !== undefined) {
      existing.paymentReceiptUrls = params.paymentReceiptUrls;
    }
    if (params.sendViaWhatsapp !== undefined) {
      existing.sendViaWhatsapp = params.sendViaWhatsapp;
    }
    existing.updatedAt = new Date();
    return existing;
  }

  async findBrandPixKeyByBrand(
    brand: string | null | undefined
  ): Promise<SupplierBrandPixKeyRecord | null> {
    const key = normalizeBrandKey(brand);
    if (!key) return null;
    const found = this.brandPixKeys.get(key);
    return found && found.active ? found : null;
  }

  async ensureBrandPixKeysSeeded(entries: BrandPixSeedEntry[]): Promise<void> {
    for (const entry of entries) {
      if (!this.brandPixKeys.has(entry.brandKey)) {
        this.brandPixKeys.set(entry.brandKey, {
          id: randomUUID(),
          brandKey: entry.brandKey,
          brandName: entry.brandName,
          pixKey: entry.pixKey,
          merchantName: entry.merchantName,
          merchantCity: entry.merchantCity,
          active: true,
        });
      }
    }
  }

  async createAuditLog(entry: SalesAuditLogInput): Promise<void> {
    this.auditLogs.push({
      ...entry,
      id: randomUUID(),
      createdAt: new Date(),
    });
  }
}
