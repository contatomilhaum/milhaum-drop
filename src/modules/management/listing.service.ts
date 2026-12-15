import { AppError } from "@/lib/http/error-response";
import { ManagementAuditService } from "./audit.service";
import {
  createListingSchema,
  listQuerySchema,
  listingReadySchema,
  normalizeListingImageUrls,
  resolveListingAttributes,
  updateListingSchema,
  type CatalogListingLinkedProductSummaryDto,
  type CatalogListingRecord,
  type CatalogListingStatus,
  type InternalProductRecord,
  type ListingPublicationHook,
  type ManagementRepository,
  type PaginatedResult,
  type ProductVariantRecord,
  type PublicCatalogListingDto,
  type ReadyListingSnapshot,
} from "./types";

function formatDecimalForHook(
  value: number | null | undefined,
  decimals: 2 | 3
): string | null {
  if (value === null || value === undefined) return null;
  return value.toFixed(decimals);
}

/**
 * Implementação padrão sem chamadas externas aos marketplaces nesta entrega.
 */
export class NoopListingPublicationHook implements ListingPublicationHook {
  async onListingReadyForIntegration(): Promise<void> {
    // Intencionalmente vazio em 003-product-listing-management.
  }
}

interface ResolvedOwnSelectionItem {
  product: InternalProductRecord;
  variant: ProductVariantRecord | null;
  quantity: number;
  salePrice: number | null;
  stockQuantity: number | null;
}

export class ListingService {
  constructor(
    private readonly repo: ManagementRepository,
    private readonly audit: ManagementAuditService,
    private readonly publicationHook: ListingPublicationHook
  ) {}

