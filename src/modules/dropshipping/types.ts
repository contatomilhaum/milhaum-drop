import { z } from "zod";
import { assertSafeImageUrl } from "@/lib/storage/image-validation";

export type SupplierVariantAvailability = "IN_STOCK" | "OUT_OF_STOCK";

export const MY_LISTINGS_PAGE_SIZE = 10;

export interface SupplierVariationAttributeDefinition {
  name: string;
  values: string[];
}

export interface SupplierVariantInventoryRecord {
  id: string;
  supplierProductId: string;
  variantName: string;
  variantSku: string;
  attributes: Record<string, string>;
  costPrice: number;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupplierProductRecord {
  id: string;
  supplierName: string;
  supplierSku: string;
  title: string;
  description: string | null;
  mainImageUrl: string | null;
  imageUrls: string[];
  baseCostPrice: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  hasVariants: boolean;
  variationAttributes: SupplierVariationAttributeDefinition[];
  stockQuantity: number;
  trackQuantity: boolean;
  active: boolean;
  variants: SupplierVariantInventoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSavedCatalogItemRecord {
  id: string;
  userId: string;
  supplierProductId: string;
  createdAt: Date;
}

export interface PublicSupplierVariantDto {
  id: string;
  variantName: string;
  variantSku: string;
  attributes: Record<string, string>;
  costPrice: number;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
  stockDisplay: string;
  inStock: boolean;
}

export interface PublicSupplierProductDto {
  id: string;
  supplierName: string;
  supplierSku: string;
  title: string;
  description: string | null;
  mainImageUrl: string | null;
  imageUrls: string[];
  baseCostPrice: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  hasVariants: boolean;
  variationAttributes: SupplierVariationAttributeDefinition[];
  stockQuantity: number;
  trackQuantity: boolean;
  stockSummaryLabel: string;
  inStock: boolean;
  isSavedInMyListings: boolean;
  savedAt: string | null;
  variants: PublicSupplierVariantDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CatalogPaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MyListingsPaginatedResult
  extends CatalogPaginatedResult<PublicSupplierProductDto> {
  totalAllSaved: number;
}

export interface DropshippingAuditLogInput {
  userId?: string | null;
  entityType: string;
  entityId?: string | null;
  eventType: string;
  ipAnonymized?: string | null;
  metadata?: Record<string, unknown>;
}

export interface UpsertSupplierVariantInput {
  variantName: string;
  variantSku: string;
  attributes: Record<string, string>;
  costPrice: number;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
}

export interface UpsertSupplierProductInput {
  supplierName: string;
  supplierSku: string;
  title: string;
  description: string | null;
  mainImageUrl: string | null;
  imageUrls: string[];
  baseCostPrice: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  hasVariants: boolean;
  variationAttributes: SupplierVariationAttributeDefinition[];
  stockQuantity: number;
  trackQuantity: boolean;
  active: boolean;
  variants: UpsertSupplierVariantInput[];
}

export interface DropshippingRepository {
  countActiveCatalogProducts(): Promise<number>;
  upsertCatalogProducts(items: UpsertSupplierProductInput[]): Promise<number>;
  listCatalogProducts(params: {
    userId: string;
    query: string;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: Array<{ product: SupplierProductRecord; savedAt: Date | null }>;
    total: number;
  }>;
  listSavedCatalogProducts(params: {
    userId: string;
    query: string;
    page: number;
    pageSize: number;
  }): Promise<{
    items: Array<{ product: SupplierProductRecord; savedAt: Date }>;
    total: number;
    totalAllSaved: number;
  }>;
  findActiveCatalogProductById(
    supplierProductId: string
  ): Promise<SupplierProductRecord | null>;
  findActiveCatalogProductDetailForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ product: SupplierProductRecord; savedAt: Date | null } | null>;
  findCatalogProductsByIds(
    supplierProductIds: string[]
  ): Promise<SupplierProductRecord[]>;
  saveCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ savedAt: Date }>;
  removeSavedCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<boolean>;
  createAuditLog(entry: DropshippingAuditLogInput): Promise<void>;
}

/**
 * Contrato de provedor externo opcional para sincronização futura do catálogo.
 * No MVP (1a), o módulo opera sobre a base própria do milhaum.
 */
export interface SupplierCatalogProvider {
  readonly providerName: string;
  fetchCatalogProducts(): Promise<UpsertSupplierProductInput[]>;
}

/**
 * Contratos de fronteira para o fluxo `Vendas > Meus Pedidos` (005-sales-abc-orders, 4e/5a).
 */
export interface SupplierOrderGuardRequirement {
  requireActiveSubscription: true;
  requireCompleteProfileCpf: true;
  requireAtomicStockValidation: true;
}

export interface SupplierOrderDraftInput {
  userId: string;
  supplierProductId: string;
  supplierVariantId: string | null;
  marketplaceOrderRef: string | null;
  quantity: number;
  recipientSummary: {
    recipientName: string;
    zipCode: string;
    street: string;
    number: string;
    complement?: string | null;
    neighborhood: string;
    city: string;
    state: string;
  };
}

export interface SupplierOrderDispatchHook {
  onSupplierOrderCreated(input: {
    orderId: string;
    userId: string;
    supplierName: string;
    variantSku: string;
    quantity: number;
  }): Promise<void>;
}

export interface SupplierStockReservationPort {
  reserveVariantStock(params: {
    supplierProductId: string;
    supplierVariantId: string | null;
    quantity: number;
  }): Promise<{ reserved: boolean; remainingQuantity: number }>;
}

export const catalogListQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z
    .union([z.literal(10), z.literal(25), z.literal(50), z.coerce.number()])
    .transform((v): 10 | 25 | 50 => {
      if (v === 25 || v === 50) return v;
      return 10;
    })
    .default(10),
});

