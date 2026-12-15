import { z } from "zod";
import { validateSafeImageUrl } from "@/lib/storage/object-storage";

export type CatalogListingStatus =
  | "DRAFT"
  | "READY_FOR_INTEGRATION"
  | "ARCHIVED";

export type ManagementItemSource = "OWN" | "DROPSHIPPING";

export type DuplicateImportPolicy = "UPSERT" | "SKIP";

export interface InternalProductRecord {
  id: string;
  userId: string;
  internalSku: string;
  title: string;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PublicInternalProductDto {
  id: string;
  internalSku: string;
  title: string;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  linkedListingsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogListingItemRecord {
  id: string;
  listingId: string;
  sourceType: ManagementItemSource;
  internalProductId: string | null;
  dropshippingProductId: string | null;
  quantity: number;
  sortOrder: number;
}

export interface CatalogListingLinkedProductSummaryDto {
  id: string;
  sourceType: ManagementItemSource;
  internalSku: string | null;
  title: string;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  quantity: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
}

export interface CatalogListingRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: number;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  status: CatalogListingStatus;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  items: CatalogListingItemRecord[];
}

export interface PublicCatalogListingDto {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: number;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  linkedProducts: CatalogListingLinkedProductSummaryDto[];
  isSingleProduct: boolean;
  inheritedFromProductId: string | null;
  totalProductCost: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  status: CatalogListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: 10 | 25 | 50;
  totalPages: number;
}

export interface SpreadsheetParsedRow {
  rowNumber: number;
  internalSku: string;
  title: string;
  costPrice: number;
  extraCost: number;
  imageUrl: string | null;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  existsForUser: boolean;
}

export interface SpreadsheetRowError {
  rowNumber: number;
  internalSku: string | null;
  errors: string[];
}

export interface SpreadsheetPreviewResult {
  totalRows: number;
  validRowsCount: number;
  newSkusCount: number;
  existingSkusCount: number;
  invalidRowsCount: number;
  validRows: SpreadsheetParsedRow[];
  errors: SpreadsheetRowError[];
}

export interface SpreadsheetImportConfirmResult {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}

export interface ReadyListingSnapshot {
  listingId: string;
  userId: string;
  title: string;
  salePrice: string;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  brand: string | null;
  ncm: string | null;
  weightKg: string | null;
  heightCm: string | null;
  widthCm: string | null;
  lengthCm: string | null;
}

export interface ListingPublicationHook {
  onListingReadyForIntegration(snapshot: ReadyListingSnapshot): Promise<void>;
}

export interface ManagementAuditLogInput {
  userId: string | null;
  entityType: "PRODUCT" | "LISTING" | "IMPORT" | "UPLOAD";
  entityId?: string | null;
  eventType: string;
  ipAnonymized: string | null;
  metadata?: Record<string, unknown>;
}

export interface CreateProductData {
  userId: string;
  internalSku: string;
  title: string;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
}

export interface UpdateProductData {
  internalSku?: string;
  title?: string;
  imageUrl?: string | null;
  costPrice?: number;
  extraCost?: number;
  brand?: string | null;
  ncm?: string | null;
  weightKg?: number | null;
  heightCm?: number | null;
  widthCm?: number | null;
  lengthCm?: number | null;
}

export interface CreateListingData {
  userId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: number;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  items: Array<{
    sourceType: ManagementItemSource;
    internalProductId: string | null;
    dropshippingProductId: string | null;
    quantity: number;
    sortOrder: number;
  }>;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  status?: CatalogListingStatus;
}

export interface UpdateListingData {
  title?: string;
  description?: string | null;
  imageUrl?: string | null;
  salePrice?: number;
  stockQuantity?: number;
  ownProductIds?: string[];
  dropshippingProductIds?: string[];
  items?: Array<{
    sourceType: ManagementItemSource;
    internalProductId: string | null;
    dropshippingProductId: string | null;
    quantity: number;
    sortOrder: number;
  }>;
  brand?: string | null;
  ncm?: string | null;
  weightKg?: number | null;
  heightCm?: number | null;
  widthCm?: number | null;
  lengthCm?: number | null;
  status?: CatalogListingStatus;
}

export interface ManagementRepository {
  listProductsByUser(params: {
    userId: string;
    query?: string;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: Array<InternalProductRecord & { linkedListingsCount: number }>;
    total: number;
  }>;
  findProductById(id: string): Promise<InternalProductRecord | null>;
  findProductsByIdsForUser(
    userId: string,
    ids: string[]
  ): Promise<InternalProductRecord[]>;
  findActiveProductBySku(
    userId: string,
    internalSku: string
  ): Promise<InternalProductRecord | null>;
  findActiveProductsBySkus(
    userId: string,
    skus: string[]
  ): Promise<InternalProductRecord[]>;
  countLinkedListingsForProduct(productId: string): Promise<number>;
  createProduct(data: CreateProductData): Promise<InternalProductRecord>;
  updateProduct(
    id: string,
    data: UpdateProductData
  ): Promise<InternalProductRecord>;
  softDeleteProductAndUnlink(id: string): Promise<void>;
  applyBulkProductImport(params: {
    userId: string;
    rows: Array<{
      internalSku: string;
      title: string;
      costPrice: number;
      extraCost: number;
      imageUrl: string | null;
      brand: string | null;
      ncm: string | null;
      weightKg: number | null;
      heightCm: number | null;
      widthCm: number | null;
      lengthCm: number | null;
    }>;
    duplicatePolicy: DuplicateImportPolicy;
  }): Promise<SpreadsheetImportConfirmResult>;

  listListingsByUser(params: {
    userId: string;
    query?: string;
    status?: CatalogListingStatus;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: CatalogListingRecord[];
    total: number;
  }>;
  findListingById(id: string): Promise<CatalogListingRecord | null>;
  createListing(data: CreateListingData): Promise<CatalogListingRecord>;
  updateListing(id: string, data: UpdateListingData): Promise<CatalogListingRecord>;
  softDeleteListing(id: string): Promise<void>;
  recordAuditLog(input: ManagementAuditLogInput): Promise<void>;
}

const optionalTrimmedString = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `Máximo de ${max} caracteres.`,
    });

const optionalSafeImageUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    try {
      return validateSafeImageUrl(trimmed);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          err instanceof Error ? err.message : "URL de imagem inválida.",
      });
      return z.NEVER;
    }
  });