  private async toPublicDto(
    record: CatalogListingRecord,
    productsById?: Map<string, InternalProductRecord>
  ): Promise<PublicCatalogListingDto> {
    let resolvedMap = productsById;
    if (!resolvedMap) {
      const ownIds = Array.from(
        new Set(
          record.items
            .map((it) => it.internalProductId)
            .filter((id): id is string => Boolean(id))
        )
      );
      const loaded = await this.repo.findProductsByIdsForUser(
        record.userId,
        ownIds
      );
      resolvedMap = new Map(loaded.map((p) => [p.id, p]));
    }

    const linkedProducts: CatalogListingLinkedProductSummaryDto[] = [];
    const itemsForCalc: Array<{
      product: InternalProductRecord;
      variant: ProductVariantRecord | null;
      quantity: number;
    }> = [];

    for (const item of record.items) {
      if (item.sourceType === "OWN" && item.internalProductId) {
        const prod = resolvedMap.get(item.internalProductId);
        if (prod) {
          const variant = item.productVariantId
            ? prod.variants.find((v) => v.id === item.productVariantId) ?? null
            : null;
          itemsForCalc.push({
            product: prod,
            variant,
            quantity: item.quantity,
          });
          linkedProducts.push({
            id: prod.id,
            productVariantId: variant?.id ?? item.productVariantId ?? null,
            variantSku: variant?.variantSku ?? null,
            variantLabel: variant?.label ?? null,
            variantAttributes: variant?.attributes ?? null,
            sourceType: "OWN",
            internalSku: prod.internalSku,
            title: prod.title,
            imageUrl: variant?.imageUrl ?? prod.imageUrl,
            costPrice: variant?.costPrice ?? prod.costPrice,
            extraCost: variant?.extraCost ?? prod.extraCost,
            quantity: item.quantity,
            salePrice: item.salePrice,
            stockQuantity: item.stockQuantity,
            brand: prod.brand,
            ncm: prod.ncm,
            weightKg: prod.weightKg,
            heightCm: prod.heightCm,
            widthCm: prod.widthCm,
            lengthCm: prod.lengthCm,
          });
        }
      }
    }

    const dropshippingCount = (record.dropshippingProductIds ?? []).length;
    const distinctOwnIds = Array.from(
      new Set(itemsForCalc.map((i) => i.product.id))
    );
    const isSingleProduct =
      !record.isKit &&
      dropshippingCount === 0 &&
      distinctOwnIds.length === 1 &&
      itemsForCalc.every((i) => i.quantity === 1);

    const unitCosts = itemsForCalc.map((item) => {
      const c = item.variant?.costPrice ?? item.product.costPrice;
      const e = item.variant?.extraCost ?? item.product.extraCost;
      return (c + e) * item.quantity;
    });

    const totalProductCost =
      itemsForCalc.length === 0
        ? 0
        : isSingleProduct && itemsForCalc.length > 1
        ? Math.round(Math.min(...unitCosts) * 100) / 100
        : Math.round(unitCosts.reduce((acc, c) => acc + c, 0) * 100) / 100;

    return {
      id: record.id,
      title: record.title,
      description: record.description,
      imageUrl: record.imageUrls[0] ?? record.imageUrl ?? null,
      imageUrls: record.imageUrls,
      isKit: record.isKit,
      salePrice: record.salePrice,
      stockQuantity: record.stockQuantity,
      ownProductIds: record.ownProductIds,
      dropshippingProductIds: record.dropshippingProductIds ?? [],
      linkedProducts,
      isSingleProduct,
      inheritedFromProductId: isSingleProduct ? distinctOwnIds[0] : null,
      totalProductCost,
      brand: record.brand,
      ncm: record.ncm,
      weightKg: record.weightKg,
      heightCm: record.heightCm,
      widthCm: record.widthCm,
      lengthCm: record.lengthCm,
      status: record.status,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  async listListings(
    userId: string,
    rawQuery: unknown
  ): Promise<PaginatedResult<PublicCatalogListingDto>> {
    const baseQuery = listQuerySchema.parse(rawQuery ?? {});
    const rawObj = (rawQuery ?? {}) as Record<string, unknown>;
    const rawStatus =
      typeof rawObj.status === "string" &&
      ["DRAFT", "READY_FOR_INTEGRATION", "ARCHIVED"].includes(rawObj.status)
        ? (rawObj.status as CatalogListingStatus)
        : undefined;

    const { items, total } = await this.repo.listListingsByUser({
      userId,
      query: baseQuery.q,
      status: rawStatus,
      page: baseQuery.page,
      pageSize: baseQuery.pageSize,
    });

    const allOwnIds = Array.from(
      new Set(
        items.flatMap((l) =>
          l.items
            .map((it) => it.internalProductId)
            .filter((id): id is string => Boolean(id))
        )
      )
    );
    const loadedProducts = await this.repo.findProductsByIdsForUser(
      userId,
      allOwnIds
    );
    const productsById = new Map(loadedProducts.map((p) => [p.id, p]));

    const dtos = await Promise.all(
      items.map((item) => this.toPublicDto(item, productsById))
    );

    return {
      items: dtos,
      total,
      page: baseQuery.page,
      pageSize: baseQuery.pageSize,
      totalPages: Math.max(1, Math.ceil(total / baseQuery.pageSize)),
    };
  }

  private async loadAndValidateOwnItems(
    userId: string,
    ownProducts: Array<{
      productId: string;
      productVariantId?: string | null;
      quantity: number;
      salePrice?: number | null;
      stockQuantity?: number | null;
    }>
  ): Promise<ResolvedOwnSelectionItem[]> {
    const requestedIds = Array.from(
      new Set(ownProducts.map((item) => item.productId))
    );
    const records = await this.repo.findProductsByIdsForUser(
      userId,
      requestedIds
    );
    const byId = new Map(records.map((r) => [r.id, r]));

    if (byId.size !== requestedIds.length) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "ownProducts",
        message:
          "Um ou mais produtos selecionados não existem ou não pertencem à sua conta.",
      });
    }

