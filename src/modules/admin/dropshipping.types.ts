import { z } from "zod";
import { assertSafeImageUrl } from "@/lib/storage/image-validation";
import type {
  SupplierVariantAvailability,
  SupplierVariationAttributeDefinition,
} from "@/modules/dropshipping/types";

export const MAX_DROPSHIPPING_IMAGES = 8;

export interface AdminDropshippingLinkCounts {
  supplierOrders: number;
  listingItems: number;
  savedFavorites: number;
}

export interface AdminDropshippingVariantDto {
  id: string;
  variantName: string;
  variantSku: string;
  attributes: Record<string, string>;
  costPrice: number;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
  supplierOrdersCount: number;
}

export interface AdminDropshippingProductDto {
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
  inStock: boolean;
  stockSummaryLabel: string;
  counts: AdminDropshippingLinkCounts;
  variants: AdminDropshippingVariantDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminDropshippingProductsPageDto {
  items: AdminDropshippingProductDto[];
  total: number;
  page: number;
  pageSize: 10 | 20 | 50;
  totalPages: number;
}

export interface AdminSupplierPixDto {
  id: string;
  brandKey: string;
  brandName: string;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  logisticAddress: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDropshippingProductEntity {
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
  counts: AdminDropshippingLinkCounts;
  variants: Array<{
    id: string;
    supplierProductId: string;
    variantName: string;
    variantSku: string;
    attributes: Record<string, string>;
    costPrice: number;
    trackQuantity: boolean;
    quantity: number;
    availabilityStatus: SupplierVariantAvailability;
    supplierOrdersCount: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSupplierPixEntity {
  id: string;
  brandKey: string;
  brandName: string;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  logisticAddress: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminDropshippingListQuery {
  q: string;
  status: "ALL" | "ACTIVE" | "INACTIVE";
  availability: "ALL" | "IN_STOCK" | "OUT_OF_STOCK";
  page: number;
  pageSize: 10 | 20 | 50;
}

export interface AdminDropshippingVariantInput {
  id?: string;
  variantName: string;
  variantSku: string;
  attributes: Record<string, string>;
  costPrice: number;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
}

export interface AdminDropshippingProductSaveInput {
  supplierName: string;
  supplierSku: string;
  title: string;
  description: string | null;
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
  variants: AdminDropshippingVariantInput[];
}

export interface DropshippingImportParsedProduct {
  supplierSku: string;
  supplierName: string;
  brand: string | null;
  title: string;
  description: string | null;
  baseCostPrice: number;
  trackQuantity: boolean;
  stockQuantity: number;
  active: boolean;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  imageUrls: string[];
  variants: Array<{
    variantSku: string;
    variantName: string;
    attributes: Record<string, string>;
    costPrice: number;
    trackQuantity: boolean;
    quantity: number;
    availabilityStatus: SupplierVariantAvailability;
  }>;
}

export interface DropshippingImportRowError {
  rowNumber: number;
  sku: string | null;
  message: string;
}

export interface DropshippingImportPreviewRow {
  rowNumber: number;
  kind: "PRODUCT" | "VARIANT";
  action: "CREATE" | "UPDATE" | "ERROR";
  sku: string;
  parentSku: string | null;
  title: string;
  error: string | null;
}

export interface DropshippingImportPreviewResult {
  rows: DropshippingImportPreviewRow[];
  parsedProducts: DropshippingImportParsedProduct[];
  errors: DropshippingImportRowError[];
  summary: {
    createCount: number;
    updateCount: number;
    errorCount: number;
  };
}

export interface DropshippingImportConfirmResult {
  createdProducts: number;
  updatedProducts: number;
  createdVariants: number;
  updatedVariants: number;
}

export interface AdminDropshippingRepository {
  listProducts(query: AdminDropshippingListQuery): Promise<{
    items: AdminDropshippingProductEntity[];
    total: number;
  }>;
  findProductById(id: string): Promise<AdminDropshippingProductEntity | null>;
  findExistingSkus(params: {
    productSkus: string[];
    variantSkus: string[];
  }): Promise<{
    productSkuSet: Set<string>;
    variantSkuSet: Set<string>;
  }>;
  createProductAndAudit(params: {
    actorUserId: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity>;
  updateProductAndAudit(params: {
    actorUserId: string;
    id: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity | null>;
  toggleProductActiveAndAudit(params: {
    actorUserId: string;
    id: string;
    active: boolean;
    ipAnonymized: string | null;
  }): Promise<{
    product: AdminDropshippingProductEntity;
    previousActive: boolean;
    changed: boolean;
  } | null>;
  deleteProductIfUnlinkedAndAudit(params: {
    actorUserId: string;
    id: string;
    ipAnonymized: string | null;
  }): Promise<{ deleted: true; supplierSku: string } | null>;
  upsertImportedProductsAndAudit(params: {
    actorUserId: string;
    products: DropshippingImportParsedProduct[];
    ipAnonymized: string | null;
  }): Promise<DropshippingImportConfirmResult>;
  listSuppliers(): Promise<AdminSupplierPixEntity[]>;
  createSupplierAndAudit(params: {
    actorUserId: string;
    brandKey: string;
    brandName: string;
    pixKey: string;
    pixKeyMasked: string;
    merchantName: string;
    merchantCity: string;
    logisticAddress: string | null;
    active: boolean;
    ipAnonymized: string | null;
  }): Promise<AdminSupplierPixEntity>;
  updateSupplierAndAudit(params: {
    actorUserId: string;
    id: string;
    brandKey?: string;
    brandName?: string;
    pixKey?: string;
    pixKeyMasked?: string;
    merchantName?: string;
    merchantCity?: string;
    logisticAddress?: string | null;
    active?: boolean;
    ipAnonymized: string | null;
  }): Promise<AdminSupplierPixEntity | null>;
  logImageUpload(params: {
    actorUserId: string;
    mimeType: string;
    sizeBytes: number;
    ipAnonymized: string | null;
  }): Promise<void>;
}

export function maskPixKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "****";
  return `****${trimmed.slice(-4)}`;
}

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => {
      try {
        assertSafeImageUrl(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "URL de imagem inválida ou insegura." }
  );

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined || v === null) return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    })
    .refine((v) => v === null || v.length <= max, {
      message: `Máximo de ${max} caracteres.`,
    });

const optionalPositiveNumber = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    const normalized =
      typeof v === "string" ? v.trim().replace(",", ".") : String(v);
    const num = Number(normalized);
    return Number.isFinite(num) ? num : NaN;
  })
  .refine((v) => v === null || (Number.isFinite(v) && v > 0), {
    message: "Informe um número maior que zero.",
  });

export const adminDropshippingIdSchema = z
  .string({ required_error: "Identificador obrigatório." })
  .uuid("Identificador inválido.");

export const adminDropshippingListQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : ""))
    .refine((v) => v.length <= 120, {
      message: "A busca deve ter no máximo 120 caracteres.",
    }),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
  availability: z.enum(["ALL", "IN_STOCK", "OUT_OF_STOCK"]).default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((v): v is 10 | 20 | 50 => v === 10 || v === 20 || v === 50, {
      message: "Tamanho de página deve ser 10, 20 ou 50.",
    })
    .default(20),
});

