import { z } from "zod";
import type { MarketplaceChannel } from "@/modules/marketplaces/types";
import type { MarginHealthBadge } from "@/modules/sales/types";

export const ANALYTICS_TIMEZONE = "America/Sao_Paulo";
export const MAX_ANALYTICS_EXPORT_ROWS = 5_000;
export const ANALYTICS_EXPORT_TIMEOUT_MS = 15_000;

export type AnalyticsPeriodKey =
  | "7d"
  | "15d"
  | "30d"
  | "90d"
  | "this_month"
  | "custom";

export type AnalyticsChannelFilter =
  | "ALL"
  | MarketplaceChannel
  | "MANUAL";

export type AnalyticsOriginFilter = "ALL" | "OWN" | "DROPSHIPPING";

export type AnalyticsExportFormat = "xlsx" | "csv";

export type ListingPerformanceSortBy =
  | "title"
  | "sku"
  | "units30d"
  | "units60d"
  | "units90d"
  | "units120d";

export type ProductPerformanceSortBy =
  | "title"
  | "unitsSold"
  | "totalRevenue"
  | "revenueSharePct"
  | "grossProfit"
  | "marginPct";

export type AnalyticsSortDir = "asc" | "desc";

export type AnalyticsAuditEventType = "PRODUCT_PERFORMANCE_EXPORTED";

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use YYYY-MM-DD).");

const optionalUuidSchema = z
  .string()
  .uuid("ID de conta inválido.")
  .optional();

export const overviewQuerySchema = z.object({
  period: z
    .enum(["7d", "15d", "30d", "90d", "this_month", "custom"])
    .default("7d"),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  channel: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: optionalUuidSchema,
});

export const financialSummaryQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
  connectionId: optionalUuidSchema,
});

