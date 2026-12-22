import { z } from "zod";
import { assertSafeImageUrl } from "@/lib/storage/image-validation";

export const MAX_LISTING_IMAGES = 8;

export type CatalogListingStatus =
  | "NOT_CONNECTED"
  | "CONNECTED"
  | "ARCHIVED";

export type ManagementItemSource = "OWN" | "DROPSHIPPING";

export type DuplicateImportPolicy = "UPSERT" | "SKIP";

export interface VariationAttributeDefinition {
  name: string;
  values: string[];
}

export interface ProductVariantRecord {
  id: string;
  productId: string;
  userId: string;
  variantSku: string;
  label: string;
  attributes: Record<string, string>;
  costPrice: number | null;
  extraCost: number | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PublicProductVariantDto {
  id: string;
  variantSku: string;
  label: string;
  attributes: Record<string, string>;
  costPrice: number | null;
  extraCost: number | null;
  effectiveCostPrice: number;
  effectiveExtraCost: number;
  imageUrl: string | null;
}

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
  variationAttributes: VariationAttributeDefinition[];
  variants: ProductVariantRecord[];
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
  variationAttributes: VariationAttributeDefinition[];
  variants: PublicProductVariantDto[];
  linkedListingsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogListingItemRecord {
  id: string;
  listingId: string;
  sourceType: ManagementItemSource;
  internalProductId: string | null;
  productVariantId: string | null;
  dropshippingProductId: string | null;
  supplierVariantId: string | null;
  quantity: number;
  salePrice: number | null;
  stockQuantity: number | null;
  sortOrder: number;
}

export interface CatalogListingLinkedProductSummaryDto {
  listingItemId?: string;
  id: string;
  productVariantId: string | null;
  supplierVariantId?: string | null;
  variantSku: string | null;
  variantLabel: string | null;
  variantAttributes: Record<string, string> | null;
  sourceType: ManagementItemSource;
  internalSku: string | null;
  title: string;
  description?: string | null;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  quantity: number;
  salePrice: number | null;
  stockQuantity: number | null;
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
  imageUrls: string[];
  isKit: boolean;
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
  imageUrls: string[];
  isKit: boolean;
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
  rowType: "PRODUCT" | "VARIANT";
  parentSku: string | null;
  internalSku: string;
  title: string;
  costPrice: number | null;
  extraCost: number | null;
  imageUrl: string | null;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  attributes: Record<string, string> | null;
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

export interface ProductVariantInput {
  id?: string;
  variantSku: string;
  label: string;
  attributes: Record<string, string>;
  costPrice: number | null;
  extraCost: number | null;
  imageUrl: string | null;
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
  variationAttributes: VariationAttributeDefinition[];
  variants: ProductVariantInput[];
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
  variationAttributes?: VariationAttributeDefinition[];
  variants?: ProductVariantInput[];
}

export interface CreateListingData {
  userId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  imageUrls: string[];
  isKit: boolean;
  salePrice: number;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  items: Array<{
    sourceType: ManagementItemSource;
    internalProductId: string | null;
    productVariantId: string | null;
    dropshippingProductId: string | null;
    supplierVariantId?: string | null;
    quantity: number;
    salePrice: number | null;
    stockQuantity: number | null;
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
  imageUrls?: string[];
  isKit?: boolean;
  salePrice?: number;
  stockQuantity?: number;
  ownProductIds?: string[];
  dropshippingProductIds?: string[];
  items?: Array<{
    sourceType: ManagementItemSource;
    internalProductId: string | null;
    productVariantId: string | null;
    dropshippingProductId: string | null;
    supplierVariantId: string | null;
    quantity: number;
    salePrice: number | null;
    stockQuantity: number | null;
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
  findActiveVariantsBySkus(
    userId: string,
    skus: string[]
  ): Promise<ProductVariantRecord[]>;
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
      rowType: "PRODUCT" | "VARIANT";
      parentSku: string | null;
      internalSku: string;
      title: string;
      costPrice: number | null;
      extraCost: number | null;
      imageUrl: string | null;
      brand: string | null;
      ncm: string | null;
      weightKg: number | null;
      heightCm: number | null;
      widthCm: number | null;
      lengthCm: number | null;
      attributes: Record<string, string> | null;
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
      return assertSafeImageUrl(trimmed);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          err instanceof Error ? err.message : "URL de imagem inválida.",
      });
      return z.NEVER;
    }
  });