    const resolved: ResolvedOwnSelectionItem[] = [];
    for (const entry of ownProducts) {
      const product = byId.get(entry.productId)!;
      let variant: ProductVariantRecord | null = null;
      if (entry.productVariantId) {
        variant =
          product.variants.find((v) => v.id === entry.productVariantId) ?? null;
        if (!variant) {
          throw new AppError({
            status: 400,
            code: "VALIDATION_ERROR",
            field: "ownProducts",
            message: `A variação selecionada não pertence ao produto "${product.internalSku}".`,
          });
        }
      }
      resolved.push({
        product,
        variant,
        quantity: entry.quantity,
        salePrice: entry.salePrice ?? null,
        stockQuantity: entry.stockQuantity ?? null,
      });
    }

    return resolved;
  }

  private computeEffectiveListingModeAndPricing(params: {
    requestedIsKit?: boolean;
    items: ResolvedOwnSelectionItem[];
    fallbackSalePrice: number;
    fallbackStockQuantity: number;
  }): {
    isKit: boolean;
    salePrice: number;
    stockQuantity: number;
  } {
    const distinctProductIds = Array.from(
      new Set(params.items.map((i) => i.product.id))
    );

    const inferredIsKit =
      params.requestedIsKit !== undefined
        ? params.requestedIsKit || distinctProductIds.length > 1
        : distinctProductIds.length > 1 ||
          params.items.some((i) => i.quantity > 1);

    if (!inferredIsKit && distinctProductIds.length === 1) {
      const prices = params.items
        .map((i) => i.salePrice)
        .filter((p): p is number => p !== null);
      const stocks = params.items
        .map((i) => i.stockQuantity)
        .filter((s): s is number => s !== null);

      const salePrice =
        prices.length > 0 ? Math.min(...prices) : params.fallbackSalePrice;
      const stockQuantity =
        stocks.length > 0
          ? stocks.reduce((acc, s) => acc + s, 0)
          : params.fallbackStockQuantity;

      return { isKit: false, salePrice, stockQuantity };
    }

    return {
      isKit: inferredIsKit,
      salePrice: params.fallbackSalePrice,
      stockQuantity: params.fallbackStockQuantity,
    };
  }

  async createListing(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicCatalogListingDto> {
    const parsed = createListingSchema.parse(rawInput);
    const items = await this.loadAndValidateOwnItems(userId, parsed.ownProducts);

    const { isKit, salePrice, stockQuantity } =
      this.computeEffectiveListingModeAndPricing({
        requestedIsKit: parsed.isKit,
        items,
        fallbackSalePrice: parsed.salePrice,
        fallbackStockQuantity: parsed.stockQuantity,
      });

    const resolved = resolveListingAttributes({
      isKit,
      products: items,
      input: {
        brand: parsed.brand,
        ncm: parsed.ncm,
        weightKg: parsed.weightKg,
        heightCm: parsed.heightCm,
        widthCm: parsed.widthCm,
        lengthCm: parsed.lengthCm,
      },
    });

    // Galeria de até 8 imagens preenchida exclusivamente no Anúncio (4b — sem herança automática do Produto)
    const imageUrls = normalizeListingImageUrls(
      parsed.imageUrls,
      parsed.imageUrl
    );
    const imageUrl = imageUrls[0] ?? null;

    if (resolved.isSingleProduct && parsed.syncSingleProductAttributes) {
      const single = items[0].product;
      await this.repo.updateProduct(single.id, {
        brand: resolved.brand,
        ncm: resolved.ncm,
        weightKg: resolved.weightKg,
        heightCm: resolved.heightCm,
        widthCm: resolved.widthCm,
        lengthCm: resolved.lengthCm,
      });
    }

    const ownProductIds = Array.from(new Set(items.map((i) => i.product.id)));
    const created = await this.repo.createListing({
      userId,
      title: parsed.title,
      description: parsed.description ?? null,
      imageUrl,
      imageUrls,
      isKit,
      salePrice,
      stockQuantity,
      ownProductIds,
      dropshippingProductIds: [],
      items: items.map((item, idx) => ({
        sourceType: "OWN",
        internalProductId: item.product.id,
        productVariantId: item.variant?.id ?? null,
        dropshippingProductId: null,
        quantity: item.quantity,
        salePrice: isKit ? null : item.salePrice,
        stockQuantity: isKit ? null : item.stockQuantity,
        sortOrder: idx,
      })),
      brand: resolved.brand,
      ncm: resolved.ncm,
      weightKg: resolved.weightKg,
      heightCm: resolved.heightCm,
      widthCm: resolved.widthCm,
      lengthCm: resolved.lengthCm,
      status: "DRAFT",
    });

    await this.audit.log({
      userId,
      entityType: "LISTING",
      entityId: created.id,
      eventType: "LISTING_CREATED",
      ipAddress,
      metadata: {
        ownProductCount: ownProductIds.length,
        itemsCount: items.length,
        isKit,
        imagesCount: imageUrls.length,
      },
    });

    return this.toPublicDto(created);
  }

  async updateListing(
    listingId: string,
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicCatalogListingDto> {
    const existing = await this.repo.findListingById(listingId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "LISTING_NOT_FOUND",
        message: "Anúncio não encontrado.",
      });
    }

    const parsed = updateListingSchema.parse(rawInput);

    const effectiveOwnInput =
      parsed.ownProducts ??
      existing.items
        .filter((it) => it.sourceType === "OWN" && it.internalProductId)
        .map((it) => ({
          productId: it.internalProductId!,
          productVariantId: it.productVariantId,
          quantity: it.quantity,
          salePrice: it.salePrice,
          stockQuantity: it.stockQuantity,
        }));

    if (effectiveOwnInput.length === 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "ownProducts",
        message: "O anúncio precisa ter ao menos 1 produto vinculado.",
      });
    }

    const items = await this.loadAndValidateOwnItems(userId, effectiveOwnInput);
    const { isKit, salePrice, stockQuantity } =
      this.computeEffectiveListingModeAndPricing({
        requestedIsKit:
          parsed.isKit !== undefined ? parsed.isKit : existing.isKit,
        items,
        fallbackSalePrice: parsed.salePrice ?? existing.salePrice,
        fallbackStockQuantity: parsed.stockQuantity ?? existing.stockQuantity,
      });

    const resolved = resolveListingAttributes({
      isKit,
      products: items,
      input: {
        brand: parsed.brand !== undefined ? parsed.brand : existing.brand,
        ncm: parsed.ncm !== undefined ? parsed.ncm : existing.ncm,
        weightKg:
          parsed.weightKg !== undefined ? parsed.weightKg : existing.weightKg,
        heightCm:
          parsed.heightCm !== undefined ? parsed.heightCm : existing.heightCm,
        widthCm:
          parsed.widthCm !== undefined ? parsed.widthCm : existing.widthCm,
        lengthCm:
          parsed.lengthCm !== undefined ? parsed.lengthCm : existing.lengthCm,
      },
    });

    const imageUrls =
      parsed.imageUrls !== undefined || parsed.imageUrl !== undefined
        ? normalizeListingImageUrls(parsed.imageUrls, parsed.imageUrl)
        : existing.imageUrls;
    const imageUrl = imageUrls[0] ?? null;

    if (resolved.isSingleProduct && parsed.syncSingleProductAttributes) {
      const single = items[0].product;
      await this.repo.updateProduct(single.id, {
        brand: resolved.brand,
        ncm: resolved.ncm,
        weightKg: resolved.weightKg,
        heightCm: resolved.heightCm,
        widthCm: resolved.widthCm,
        lengthCm: resolved.lengthCm,
      });
    }

    const ownProductIds = Array.from(new Set(items.map((i) => i.product.id)));
    const updated = await this.repo.updateListing(listingId, {
      title: parsed.title,
      description: parsed.description,
      imageUrl,
      imageUrls,
      isKit,
      salePrice,
      stockQuantity,
      ownProductIds: parsed.ownProducts ? ownProductIds : undefined,
      dropshippingProductIds: parsed.dropshippingProductIds,
      items: parsed.ownProducts
        ? items.map((item, idx) => ({
            sourceType: "OWN",
            internalProductId: item.product.id,
            productVariantId: item.variant?.id ?? null,
            dropshippingProductId: null,
            quantity: item.quantity,
            salePrice: isKit ? null : item.salePrice,
            stockQuantity: isKit ? null : item.stockQuantity,
            sortOrder: idx,
          }))
        : undefined,
      brand: resolved.brand,
      ncm: resolved.ncm,
      weightKg: resolved.weightKg,
      heightCm: resolved.heightCm,
      widthCm: resolved.widthCm,
      lengthCm: resolved.lengthCm,
    });

    await this.audit.log({
      userId,
      entityType: "LISTING",
      entityId: listingId,
      eventType: "LISTING_UPDATED",
      ipAddress,
      metadata: { updatedFields: Object.keys(parsed) },
    });

    return this.toPublicDto(updated);
  }

  async setReadyStatus(
    listingId: string,
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicCatalogListingDto> {
    const existing = await this.repo.findListingById(listingId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "LISTING_NOT_FOUND",
        message: "Anúncio não encontrado.",
      });
    }

    const parsed = listingReadySchema.parse(rawInput);

    if (parsed.status === "READY_FOR_INTEGRATION") {
      if (
        existing.ownProductIds.length === 0 &&
        existing.dropshippingProductIds.length === 0
      ) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          message:
            "Vincule ao menos um produto antes de marcar o anúncio como pronto para integrar.",
        });
      }
      if (existing.salePrice <= 0) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "salePrice",
          message:
            "Informe um preço de venda maior que zero para marcar o anúncio como pronto.",
        });
      }
    }

    const updated = await this.repo.updateListing(listingId, {
      status: parsed.status,
    });

    if (parsed.status === "READY_FOR_INTEGRATION") {
      const snapshot: ReadyListingSnapshot = {
        listingId: updated.id,
        userId: updated.userId,
        title: updated.title,
        salePrice: updated.salePrice.toFixed(2),
        stockQuantity: updated.stockQuantity,
        ownProductIds: updated.ownProductIds,
        dropshippingProductIds: updated.dropshippingProductIds,
        brand: updated.brand,
        ncm: updated.ncm,
        weightKg: formatDecimalForHook(updated.weightKg, 3),
        heightCm: formatDecimalForHook(updated.heightCm, 2),
        widthCm: formatDecimalForHook(updated.widthCm, 2),
        lengthCm: formatDecimalForHook(updated.lengthCm, 2),
      };
      await this.publicationHook.onListingReadyForIntegration(snapshot);
    }

    await this.audit.log({
      userId,
      entityType: "LISTING",
      entityId: listingId,
      eventType:
        parsed.status === "READY_FOR_INTEGRATION"
          ? "LISTING_READY"
          : "LISTING_REVERTED_TO_DRAFT",
      ipAddress,
      metadata: { status: parsed.status },
    });

    return this.toPublicDto(updated);
  }

  async deleteListing(
    listingId: string,
    userId: string,
    ipAddress: string | null | undefined
  ): Promise<{ deletedId: string }> {
    const existing = await this.repo.findListingById(listingId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "LISTING_NOT_FOUND",
        message: "Anúncio não encontrado.",
      });
    }

    await this.repo.softDeleteListing(listingId);

    await this.audit.log({
      userId,
      entityType: "LISTING",
      entityId: listingId,
      eventType: "LISTING_DELETED",
      ipAddress,
      metadata: { title: existing.title },
    });

    return { deletedId: listingId };
  }
}