export const listingPerformanceQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  channel: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: optionalUuidSchema,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((v) => v === 10 || v === 20 || v === 50, {
      message: "Itens por página deve ser 10, 20 ou 50.",
    })
    .default(10),
  sortBy: z
    .enum(["title", "sku", "units30d", "units60d", "units90d", "units120d"])
    .default("units30d"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export const productPerformanceQuerySchema = z.object({
  period: z
    .enum(["7d", "15d", "30d", "90d", "this_month", "custom"])
    .default("30d"),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  q: z.string().trim().max(120).optional(),
  channel: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: optionalUuidSchema,
  origin: z.enum(["ALL", "OWN", "DROPSHIPPING"]).default("ALL"),
  sortBy: z
    .enum([
      "title",
      "unitsSold",
      "totalRevenue",
      "revenueSharePct",
      "grossProfit",
      "marginPct",
    ])
    .default("totalRevenue"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export const productPerformanceExportQuerySchema =
  productPerformanceQuerySchema.extend({
    format: z.enum(["xlsx", "csv"]),
  });

export const productSeriesQuerySchema = z.object({
  period: z
    .enum(["7d", "15d", "30d", "90d", "this_month", "custom"])
    .default("30d"),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  channel: z
    .enum(["ALL", "MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP", "MANUAL"])
    .default("ALL"),
  connectionId: optionalUuidSchema,
});

export interface AnalyticsConnectionSummaryDto {
  id: string;
  marketplace: MarketplaceChannel;
  storeName: string;
  customLabel: string | null;
  displayLabel: string;
}

export interface AnalyticsOrderItemRow {
  id: string;
  sourceType: "OWN" | "DROPSHIPPING" | null;
  internalProductId: string | null;
  supplierProductId: string | null;
  externalListingId: string | null;
  externalSku: string | null;
  title: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unitCostSnapshot: number;
  extraCostSnapshot: number;
  itemNetAmount: number;
  itemTaxAmount: number;
  itemProfit: number;
}

export interface AnalyticsOrderRow {
  id: string;
  userId: string;
  originType: "MARKETPLACE" | "MANUAL";
  connectionId: string | null;
  marketplace: MarketplaceChannel | null;
  catalogListingId: string | null;
  externalListingId: string | null;
  status: "PENDING" | "PAID" | "CANCELED" | "REFUNDED";
  orderCreatedAt: Date;
  grossTotal: number;
  marketplaceNetAmount: number;
  netProfit: number;
  items: AnalyticsOrderItemRow[];
}

export interface AnalyticsPeriodMetaDto {
  key: AnalyticsPeriodKey;
  from: string;
  to: string;
  timezone: string;
}

export interface OverviewKpisDto {
  grossRevenue: number;
  marketplaceNet: number;
  grossProfit: number;
  marginPct: number;
  marginBadge: MarginHealthBadge;
  ordersCount: number;
  unitsSold: number;
  averageTicket: number;
}

export interface OverviewSeriesPointDto {
  date: string;
  label: string;
  grossRevenue: number;
  marketplaceNet: number;
  grossProfit: number;
  averageTicket: number;
  ordersCount: number;
  unitsSold: number;
}

export interface OverviewResultDto {
  period: AnalyticsPeriodMetaDto;
  kpis: OverviewKpisDto;
  series: OverviewSeriesPointDto[];
  hasAnyOrders: boolean;
}

export interface FinancialSummaryMonthDto {
  month: string;
  label: string;
  grossRevenue: number;
  marketplaceNet: number;
  grossProfit: number;
  marginPct: number;
  marginBadge: MarginHealthBadge;
  ordersCount: number;
}

export interface FinancialSummaryChannelDto {
  channel: MarketplaceChannel | "MANUAL";
  label: string;
  totals: {
    grossRevenue: number;
    marketplaceNet: number;
    grossProfit: number;
    marginPct: number;
    marginBadge: MarginHealthBadge;
    ordersCount: number;
  };
  byMonth: FinancialSummaryMonthDto[];
}

export interface FinancialSummaryResultDto {
  timezone: string;
  months: Array<{ key: string; label: string }>;
  channels: FinancialSummaryChannelDto[];
}

export interface ListingPerformanceRowDto {
  listingKey: string;
  sku: string | null;
  imageUrl: string | null;
  title: string;
  channel: MarketplaceChannel | "MANUAL";
  accountLabel: string;
  units30d: number;
  units60d: number;
  units90d: number;
  units120d: number;
}

export interface ListingPerformanceResultDto {
  page: number;
  pageSize: number;
  total: number;
  rows: ListingPerformanceRowDto[];
}

export interface ProductPerformanceRowDto {
  productKey: string;
  sourceType: "OWN" | "DROPSHIPPING" | null;
  productId: string | null;
  sku: string | null;
  title: string;
  imageUrl: string | null;
  avgUnitCost: number;
  avgUnitPrice: number;
  unitsSold: number;
  totalRevenue: number;
  revenueSharePct: number;
  grossProfit: number;
  marginPct: number;
  marginBadge: MarginHealthBadge;
}

export interface ProductPerformanceResultDto {
  period: AnalyticsPeriodMetaDto;
  totals: {
    unitsSold: number;
    totalRevenue: number;
    grossProfit: number;
    marginPct: number;
    marginBadge: MarginHealthBadge;
  };
  rows: ProductPerformanceRowDto[];
}

export interface ProductSeriesPointDto {
  date: string;
  label: string;
  unitsSold: number;
  totalRevenue: number;
  grossProfit: number;
}

export interface ProductSeriesResultDto {
  productKey: string;
  title: string;
  period: AnalyticsPeriodMetaDto;
  series: ProductSeriesPointDto[];
}

export interface AnalyticsAuditInput {
  userId: string;
  eventType: AnalyticsAuditEventType;
  ipAnonymized?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AnalyticsOrdersQuery {
  from: Date;
  to: Date;
  channel?: AnalyticsChannelFilter;
  connectionId?: string;
}

export interface AnalyticsRepository {
  listValidOrders(
    userId: string,
    query: AnalyticsOrdersQuery
  ): Promise<AnalyticsOrderRow[]>;
  listUserConnections(userId: string): Promise<AnalyticsConnectionSummaryDto[]>;
  createAuditLog(input: AnalyticsAuditInput): Promise<void>;
}

export const CHANNEL_DISPLAY_LABEL: Record<
  MarketplaceChannel | "MANUAL",
  string
> = {
  MERCADO_LIVRE: "Mercado Livre",
  SHOPEE: "Shopee",
  TIKTOK_SHOP: "TikTok Shop",
  MANUAL: "Venda Manual",
};