const safeImageUrlItem = z.string().transform((val, ctx) => {
  const trimmed = val.trim();
  if (!trimmed) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "URL da imagem não pode ser vazia.",
    });
    return z.NEVER;
  }
  try {
    return assertSafeImageUrl(trimmed);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err instanceof Error ? err.message : "URL de imagem inválida.",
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

const optionalNonNegativeMoney = (label: string) =>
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
      return Math.round(num * 100) / 100;
    });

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

export const variationAttributeDefinitionSchema = z.object({
  name: z.string().trim().min(1, "Nome do atributo obrigatório.").max(60),
  values: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Informe ao menos um valor para o atributo.")
    .max(50),
});

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  variantSku: z
    .string({ required_error: "SKU da variação é obrigatório." })
    .trim()
    .min(1, "SKU da variação é obrigatório.")
    .max(80, "SKU da variação deve ter no máximo 80 caracteres."),
  label: z.string().trim().max(150).optional(),
  attributes: z
    .record(z.string().trim().min(1), z.string().trim().min(1))
    .refine((obj) => Object.keys(obj).length > 0, {
      message: "Informe os atributos da variação.",
    }),
  costPrice: optionalNonNegativeMoney("Preço de custo da variação"),
  extraCost: optionalNonNegativeMoney("Custo extra da variação"),
  imageUrl: optionalSafeImageUrl,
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
      if (
        val === null ||
        val === undefined ||
        (typeof val === "string" && val.trim() === "")
      ) {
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
  heightCm: optionalPositiveMeasure("Altura Embalagem (cm)", 2),
  widthCm: optionalPositiveMeasure("Largura Embalagem (cm)", 2),
  lengthCm: optionalPositiveMeasure("Comprimento Embalagem (cm)", 2),
  variationAttributes: z
    .array(variationAttributeDefinitionSchema)
    .max(10, "Máximo de 10 eixos de variação.")
    .default([]),
  variants: z
    .array(productVariantInputSchema)
    .max(200, "Máximo de 200 variações por produto.")
    .default([]),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

const optionalVariantStockSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (
      val === null ||
      val === undefined ||
      (typeof val === "string" && val.trim() === "")
    ) {
      return null;
    }
    const num = typeof val === "string" ? Number(val.trim()) : val;
    if (!Number.isInteger(num) || num < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Estoque da variação deve ser um inteiro >= 0.",
      });
      return z.NEVER;
    }
    return num;
  })
  .optional();

export const listingOwnItemInputSchema = z.object({
  productId: z.string().uuid("Identificador de produto inválido."),
  productVariantId: z
    .string()
    .uuid("Identificador de variação inválido.")
    .nullable()
    .optional(),
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser inteira.")
    .min(1, "Quantidade mínima por item é 1.")
    .max(999, "Quantidade máxima por item é 999.")
    .default(1),
  salePrice: optionalNonNegativeMoney("Preço de venda da variação"),
  stockQuantity: optionalVariantStockSchema,
});

export const listingDropshippingItemInputSchema = z.object({
  productId: z.string().uuid("Identificador de produto de dropshipping inválido."),
  supplierVariantId: z
    .string()
    .uuid("Identificador de variação do fabricante inválido.")
    .nullable()
    .optional(),
  quantity: z.coerce
    .number()
    .int("Quantidade deve ser inteira.")
    .min(1, "Quantidade mínima por item é 1.")
    .max(999, "Quantidade máxima por item é 999.")
    .default(1),
  salePrice: optionalNonNegativeMoney("Preço de venda da variação"),
  stockQuantity: optionalVariantStockSchema,
});

