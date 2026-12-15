import { AppError } from "@/lib/http/error-response";
import { ManagementAuditService } from "./audit.service";
import {
  createProductSchema,
  formatVariantLabel,
  listQuerySchema,
  toPublicInternalProductDto,
  updateProductSchema,
  type ManagementRepository,
  type PaginatedResult,
  type ProductVariantInput,
  type PublicInternalProductDto,
  type VariationAttributeDefinition,
} from "./types";

function slugifySkuPart(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toUpperCase()
    .slice(0, 8);
}

function buildVariantsFromAxes(
  internalSku: string,
  axes: VariationAttributeDefinition[]
): ProductVariantInput[] {
  if (axes.length === 0) return [];
  let combos: Array<Record<string, string>> = [{}];
  for (const axis of axes) {
    const next: Array<Record<string, string>> = [];
    for (const combo of combos) {
      for (const val of axis.values) {
        next.push({ ...combo, [axis.name]: val });
      }
    }
    combos = next;
  }

  return combos.map((attributes, idx) => {
    const suffix = Object.values(attributes)
      .map(slugifySkuPart)
      .filter(Boolean)
      .join("-");
    return {
      variantSku: suffix ? `${internalSku}-${suffix}` : `${internalSku}-V${idx + 1}`,
      label: formatVariantLabel(attributes),
      attributes,
      costPrice: null,
      extraCost: null,
      imageUrl: null,
    };
  });
}

export class ProductService {
  constructor(
    private readonly repo: ManagementRepository,
    private readonly audit: ManagementAuditService
  ) {}

