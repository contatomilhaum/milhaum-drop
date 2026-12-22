import { AppError } from "@/lib/http/error-response";
import { computeAggregatedStockInfo } from "@/modules/dropshipping/types";
import {
  adminDropshippingActiveToggleSchema,
  adminDropshippingIdSchema,
  adminDropshippingListQuerySchema,
  adminDropshippingProductSaveSchema,
  type AdminDropshippingProductDto,
  type AdminDropshippingProductEntity,
  type AdminDropshippingProductsPageDto,
  type AdminDropshippingRepository,
} from "./dropshipping.types";

function toAdminDropshippingProductDto(
  entity: AdminDropshippingProductEntity
): AdminDropshippingProductDto {
  const agg = computeAggregatedStockInfo({
    hasVariants: entity.hasVariants,
    trackQuantity: entity.trackQuantity,
    stockQuantity: entity.stockQuantity,
    variants: entity.variants,
  });

  const gallery = Array.from(
    new Set(
      [entity.mainImageUrl, ...entity.imageUrls].filter(
        (u): u is string => Boolean(u && u.trim().length > 0)
      )
    )
  );

  return {
    id: entity.id,
    supplierName: entity.supplierName,
    supplierSku: entity.supplierSku,
    title: entity.title,
    description: entity.description,
    mainImageUrl: gallery[0] ?? null,
    imageUrls: gallery,
    baseCostPrice: entity.baseCostPrice,
    brand: entity.brand,
    ncm: entity.ncm,
    weightKg: entity.weightKg,
    heightCm: entity.heightCm,
    widthCm: entity.widthCm,
    lengthCm: entity.lengthCm,
    hasVariants: entity.hasVariants,
    variationAttributes: entity.variationAttributes,
    stockQuantity: agg.stockQuantity,
    trackQuantity: entity.trackQuantity,
    active: entity.active,
    inStock: agg.inStock,
    stockSummaryLabel: agg.stockSummaryLabel,
    counts: entity.counts,
    variants: entity.variants.map((v) => ({
      id: v.id,
      variantName: v.variantName,
      variantSku: v.variantSku,
      attributes: v.attributes,
      costPrice: v.costPrice,
      trackQuantity: v.trackQuantity,
      quantity: v.quantity,
      availabilityStatus: v.availabilityStatus,
      supplierOrdersCount: v.supplierOrdersCount,
    })),
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}

export class AdminDropshippingService {
  constructor(private readonly repo: AdminDropshippingRepository) {}

  async listProducts(rawQuery: unknown): Promise<AdminDropshippingProductsPageDto> {
    const query = adminDropshippingListQuerySchema.parse(rawQuery);
    const { items, total } = await this.repo.listProducts(query);
    return {
      items: items.map(toAdminDropshippingProductDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getProductById(rawId: string): Promise<AdminDropshippingProductDto> {
    const id = adminDropshippingIdSchema.parse(rawId);
    const entity = await this.repo.findProductById(id);
    if (!entity) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto de Dropshipping não encontrado.",
      });
    }
    return toAdminDropshippingProductDto(entity);
  }

  async createProduct(params: {
    actorUserId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductDto> {
    const input = adminDropshippingProductSaveSchema.parse(params.rawInput);
    const entity = await this.repo.createProductAndAudit({
      actorUserId: params.actorUserId,
      input,
      ipAnonymized: params.ipAnonymized,
    });
    return toAdminDropshippingProductDto(entity);
  }

  async updateProduct(params: {
    actorUserId: string;
    rawId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductDto> {
    const id = adminDropshippingIdSchema.parse(params.rawId);
    const input = adminDropshippingProductSaveSchema.parse(params.rawInput);
    const entity = await this.repo.updateProductAndAudit({
      actorUserId: params.actorUserId,
      id,
      input,
      ipAnonymized: params.ipAnonymized,
    });
    if (!entity) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto de Dropshipping não encontrado.",
      });
    }
    return toAdminDropshippingProductDto(entity);
  }

  async toggleProductActive(params: {
    actorUserId: string;
    rawId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<{
    product: AdminDropshippingProductDto;
    previousActive: boolean;
    changed: boolean;
  }> {
    const id = adminDropshippingIdSchema.parse(params.rawId);
    const { active } = adminDropshippingActiveToggleSchema.parse(params.rawInput);
    const result = await this.repo.toggleProductActiveAndAudit({
      actorUserId: params.actorUserId,
      id,
      active,
      ipAnonymized: params.ipAnonymized,
    });
    if (!result) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto de Dropshipping não encontrado.",
      });
    }
    return {
      product: toAdminDropshippingProductDto(result.product),
      previousActive: result.previousActive,
      changed: result.changed,
    };
  }

  async deleteProduct(params: {
    actorUserId: string;
    rawId: string;
    ipAnonymized: string | null;
  }): Promise<{ deleted: true; supplierSku: string }> {
    const id = adminDropshippingIdSchema.parse(params.rawId);
    const result = await this.repo.deleteProductIfUnlinkedAndAudit({
      actorUserId: params.actorUserId,
      id,
      ipAnonymized: params.ipAnonymized,
    });
    if (!result) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto de Dropshipping não encontrado.",
      });
    }
    return result;
  }

  async logImageUpload(params: {
    actorUserId: string;
    mimeType: string;
    sizeBytes: number;
    ipAnonymized: string | null;
  }): Promise<void> {
    await this.repo.logImageUpload(params);
  }
}