export const adminDropshippingVariantSchema = z.object({
  id: z.string().uuid().optional(),
  variantName: z.string().trim().min(1, "Informe o nome da variação.").max(150),
  variantSku: z.string().trim().min(1, "Informe o SKU da variação.").max(80),
  attributes: z
    .record(z.string().trim().min(1), z.string().trim().min(1))
    .default({}),
  costPrice: z.coerce
    .number()
    .min(0, "Custo da variação não pode ser negativo."),
  trackQuantity: z.boolean().default(true),
  quantity: z.coerce.number().int().min(0, "Estoque não pode ser negativo.").default(0),
  availabilityStatus: z
    .enum(["IN_STOCK", "OUT_OF_STOCK"])
    .default("IN_STOCK"),
});

export const adminDropshippingProductSaveSchema = z
  .object({
    supplierName: z.string().trim().min(1, "Informe o fornecedor.").max(150),
    supplierSku: z
      .string()
      .trim()
      .min(1, "Informe o SKU do produto.")
      .max(80),
    title: z.string().trim().min(1, "Informe o título do produto.").max(255),
    description: optionalTrimmedString(5000),
    imageUrls: z
      .array(safeImageUrlSchema)
      .max(
        MAX_DROPSHIPPING_IMAGES,
        `O produto pode ter no máximo ${MAX_DROPSHIPPING_IMAGES} imagens.`
      )
      .default([]),
    baseCostPrice: z.coerce
      .number()
      .min(0, "Custo base não pode ser negativo."),
    brand: optionalTrimmedString(120),
    ncm: optionalTrimmedString(20),
    weightKg: optionalPositiveNumber,
    heightCm: optionalPositiveNumber,
    widthCm: optionalPositiveNumber,
    lengthCm: optionalPositiveNumber,
    hasVariants: z.boolean().default(false),
    variationAttributes: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(60),
          values: z.array(z.string().trim().min(1).max(60)).min(1),
        })
      )
      .default([]),
    stockQuantity: z.coerce
      .number()
      .int()
      .min(0, "Estoque não pode ser negativo.")
      .default(0),
    trackQuantity: z.boolean().default(true),
    active: z.boolean().default(true),
    variants: z.array(adminDropshippingVariantSchema).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.hasVariants && data.variants.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["variants"],
        message: "Adicione pelo menos 1 variação ou desative a opção de variações.",
      });
    }

    const seen = new Set<string>();
    for (const v of data.variants) {
      const key = v.variantSku.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants"],
          message: `SKU de variação duplicado no formulário: ${v.variantSku}.`,
        });
      }
      seen.add(key);
    }
  });