const listingFieldsSchema = z.object({
  title: z
    .string({ required_error: "Título do anúncio é obrigatório." })
    .trim()
    .min(1, "Título do anúncio é obrigatório.")
    .max(255, "Título do anúncio deve ter no máximo 255 caracteres."),
  description: optionalTrimmedString(5000),
  imageUrl: optionalSafeImageUrl,
  imageUrls: z
    .array(safeImageUrlItem)
    .max(
      MAX_LISTING_IMAGES,
      `Cada anúncio pode ter no máximo ${MAX_LISTING_IMAGES} imagens.`
    )
    .optional(),
  isKit: z.boolean().optional(),
  salePrice: nonNegativeMoney("Preço de venda").default(0),
  stockQuantity: z.coerce
    .number({ invalid_type_error: "Estoque deve ser um número inteiro." })
    .int("Estoque deve ser um número inteiro.")
    .min(0, "Estoque deve ser maior ou igual a zero.")
    .default(0),
  ownProducts: z.array(listingOwnItemInputSchema).default([]),
  dropshippingProducts: z.array(listingDropshippingItemInputSchema).default([]),
  dropshippingProductIds: z.array(z.string().uuid()).default([]),
  brand: optionalTrimmedString(120),
  ncm: optionalTrimmedString(20),
  weightKg: optionalPositiveMeasure("Peso (kg)", 3),
  heightCm: optionalPositiveMeasure("Altura Embalagem (cm)", 2),
  widthCm: optionalPositiveMeasure("Largura Embalagem (cm)", 2),
  lengthCm: optionalPositiveMeasure("Comprimento Embalagem (cm)", 2),
  syncSingleProductAttributes: z.boolean().optional(),
});

export const createListingSchema = listingFieldsSchema.superRefine((val, ctx) => {
  if (
    val.ownProducts.length === 0 &&
    val.dropshippingProducts.length === 0 &&
    val.dropshippingProductIds.length === 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["ownProducts"],
      message:
        "Selecione ao menos 1 produto próprio ou de dropshipping para criar o anúncio.",
    });
  }
});

export const updateListingSchema = listingFieldsSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Informe ao menos um campo para atualizar o anúncio.",
  });

export const listingConnectionStatusSchema = z.object({
  status: z.enum(["NOT_CONNECTED", "CONNECTED"]),
});

export const importRowSchema = z
  .object({
    rowType: z.enum(["PRODUCT", "VARIANT"]).default("PRODUCT"),
    parentSku: optionalTrimmedString(80),
    internalSku: z.string().trim().min(1).max(80),
    title: z.string().trim().max(255).default(""),
    costPrice: optionalNonNegativeMoney("Preço de custo"),
    extraCost: optionalNonNegativeMoney("Custo extra"),
    imageUrl: optionalSafeImageUrl,
    brand: optionalTrimmedString(120),
    ncm: optionalTrimmedString(20),
    weightKg: optionalPositiveMeasure("Peso (kg)", 3),
    heightCm: optionalPositiveMeasure("Altura Embalagem (cm)", 2),
    widthCm: optionalPositiveMeasure("Largura Embalagem (cm)", 2),
    lengthCm: optionalPositiveMeasure("Comprimento Embalagem (cm)", 2),
    attributes: z
      .record(z.string().trim().min(1), z.string().trim().min(1))
      .nullable()
      .default(null),
  })
  .superRefine((row, ctx) => {
    if (row.rowType === "PRODUCT") {
      if (!row.title.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Título obrigatório.",
        });
      }
      if (row.costPrice === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Preço de custo obrigatório.",
        });
      }
    } else {
      if (!row.parentSku) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "sku_pai obrigatório para variação.",
        });
      }
      if (!row.attributes || Object.keys(row.attributes).length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "variacao_atributos obrigatório para variação (ex.: Cor=Preto;Tamanho=P).",
        });
      }
    }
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