  private async validateProductAndVariantSkus(params: {
    userId: string;
    excludeProductId?: string;
    internalSku: string;
    variants: ProductVariantInput[];
  }): Promise<void> {
    const parentSkuLower = params.internalSku.trim().toLowerCase();
    const seenVariantSkus = new Set<string>();

    for (const v of params.variants) {
      const vSkuLower = v.variantSku.trim().toLowerCase();
      if (vSkuLower === parentSkuLower) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "variants",
          message: `O SKU da variação "${v.variantSku}" não pode ser igual ao SKU Interno do produto pai.`,
        });
      }
      if (seenVariantSkus.has(vSkuLower)) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "variants",
          message: `SKU de variação duplicado no mesmo produto: "${v.variantSku}".`,
        });
      }
      seenVariantSkus.add(vSkuLower);
    }

    const allSkus = [
      params.internalSku,
      ...params.variants.map((v) => v.variantSku),
    ];

    const [existingProducts, existingVariants] = await Promise.all([
      this.repo.findActiveProductsBySkus(params.userId, allSkus),
      this.repo.findActiveVariantsBySkus(params.userId, allSkus),
    ]);

    for (const prod of existingProducts) {
      if (prod.id !== params.excludeProductId) {
        throw new AppError({
          status: 409,
          code: "PRODUCT_SKU_CONFLICT",
          field: "internalSku",
          message: `Já existe um produto ativo usando o SKU "${prod.internalSku}".`,
        });
      }
    }

    for (const variant of existingVariants) {
      if (variant.productId !== params.excludeProductId) {
        throw new AppError({
          status: 409,
          code: "PRODUCT_SKU_CONFLICT",
          field: "variants",
          message: `Já existe uma variação ativa usando o SKU "${variant.variantSku}".`,
        });
      }
    }
  }

  async listProducts(
    userId: string,
    rawQuery: unknown
  ): Promise<PaginatedResult<PublicInternalProductDto>> {
    const query = listQuerySchema.parse(rawQuery ?? {});
    const { items, total } = await this.repo.listProductsByUser({
      userId,
      query: query.q,
      page: query.page,
      pageSize: query.pageSize,
    });

    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    return {
      items: items.map((item) =>
        toPublicInternalProductDto(item, item.linkedListingsCount)
      ),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages,
    };
  }

  async createProduct(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicInternalProductDto> {
    const parsed = createProductSchema.parse(rawInput);

    const variationAttributes = parsed.variationAttributes ?? [];
    const rawVariants = parsed.variants ?? [];
    const normalizedVariants: ProductVariantInput[] =
      rawVariants.length > 0
        ? rawVariants.map((v) => ({
            id: v.id,
            variantSku: v.variantSku,
            label: formatVariantLabel(v.attributes, v.label),
            attributes: v.attributes,
            costPrice: v.costPrice ?? null,
            extraCost: v.extraCost ?? null,
            imageUrl: v.imageUrl ?? null,
          }))
        : buildVariantsFromAxes(parsed.internalSku, variationAttributes);

    await this.validateProductAndVariantSkus({
      userId,
      internalSku: parsed.internalSku,
      variants: normalizedVariants,
    });

    const created = await this.repo.createProduct({
      userId,
      internalSku: parsed.internalSku,
      title: parsed.title,
      imageUrl: parsed.imageUrl ?? null,
      costPrice: parsed.costPrice,
      extraCost: parsed.extraCost ?? 0,
      brand: parsed.brand ?? null,
      ncm: parsed.ncm ?? null,
      weightKg: parsed.weightKg ?? null,
      heightCm: parsed.heightCm ?? null,
      widthCm: parsed.widthCm ?? null,
      lengthCm: parsed.lengthCm ?? null,
      variationAttributes: parsed.variationAttributes ?? [],
      variants: normalizedVariants,
    });

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: created.id,
      eventType: "PRODUCT_CREATED",
      ipAddress,
      metadata: {
        internalSku: created.internalSku,
        variantsCount: created.variants.length,
      },
    });

    return toPublicInternalProductDto(created, 0);
  }

  async updateProduct(
    productId: string,
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicInternalProductDto> {
    const existing = await this.repo.findProductById(productId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto não encontrado.",
      });
    }

    const parsed = updateProductSchema.parse(rawInput);

    const effectiveSku = parsed.internalSku ?? existing.internalSku;
    const effectiveAxes =
      parsed.variationAttributes ?? existing.variationAttributes;

    let normalizedVariants: ProductVariantInput[] | undefined =
      parsed.variants !== undefined
        ? parsed.variants.map((v) => ({
            id: v.id,
            variantSku: v.variantSku,
            label: formatVariantLabel(v.attributes, v.label),
            attributes: v.attributes,
            costPrice: v.costPrice ?? null,
            extraCost: v.extraCost ?? null,
            imageUrl: v.imageUrl ?? null,
          }))
        : undefined;

    if (
      effectiveAxes.length > 0 &&
      ((normalizedVariants !== undefined && normalizedVariants.length === 0) ||
        (normalizedVariants === undefined && existing.variants.length === 0))
    ) {
      normalizedVariants = buildVariantsFromAxes(effectiveSku, effectiveAxes);
    }

    await this.validateProductAndVariantSkus({
      userId,
      excludeProductId: productId,
      internalSku: effectiveSku,
      variants:
        normalizedVariants ??
        existing.variants.map((v) => ({
          id: v.id,
          variantSku: v.variantSku,
          label: v.label,
          attributes: v.attributes,
          costPrice: v.costPrice,
          extraCost: v.extraCost,
          imageUrl: v.imageUrl,
        })),
    });

    const { variants: _ignoredVariants, ...restParsed } = parsed;
    void _ignoredVariants;

    const updated = await this.repo.updateProduct(productId, {
      ...restParsed,
      ...(normalizedVariants !== undefined
        ? { variants: normalizedVariants }
        : {}),
    });
    const linkedListingsCount =
      await this.repo.countLinkedListingsForProduct(productId);

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: productId,
      eventType: "PRODUCT_UPDATED",
      ipAddress,
      metadata: {
        internalSku: updated.internalSku,
        variantsCount: updated.variants.length,
        updatedFields: Object.keys(parsed),
      },
    });

    return toPublicInternalProductDto(updated, linkedListingsCount);
  }

  async deleteProduct(
    productId: string,
    userId: string,
    options: { confirmUnlink?: boolean },
    ipAddress: string | null | undefined
  ): Promise<{ deletedId: string; unlinkedListingsCount: number }> {
    const existing = await this.repo.findProductById(productId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto não encontrado.",
      });
    }

    const linkedCount =
      await this.repo.countLinkedListingsForProduct(productId);

    if (linkedCount > 0 && !options.confirmUnlink) {
      throw new AppError({
        status: 409,
        code: "PRODUCT_LINKED_TO_LISTINGS",
        message: `Este produto está vinculado a ${linkedCount} anúncio(s). Confirme para desvincular e excluir.`,
      });
    }

    await this.repo.softDeleteProductAndUnlink(productId);

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: productId,
      eventType: "PRODUCT_DELETED",
      ipAddress,
      metadata: {
        internalSku: existing.internalSku,
        unlinkedListingsCount: linkedCount,
      },
    });

    return {
      deletedId: productId,
      unlinkedListingsCount: linkedCount,
    };
  }
}