export const adminDropshippingActiveToggleSchema = z.object({
  active: z.boolean(),
});

export const adminSupplierPixCreateSchema = z.object({
  brandName: z.string().trim().min(1, "Informe o nome do fornecedor/marca.").max(120),
  pixKey: z.string().trim().min(1, "Informe a chave PIX.").max(140),
  merchantName: z.string().trim().min(1, "Informe o nome do recebedor.").max(60),
  merchantCity: z.string().trim().min(1).max(40).default("BRASIL"),
  logisticAddress: optionalTrimmedString(300),
  active: z.boolean().default(true),
});

export const adminSupplierPixUpdateSchema = z
  .object({
    brandName: z.string().trim().min(1).max(120).optional(),
    pixKey: z.string().trim().min(1).max(140).optional(),
    merchantName: z.string().trim().min(1).max(60).optional(),
    merchantCity: z.string().trim().min(1).max(40).optional(),
    logisticAddress: z
      .string()
      .optional()
      .nullable()
      .transform((v) => {
        if (v === undefined) return undefined;
        if (v === null) return null;
        const t = v.trim();
        return t.length > 0 ? t : null;
      })
      .refine((v) => v === undefined || v === null || v.length <= 300, {
        message: "O endereço logístico deve ter no máximo 300 caracteres.",
      }),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Informe pelo menos um campo para atualizar.",
  });

export const adminDropshippingImportConfirmSchema = z.object({
  parsedProducts: z
    .array(
      z.object({
        supplierSku: z.string().trim().min(1).max(80),
        supplierName: z.string().trim().min(1).max(150),
        brand: z.string().trim().max(120).nullable(),
        title: z.string().trim().min(1).max(255),
        description: z.string().trim().max(5000).nullable(),
        baseCostPrice: z.coerce.number().min(0),
        trackQuantity: z.boolean(),
        stockQuantity: z.coerce.number().int().min(0),
        active: z.boolean(),
        ncm: z.string().trim().max(20).nullable(),
        weightKg: z.number().positive().nullable(),
        heightCm: z.number().positive().nullable(),
        widthCm: z.number().positive().nullable(),
        lengthCm: z.number().positive().nullable(),
        imageUrls: z.array(safeImageUrlSchema).max(MAX_DROPSHIPPING_IMAGES),
        variants: z.array(
          z.object({
            variantSku: z.string().trim().min(1).max(80),
            variantName: z.string().trim().min(1).max(150),
            attributes: z.record(z.string(), z.string()),
            costPrice: z.coerce.number().min(0),
            trackQuantity: z.boolean(),
            quantity: z.coerce.number().int().min(0),
            availabilityStatus: z.enum(["IN_STOCK", "OUT_OF_STOCK"]),
          })
        ),
      })
    )
    .min(1, "Nenhum produto válido para importar."),
});
