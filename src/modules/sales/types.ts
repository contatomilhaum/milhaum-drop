import { z } from "zod";
import { assertSafeImageUrl } from "@/lib/storage/image-validation";
import type { AccessTier } from "@/modules/auth/types";
import type { ManagementItemSource } from "@/modules/management/types";
import type { MarketplaceChannel } from "@/modules/marketplaces/types";
import type { BrandPixSeedEntry } from "./pix";

export type SalesOrderOrigin = "MARKETPLACE" | "MANUAL";
export type SalesOrderStatus = "PENDING" | "PAID" | "CANCELED" | "REFUNDED";
export type SupplierOrderStatus = "CREATED" | "PAID" | "SENT" | "CANCELED";
export type MarginHealthBadge = "GREEN" | "YELLOW" | "RED";
export type AbcCurveClass = "A" | "B" | "C" | "Z";

export const SALES_ORDERS_PAGE_SIZE = 20;

export interface SupplierRecipientSummary {
  recipientName: string;
  zipCode: string;
  street: string;
  number: string;
  complement?: string | null;
  neighborhood: string;
  city: string;
  state: string;
}

export interface SupplierOrderRecord {
  id: string;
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
  status: SupplierOrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupplierBrandPixKeyRecord {
  id: string;
  brandKey: string;
  brandName: string;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  active: boolean;
}

export interface SupplierPixPreviewDto {
  brand: string | null;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  pixAmount: number;
  pixPayload: string;
  qrCodeDataUrl: string;
}

export interface OrderEventualCostRecord {
  id: string;
  salesOrderId: string;
  userId: string;
  amount: number;
  description: string | null;
  createdAt: Date;
}

export interface SalesOrderItemRecord {
  id: string;
  salesOrderId: string;
  sourceType: ManagementItemSource | null;
  internalProductId: string | null;
  productVariantId: string | null;
  supplierProductId: string | null;
  supplierVariantId: string | null;
  externalListingId: string | null;
  externalSku: string | null;
  title: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unitCostSnapshot: number;
  extraCostSnapshot: number;
  costLinked: boolean;
  itemNetAmount: number;
  itemTaxAmount: number;
  itemProfit: number;
  itemMarginPct: number;
  createdAt: Date;
  supplierOrder: SupplierOrderRecord | null;
}

export interface SalesOrderRecord {
  id: string;
  userId: string;
  originType: SalesOrderOrigin;
  connectionId: string | null;
  marketplace: MarketplaceChannel | null;
  connectionLabel: string | null;
  catalogListingId: string | null;
  externalOrderId: string;
  externalListingId: string | null;
  status: SalesOrderStatus;
  logisticType: string | null;
  orderCreatedAt: Date;
  orderApprovedAt: Date | null;
  grossTotal: number;
  marketplaceCommission: number;
  shippingFee: number;
  marketplaceNetAmount: number;
  taxRatePct: number;
  taxAmount: number;
  productCostTotal: number;
  extraCostTotal: number;
  eventualCostTotal: number;
  netProfit: number;
  marginPct: number;
  isEstimated: boolean;
  syncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  items: SalesOrderItemRecord[];
  eventualCosts: OrderEventualCostRecord[];
}

export interface PublicSupplierOrderDto {
  id: string;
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
  status: SupplierOrderStatus;
  createdAt: string;
}

export interface PublicOrderEventualCostDto {
  id: string;
  amount: number;
  description: string | null;
  createdAt: string;
}

export interface PublicSalesOrderItemDto {
  id: string;
  sourceType: ManagementItemSource | null;
  internalProductId: string | null;
  productVariantId: string | null;
  supplierProductId: string | null;
  supplierVariantId: string | null;
  externalListingId: string | null;
  externalSku: string | null;
  title: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unitCostSnapshot: number;
  extraCostSnapshot: number;
  costLinked: boolean;
  itemNetAmount: number;
  itemTaxAmount: number;
  itemProfit: number;
  itemMarginPct: number;
  marginBadge: MarginHealthBadge;
  supplierOrder: PublicSupplierOrderDto | null;
}

export interface PublicSalesOrderDto {
  id: string;
  originType: SalesOrderOrigin;
  connectionId: string | null;
  marketplace: MarketplaceChannel | null;
  originLabel: string;
  catalogListingId: string | null;
  externalOrderId: string;
  externalListingId: string | null;
  status: SalesOrderStatus;
  logisticType: string | null;
  orderCreatedAt: string;
  orderApprovedAt: string | null;
  grossTotal: number;
  marketplaceCommission: number;
  shippingFee: number;
  marketplaceNetAmount: number;
  taxRatePct: number;
  taxAmount: number;
  productCostTotal: number;
  extraCostTotal: number;
  eventualCostTotal: number;
  netProfit: number;
  marginPct: number;
  marginBadge: MarginHealthBadge;
  isEstimated: boolean;
  syncedAt: string;
  items: PublicSalesOrderItemDto[];
  eventualCosts: PublicOrderEventualCostDto[];
}

export interface SalesOrdersPageDto {
  items: PublicSalesOrderDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  connections: Array<{
    id: string;
    marketplace: MarketplaceChannel;
    label: string;
  }>;
  lastSyncWarning: string | null;
}

export interface AbcCurveCardDto {
  curve: AbcCurveClass;
  unitsSold: number;
  distinctProducts: number;
  revenue: number;
  grossProfit: number;
  marginPct: number;
}

export interface AbcCurveRowDto {
  productKey: string;
  sourceType: ManagementItemSource | null;
  productId: string | null;
  sku: string | null;
  title: string;
  imageUrl: string | null;
  curve: AbcCurveClass;
  unitsSold: number;
  revenue: number;
  revenueSharePct: number;
  accumulatedSharePct: number;
  grossProfit: number;
  marginPct: number;
  marginBadge: MarginHealthBadge;
}

export interface AbcCurveResultDto {
  cards: AbcCurveCardDto[];
  rows: AbcCurveRowDto[];
  totalRevenue: number;
  totalGrossProfit: number;
  overallMarginPct: number;
}

export interface SalesTaxSettingsDto {
  defaultTaxRatePct: number;
  connectionOverrides: Array<{
    connectionId: string;
    marketplace: MarketplaceChannel;
    label: string;
    taxRatePct: number | null;
  }>;
}

export interface CatalogProductForAbcZero {
  productKey: string;
  sourceType: ManagementItemSource;
  productId: string;
  sku: string;
  title: string;
  imageUrl: string | null;
}

export interface SalesListingForManualSale {
  id: string;
  userId: string;
  title: string;
  status: string;
  isKit: boolean;
  deletedAt: Date | null;
  items: Array<{
    id?: string;
    sourceType: ManagementItemSource;
    internalProductId: string | null;
    productVariantId: string | null;
    dropshippingProductId: string | null;
    supplierVariantId: string | null;
    quantity: number;
    salePrice: number | null;
    title: string;
    sku: string | null;
    imageUrl: string | null;
    unitCost: number;
    extraCost: number;
  }>;
}

export interface LinkableProductSnapshot {
  sourceType: ManagementItemSource;
  internalProductId: string | null;
  productVariantId: string | null;
  supplierProductId: string | null;
  supplierVariantId: string | null;
  supplierName?: string | null;
  brand?: string | null;
  sku: string | null;
  title: string;
  imageUrl: string | null;
  unitCost: number;
  extraCost: number;
}

export interface UserGuardProfile {
  id: string;
  accessTier: AccessTier;
  profileCompleted: boolean;
  cpf: string | null;
}

export interface SalesAuditLogInput {
  userId?: string | null;
  entityType: string;
  entityId?: string | null;
  eventType: string;
  ipAnonymized?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CreateSalesOrderInput {
  userId: string;
  originType: SalesOrderOrigin;
  connectionId: string | null;
  marketplace: MarketplaceChannel | null;
  catalogListingId: string | null;
  externalOrderId: string;
  externalListingId: string | null;
  status: SalesOrderStatus;
  logisticType: string | null;
  orderCreatedAt: Date;
  orderApprovedAt: Date | null;
  grossTotal: number;
  marketplaceCommission: number;
  shippingFee: number;
  marketplaceNetAmount: number;
  taxRatePct: number;
  taxAmount: number;
  productCostTotal: number;
  extraCostTotal: number;
  eventualCostTotal: number;
  netProfit: number;
  marginPct: number;
  isEstimated: boolean;
  items: Array<{
    sourceType: ManagementItemSource | null;
    internalProductId: string | null;
    productVariantId: string | null;
    supplierProductId: string | null;
    supplierVariantId: string | null;
    externalListingId: string | null;
    externalSku: string | null;
    title: string;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    unitCostSnapshot: number;
    extraCostSnapshot: number;
    costLinked: boolean;
    itemNetAmount: number;
    itemTaxAmount: number;
    itemProfit: number;
    itemMarginPct: number;
  }>;
}

export interface SalesOrdersFilterParams {
  userId: string;
  from: Date | null;
  to: Date | null;
  origin: "ALL" | MarketplaceChannel | "MANUAL";
  connectionId: string | null;
  q: string;
  status: "ALL" | SalesOrderStatus;
  logisticType: string | null;
  marginFilter: "ALL" | "POSITIVE" | "NEGATIVE";
  page: number;
  pageSize: number;
}

export interface SalesRepository {
  listOrders(
    params: SalesOrdersFilterParams
  ): Promise<{ items: SalesOrderRecord[]; total: number }>;
  listOrdersForAbc(params: {
    userId: string;
    from: Date | null;
    to: Date | null;
    origin: "ALL" | MarketplaceChannel | "MANUAL";
    connectionId: string | null;
  }): Promise<SalesOrderRecord[]>;
  listCatalogProductsForAbcZero(
    userId: string
  ): Promise<CatalogProductForAbcZero[]>;
  findOrderById(
    orderId: string,
    userId: string
  ): Promise<SalesOrderRecord | null>;
  findOrderByExternalKey(params: {
    userId: string;
    connectionId: string;
    externalOrderId: string;
  }): Promise<SalesOrderRecord | null>;
  createOrder(input: CreateSalesOrderInput): Promise<SalesOrderRecord>;
  updateOrderTotalsAndItems(params: {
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
  }): Promise<SalesOrderRecord>;
  addEventualCost(params: {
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
  }): Promise<SalesOrderRecord>;
  removeEventualCost(params: {
    orderId: string;
    costId: string;
    userId: string;
    recompute: (remainingEventualSum: number) => {
      extraCostTotal: number;
      eventualCostTotal: number;
      netProfit: number;
      marginPct: number;
    };
  }): Promise<SalesOrderRecord | null>;
  getTaxSettings(userId: string): Promise<SalesTaxSettingsDto>;
  resolveEffectiveTaxRate(params: {
    userId: string;
    connectionId: string | null;
  }): Promise<number>;
  saveTaxSettings(params: {
    userId: string;
    defaultTaxRatePct: number;
    connectionOverrides: Array<{
      connectionId: string;
      taxRatePct: number | null;
    }>;
  }): Promise<SalesTaxSettingsDto>;
  listUserConnections(
    userId: string
  ): Promise<
    Array<{ id: string; marketplace: MarketplaceChannel; label: string }>
  >;
  findListingForManualSale(params: {
    listingId: string;
    userId: string;
  }): Promise<SalesListingForManualSale | null>;
  findLinkableProduct(params: {
    userId: string;
    sourceType: ManagementItemSource;
    productId: string;
    variantId: string | null;
  }): Promise<LinkableProductSnapshot | null>;
  findUserGuardProfile(userId: string): Promise<UserGuardProfile | null>;
  findSupplierOrderByOrderItemId(
    salesOrderItemId: string
  ): Promise<SupplierOrderRecord | null>;
  findSupplierOrderById(
    supplierOrderId: string,
    userId: string
  ): Promise<SupplierOrderRecord | null>;
  createSupplierOrder(params: {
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
  }): Promise<SupplierOrderRecord>;
  updateSupplierOrderDocuments(params: {
    supplierOrderId: string;
    userId: string;
    shippingLabelUrl?: string | null;
    paymentReceiptUrls?: string[];
    sendViaWhatsapp?: boolean;
  }): Promise<SupplierOrderRecord | null>;
  findBrandPixKeyByBrand(
    brand: string | null | undefined
  ): Promise<SupplierBrandPixKeyRecord | null>;
  ensureBrandPixKeysSeeded(entries: BrandPixSeedEntry[]): Promise<void>;
  createAuditLog(entry: SalesAuditLogInput): Promise<void>;
}

export interface ExternalSyncedOrderPayload {
  connectionId: string;
  marketplace: MarketplaceChannel;
  externalOrderId: string;
  externalListingId?: string | null;
  status: SalesOrderStatus;
  logisticType?: string | null;
  orderCreatedAt: Date;
  orderApprovedAt?: Date | null;
  grossTotal: number;
  marketplaceCommission: number;
  shippingFee: number;
  marketplaceNetAmount: number;
  isEstimated?: boolean;
  items: Array<{
    externalListingId?: string | null;
    externalSku?: string | null;
    title: string;
    imageUrl?: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
}

export interface MarketplaceOrderSyncPort {
  fetchRecentOrdersForUser(
    userId: string
  ): Promise<{ orders: ExternalSyncedOrderPayload[]; warnings: string[] }>;
}

export const salesOrdersQuerySchema = z.object({
  period: z
    .enum(["7d", "15d", "30d", "this_month", "custom"])
    .default("30d"),
  from: z.string().optional(),
  to: z.string().optional(),
  origin: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: z.string().uuid().optional(),
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  status: z
    .enum(["ALL", "PENDING", "PAID", "CANCELED", "REFUNDED"])
    .default("ALL"),
  logisticType: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : null)),
  marginFilter: z.enum(["ALL", "POSITIVE", "NEGATIVE"]).default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
});

export const abcCurveQuerySchema = z.object({
  period: z
    .enum(["7d", "15d", "30d", "this_month", "custom"])
    .default("30d"),
  from: z.string().optional(),
  to: z.string().optional(),
  origin: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: z.string().uuid().optional(),
  sortBy: z
    .enum(["revenue", "profit", "marginPct", "unitsSold", "title"])
    .default("revenue"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export const manualSaleInputSchema = z.object({
  grossSaleAmount: z.coerce
    .number({ required_error: "Informe o valor da venda." })
    .finite("Valor inválido.")
    .min(0, "O valor da venda não pode ser negativo.")
    .max(99999999.99, "Valor máximo excedido."),
  quantity: z.coerce.number().int().min(1).max(10000).optional(),
  selectedItems: z
    .array(
      z.object({
        listingItemId: z.string().min(1).optional(),
        productVariantId: z.string().nullable().optional(),
        supplierVariantId: z.string().nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(10000),
      })
    )
    .optional(),
});

export const eventualCostInputSchema = z.object({
  amount: z.coerce
    .number({ required_error: "Informe o valor do custo eventual." })
    .finite("Valor inválido.")
    .min(0, "O custo eventual não pode ser negativo.")
    .max(99999999.99, "Valor máximo excedido."),
  description: z
    .string()
    .trim()
    .max(120, "Descrição limitada a 120 caracteres.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const taxSettingsUpdateSchema = z.object({
  defaultTaxRatePct: z.coerce
    .number({ required_error: "Informe a alíquota padrão." })
    .finite("Alíquota inválida.")
    .min(0, "A alíquota deve ser entre 0% e 100%.")
    .max(100, "A alíquota deve ser entre 0% e 100%."),
  connectionOverrides: z
    .array(
      z.object({
        connectionId: z.string().uuid("Conexão inválida."),
        taxRatePct: z.coerce
          .number()
          .finite()
          .min(0, "A alíquota deve ser entre 0% e 100%.")
          .max(100, "A alíquota deve ser entre 0% e 100%.")
          .nullable(),
      })
    )
    .default([]),
});

export const linkOrderItemSchema = z.object({
  sourceType: z.enum(["OWN", "DROPSHIPPING"]),
  productId: z.string().uuid("Produto inválido."),
  variantId: z.string().uuid("Variação inválida.").nullable().optional(),
});

const safeSupplierDocUrl = z
  .string()
  .trim()
  .refine(
    (value) => {
      try {
        assertSafeImageUrl(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "URL de documento inválida." }
  );

export const supplierOrderCreateSchema = z
  .object({
    sendViaWhatsapp: z.boolean().default(false),
    shippingLabelUrl: safeSupplierDocUrl.nullable().optional().default(null),
    paymentReceiptUrls: z
      .array(safeSupplierDocUrl)
      .max(5, "Máximo de 5 comprovantes.")
      .default([]),
    recipientSummary: z
      .object({
        recipientName: z
          .string({ required_error: "Informe o nome do destinatário." })
          .trim()
          .min(2, "Informe o nome do destinatário.")
          .max(120),
        zipCode: z
          .string({ required_error: "Informe o CEP." })
          .trim()
          .transform((v) => v.replace(/\D/g, ""))
          .refine((v) => v.length === 8, {
            message: "CEP deve conter 8 dígitos.",
          }),
        street: z.string().trim().min(2, "Informe o logradouro.").max(200),
        number: z.string().trim().min(1, "Informe o número.").max(30),
        complement: z
          .string()
          .trim()
          .max(100)
          .optional()
          .nullable()
          .transform((v) => (v && v.length > 0 ? v : null)),
        neighborhood: z.string().trim().min(2, "Informe o bairro.").max(120),
        city: z.string().trim().min(2, "Informe a cidade.").max(120),
        state: z
          .string()
          .trim()
          .toUpperCase()
          .refine((v) => /^[A-Z]{2}$/.test(v), {
            message: "UF deve ter 2 letras.",
          }),
      })
      .nullable()
      .optional()
      .default(null),
  })
  .superRefine((val, ctx) => {
    if (!val.sendViaWhatsapp && val.paymentReceiptUrls.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["paymentReceiptUrls"],
        message:
          "Envie pelo menos um comprovante de pagamento ou marque 'Desejo enviar documentos pelo WhatsApp'.",
      });
    }
  });

export const supplierOrderDocumentsUpdateSchema = z.object({
  shippingLabelUrl: safeSupplierDocUrl.nullable().optional(),
  paymentReceiptUrls: z
    .array(safeSupplierDocUrl)
    .max(5, "Máximo de 5 comprovantes.")
    .optional(),
  sendViaWhatsapp: z.boolean().optional(),
});

export const syncOrdersRequestSchema = z
  .object({
    orders: z
      .array(
        z.object({
          connectionId: z.string().uuid(),
          marketplace: z.enum(["MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP"]),
          externalOrderId: z.string().trim().min(1).max(128),
          externalListingId: z.string().trim().max(128).nullable().optional(),
          status: z
            .enum(["PENDING", "PAID", "CANCELED", "REFUNDED"])
            .default("PAID"),
          logisticType: z.string().trim().max(80).nullable().optional(),
          orderCreatedAt: z.coerce.date(),
          orderApprovedAt: z.coerce.date().nullable().optional(),
          grossTotal: z.coerce.number().min(0),
          marketplaceCommission: z.coerce.number().min(0).default(0),
          shippingFee: z.coerce.number().min(0).default(0),
          marketplaceNetAmount: z.coerce.number(),
          isEstimated: z.boolean().default(false),
          items: z
            .array(
              z.object({
                externalListingId: z
                  .string()
                  .trim()
                  .max(128)
                  .nullable()
                  .optional(),
                externalSku: z.string().trim().max(80).nullable().optional(),
                title: z.string().trim().min(1).max(255),
                imageUrl: z.string().trim().nullable().optional(),
                quantity: z.coerce.number().int().min(1),
                unitPrice: z.coerce.number().min(0),
                totalPrice: z.coerce.number().min(0),
              })
            )
            .min(1),
        })
      )
      .optional(),
  })
  .optional();