export const myListingsQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .transform(() => MY_LISTINGS_PAGE_SIZE)
    .default(MY_LISTINGS_PAGE_SIZE),
});

export const saveCatalogItemSchema = z.object({
  supplierProductId: z
    .string({ required_error: "Informe o produto do catálogo." })
    .uuid("Identificador de produto inválido."),
});

export const supplierProductIdParamSchema = z
  .string()
  .uuid("Identificador de produto inválido.");

const safeImageUrlField = z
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
    { message: "URL de imagem inválida." }
  );

export const supplierProductUpsertSchema = z.object({
  supplierName: z.string().trim().min(1).max(150),
  supplierSku: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(255),
  description: z.string().trim().max(5000).nullable().default(null),
  mainImageUrl: safeImageUrlField.nullable().default(null),
  imageUrls: z.array(safeImageUrlField).max(8).default([]),
  baseCostPrice: z.coerce.number().min(0),
  brand: z.string().trim().max(120).nullable().default(null),
  ncm: z.string().trim().max(20).nullable().default(null),
  weightKg: z.coerce.number().positive().nullable().default(null),
  heightCm: z.coerce.number().positive().nullable().default(null),
  widthCm: z.coerce.number().positive().nullable().default(null),
  lengthCm: z.coerce.number().positive().nullable().default(null),
  hasVariants: z.boolean().default(false),
  variationAttributes: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        values: z.array(z.string().trim().min(1).max(60)).min(1),
      })
    )
    .default([]),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  trackQuantity: z.boolean().default(true),
  active: z.boolean().default(true),
  variants: z
    .array(
      z.object({
        variantName: z.string().trim().min(1).max(150),
        variantSku: z.string().trim().min(1).max(80),
        attributes: z.record(z.string().trim().min(1), z.string().trim().min(1)),
        costPrice: z.coerce.number().min(0),
        trackQuantity: z.boolean().default(true),
        quantity: z.coerce.number().int().min(0).default(0),
        availabilityStatus: z
          .enum(["IN_STOCK", "OUT_OF_STOCK"])
          .default("IN_STOCK"),
      })
    )
    .default([]),
});

export function formatVariantStockDisplay(variant: {
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
}): { stockDisplay: string; inStock: boolean } {
  const isOut =
    variant.availabilityStatus === "OUT_OF_STOCK" ||
    (variant.trackQuantity && variant.quantity <= 0);
  if (isOut) {
    return { stockDisplay: "Esgotado", inStock: false };
  }
  if (!variant.trackQuantity) {
    return { stockDisplay: "Sim", inStock: true };
  }
  return { stockDisplay: String(variant.quantity), inStock: true };
}