const nonNegativeMoney = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} deve ser um número válido.` })
    .finite(`${label} deve ser finito.`)
    .min(0, `${label} deve ser maior ou igual a zero.`)
    .transform((val) => Math.round(val * 100) / 100);

const optionalPositiveMeasure = (label: string, decimals: 2 | 3) =>
  z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val, ctx) => {
      if (val === null || val === undefined) return null;
      if (typeof val === "string" && val.trim() === "") return null;
      const num =
        typeof val === "string"
          ? Number(val.trim().replace(",", "."))
          : val;
      if (!Number.isFinite(num) || num < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} deve ser maior ou igual a zero.`,
        });
        return z.NEVER;
      }
      const factor = 10 ** decimals;
      return Math.round(num * factor) / factor;
    });

export const createProductSchema = z.object({
  internalSku: z
    .string({ required_error: "SKU Interno é obrigatório." })
    .trim()
    .min(1, "SKU Interno é obrigatório.")
    .max(80, "SKU Interno deve ter no máximo 80 caracteres."),
  title: z
    .string({ required_error: "Título é obrigatório." })
    .trim()
    .min(1, "Título é obrigatório.")
    .max(255, "Título deve ter no máximo 255 caracteres."),
  costPrice: nonNegativeMoney("Preço de custo"),
  extraCost: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val, ctx) => {
      if (val === null || val === undefined || (typeof val === "string" && val.trim() === "")) {
        return 0;
      }
      const num =
        typeof val === "string" ? Number(val.trim().replace(",", ".")) : val;
      if (!Number.isFinite(num) || num < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Custo extra deve ser maior ou igual a zero.",
        });
        return z.NEVER;
      }
      return Math.round(num * 100) / 100;
    }),
  imageUrl: optionalSafeImageUrl,
  brand: optionalTrimmedString(120),
  ncm: optionalTrimmedString(20),
  weightKg: optionalPositiveMeasure("Peso (kg)", 3),
  heightCm: optionalPositiveMeasure("Altura (cm)", 2),
  widthCm: optionalPositiveMeasure("Largura (cm)", 2),
  lengthCm: optionalPositiveMeasure("Comprimento (cm)", 2),
});

export const updateProductSchema = createProductSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: "Informe ao menos um campo para atualizar." }
);

export const listingOwnItemInputSchema = z.object({
  productId: z.string().uuid("Identificador de produto inválido."),
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser inteira.")
    .min(1, "Quantidade mínima por item é 1.")
    .max(999, "Quantidade máxima por item é 999.")
    .default(1),
});

export const createListingSchema = z.object({
  title: z
    .string({ required_error: "Título do anúncio é obrigatório." })
    .trim()
    .min(1, "Título do anúncio é obrigatório.")
    .max(255, "Título do anúncio deve ter no máximo 255 caracteres."),
  description: optionalTrimmedString(5000),
  imageUrl: optionalSafeImageUrl,
  salePrice: nonNegativeMoney("Preço de venda"),
  stockQuantity: z.coerce
    .number({ invalid_type_error: "Estoque deve ser um número inteiro." })
    .int("Estoque deve ser um número inteiro.")
    .min(0, "Estoque deve ser maior ou igual a zero."),
  ownProducts: z
    .array(listingOwnItemInputSchema)
    .min(1, "Selecione ao menos 1 produto próprio para criar o anúncio."),
  dropshippingProductIds: z
    .array(z.string().uuid())
    .max(0, "Seleção de produtos de dropshipping será liberada após o módulo Dropshipping.")
    .default([]),
  brand: optionalTrimmedString(120),
  ncm: optionalTrimmedString(20),
  weightKg: optionalPositiveMeasure("Peso (kg)", 3),
  heightCm: optionalPositiveMeasure("Altura (cm)", 2),
  widthCm: optionalPositiveMeasure("Largura (cm)", 2),
  lengthCm: optionalPositiveMeasure("Comprimento (cm)", 2),
  syncSingleProductAttributes: z.boolean().optional(),
});