export function sanitizeSpreadsheetTextCell(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (DANGEROUS_FORMULA_PREFIX_RE.test(trimmed)) {
    return trimmed.replace(/^[=+\-@\t\r]+/, "").trim();
  }
  return trimmed;
}

export function escapeFormulaCellForExport(raw: string): string {
  if (DANGEROUS_FORMULA_PREFIX_RE.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

export function normalizeListingImageUrls(
  imageUrls?: string[] | null,
  imageUrl?: string | null
): string[] {
  if (imageUrls && imageUrls.length > 0) {
    return Array.from(new Set(imageUrls)).slice(0, MAX_LISTING_IMAGES);
  }
  if (imageUrl && imageUrl.trim().length > 0) {
    return [imageUrl.trim()];
  }
  return [];
}

export function formatVariantLabel(
  attributes: Record<string, string>,
  explicitLabel?: string | null
): string {
  const trimmed = explicitLabel?.trim();
  if (trimmed) return trimmed;
  return Object.values(attributes).join(" / ");
}

export interface AttributeInheritableProduct {
  id: string;
  costPrice: number;
  extraCost?: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
}

export function resolveListingAttributes(params: {
  isKit: boolean;
  products: Array<{
    sourceKey?: string;
    product: AttributeInheritableProduct;
    variant?: { costPrice: number | null; extraCost: number | null } | null;
    quantity: number;
  }>;
  input: {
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
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  totalProductCost: number;
} {
  const distinctProductKeys = Array.from(
    new Set(params.products.map((p) => p.sourceKey ?? p.product.id))
  );

  // Anúncio unitário (1 único produto pai sem modo kit e cada item com qtd 1) herda características do Produto pai.
  // Kits (>1 produtos ou múltiplas variações no mesmo pacote como kit de 3 camisetas) usam preenchimento no Anúncio.
  const isSingleProduct =
    !params.isKit &&
    distinctProductKeys.length === 1 &&
    params.products.every((p) => p.quantity === 1);

  const unitCosts = params.products.map((item) => {
    const cost = item.variant?.costPrice ?? item.product.costPrice;
    const extra = item.variant?.extraCost ?? item.product.extraCost ?? 0;
    return (cost + extra) * item.quantity;
  });

  const totalProductCost = isSingleProduct && params.products.length > 1
    ? Math.round(Math.min(...unitCosts) * 100) / 100
    : Math.round(unitCosts.reduce((acc, c) => acc + c, 0) * 100) / 100;

  if (isSingleProduct) {
    const single = params.products[0].product;
    return {
      isSingleProduct: true,
      inheritedFromProductId: single.id,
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
    brand: params.input.brand ?? null,
    ncm: params.input.ncm ?? null,
    weightKg: params.input.weightKg ?? null,
    heightCm: params.input.heightCm ?? null,
    widthCm: params.input.widthCm ?? null,
    lengthCm: params.input.lengthCm ?? null,
    totalProductCost,
  };
}

export function toPublicVariantDto(
  variant: ProductVariantRecord,
  parentProduct: Pick<InternalProductRecord, "costPrice" | "extraCost">
): PublicProductVariantDto {
  return {
    id: variant.id,
    variantSku: variant.variantSku,
    label: variant.label,
    attributes: variant.attributes,
    costPrice: variant.costPrice,
    extraCost: variant.extraCost,
    effectiveCostPrice: variant.costPrice ?? parentProduct.costPrice,
    effectiveExtraCost: variant.extraCost ?? parentProduct.extraCost,
    imageUrl: variant.imageUrl,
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
    variationAttributes: record.variationAttributes,
    variants: record.variants.map((v) => toPublicVariantDto(v, record)),
    linkedListingsCount,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