export function computeAggregatedStockInfo(product: {
  hasVariants: boolean;
  trackQuantity: boolean;
  stockQuantity: number;
  variants: Array<{
    trackQuantity: boolean;
    quantity: number;
    availabilityStatus: SupplierVariantAvailability;
  }>;
}): { stockQuantity: number; stockSummaryLabel: string; inStock: boolean } {
  if (product.hasVariants && product.variants.length > 0) {
    const inStockVariants = product.variants.filter((v) => {
      const { inStock } = formatVariantStockDisplay(v);
      return inStock;
    });
    const totalQty = inStockVariants.reduce(
      (acc, v) => acc + (v.trackQuantity ? Math.max(0, v.quantity) : 1),
      0
    );
    if (inStockVariants.length === 0) {
      return {
        stockQuantity: 0,
        stockSummaryLabel: "Esgotado",
        inStock: false,
      };
    }
    const allUntracked = inStockVariants.every((v) => !v.trackQuantity);
    return {
      stockQuantity: totalQty,
      stockSummaryLabel: allUntracked
        ? `${inStockVariants.length} opção(ões) disponível(is)`
        : `${totalQty} un. (${inStockVariants.length}/${product.variants.length} variações)`,
      inStock: true,
    };
  }

  if (product.trackQuantity && product.stockQuantity <= 0) {
    return { stockQuantity: 0, stockSummaryLabel: "Esgotado", inStock: false };
  }
  if (!product.trackQuantity) {
    return {
      stockQuantity: Math.max(1, product.stockQuantity),
      stockSummaryLabel: "Disponível",
      inStock: true,
    };
  }
  return {
    stockQuantity: product.stockQuantity,
    stockSummaryLabel: `${product.stockQuantity} un.`,
    inStock: true,
  };
}

export function toPublicSupplierVariantDto(
  variant: SupplierVariantInventoryRecord
): PublicSupplierVariantDto {
  const { stockDisplay, inStock } = formatVariantStockDisplay(variant);
  return {
    id: variant.id,
    variantName: variant.variantName,
    variantSku: variant.variantSku,
    attributes: variant.attributes,
    costPrice: variant.costPrice,
    trackQuantity: variant.trackQuantity,
    quantity: variant.quantity,
    availabilityStatus: inStock ? variant.availabilityStatus : "OUT_OF_STOCK",
    stockDisplay,
    inStock,
  };
}

export function toPublicSupplierProductDto(
  record: SupplierProductRecord,
  savedAt: Date | null
): PublicSupplierProductDto {
  const variants = record.variants.map(toPublicSupplierVariantDto);
  const aggregated = computeAggregatedStockInfo({
    hasVariants: record.hasVariants,
    trackQuantity: record.trackQuantity,
    stockQuantity: record.stockQuantity,
    variants: record.variants,
  });

  const galleryImages = Array.from(
    new Set(
      [record.mainImageUrl, ...record.imageUrls].filter(
        (url): url is string => Boolean(url && url.trim().length > 0)
      )
    )
  );

  return {
    id: record.id,
    supplierName: record.supplierName,
    supplierSku: record.supplierSku,
    title: record.title,
    description: record.description,
    mainImageUrl: galleryImages[0] ?? null,
    imageUrls: galleryImages,
    baseCostPrice: record.baseCostPrice,
    brand: record.brand,
    ncm: record.ncm,
    weightKg: record.weightKg,
    heightCm: record.heightCm,
    widthCm: record.widthCm,
    lengthCm: record.lengthCm,
    hasVariants: record.hasVariants,
    variationAttributes: record.variationAttributes,
    stockQuantity: aggregated.stockQuantity,
    trackQuantity: record.trackQuantity,
    stockSummaryLabel: aggregated.stockSummaryLabel,
    inStock: aggregated.inStock,
    isSavedInMyListings: savedAt !== null,
    savedAt: savedAt ? savedAt.toISOString() : null,
    variants,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