export const updateListingSchema = createListingSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: "Informe ao menos um campo para atualizar o anúncio." }
);

export const listingReadySchema = z.object({
  status: z.enum(["DRAFT", "READY_FOR_INTEGRATION"]),
});

export const importRowSchema = z.object({
  internalSku: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(255),
  costPrice: nonNegativeMoney("Preço de custo"),
  extraCost: nonNegativeMoney("Custo extra").default(0),
  imageUrl: optionalSafeImageUrl,
  brand: optionalTrimmedString(120),
  ncm: optionalTrimmedString(20),
  weightKg: optionalPositiveMeasure("Peso (kg)", 3),
  heightCm: optionalPositiveMeasure("Altura (cm)", 2),
  widthCm: optionalPositiveMeasure("Largura (cm)", 2),
  lengthCm: optionalPositiveMeasure("Comprimento (cm)", 2),
});

export const confirmImportSchema = z.object({
  duplicatePolicy: z.enum(["UPSERT", "SKIP"]),
  rows: z
    .array(importRowSchema)
    .min(1, "Nenhuma linha válida para importar.")
    .max(5000, "Limite máximo de 5000 linhas por importação."),
});

export const listQuerySchema = z.object({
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

const DANGEROUS_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutraliza prefixos de formula injection em células textuais de planilhas.
 */
export function sanitizeSpreadsheetTextCell(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (DANGEROUS_FORMULA_PREFIX_RE.test(trimmed)) {
    return trimmed.replace(/^[=+\-@\t\r]+/, "").trim();
  }
  return trimmed;
}

/**
 * Protege célula textual na exportação de planilha modelo CSV/XLSX.
 */
export function escapeFormulaCellForExport(raw: string): string {
  if (DANGEROUS_FORMULA_PREFIX_RE.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

export function resolveListingAttributes(params: {
  products: Array<InternalProductRecord & { quantity: number }>;
  input: {
    imageUrl?: string | null;
    brand?: string | null;
    ncm?: string | null;
    weightKg?: number | null;
    heightCm?: number | null;
    widthCm?: number | null;
    lengthCm?: number | null;
  };
}): {
  isSingleProduct: boolean;
  inheritedFromProductId: string | null;
  imageUrl: string | null;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  totalProductCost: number;
} {
  const totalProductCost =
    Math.round(
      params.products.reduce(
        (acc, p) => acc + (p.costPrice + p.extraCost) * p.quantity,
        0
      ) * 100
    ) / 100;

  // Regra de herança: exatamente 1 produto único vinculado (com quantidade 1 ou única entrada de produto)
  const isSingleProduct =
    params.products.length === 1 && params.products[0].quantity === 1;

  if (isSingleProduct) {
    const single = params.products[0];
    return {
      isSingleProduct: true,
      inheritedFromProductId: single.id,
      imageUrl: params.input.imageUrl ?? single.imageUrl ?? null,
      brand: params.input.brand ?? single.brand ?? null,
      ncm: params.input.ncm ?? single.ncm ?? null,
      weightKg: params.input.weightKg ?? single.weightKg ?? null,
      heightCm: params.input.heightCm ?? single.heightCm ?? null,
      widthCm: params.input.widthCm ?? single.widthCm ?? null,
      lengthCm: params.input.lengthCm ?? single.lengthCm ?? null,
      totalProductCost,
    };
  }

  return {
    isSingleProduct: false,
    inheritedFromProductId: null,
    imageUrl: params.input.imageUrl ?? null,
    brand: params.input.brand ?? null,
    ncm: params.input.ncm ?? null,
    weightKg: params.input.weightKg ?? null,
    heightCm: params.input.heightCm ?? null,
    widthCm: params.input.widthCm ?? null,
    lengthCm: params.input.lengthCm ?? null,
    totalProductCost,
  };
}

export function toPublicInternalProductDto(
  record: InternalProductRecord,
  linkedListingsCount = 0
): PublicInternalProductDto {
  return {
    id: record.id,
    internalSku: record.internalSku,
    title: record.title,
    imageUrl: record.imageUrl,
    costPrice: record.costPrice,
    extraCost: record.extraCost,
    brand: record.brand,
    ncm: record.ncm,
    weightKg: record.weightKg,
    heightCm: record.heightCm,
    widthCm: record.widthCm,
    lengthCm: record.lengthCm,
    linkedListingsCount,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
