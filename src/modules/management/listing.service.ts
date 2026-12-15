import { AppError } from "@/lib/http/error-response";
import { ManagementAuditService } from "./audit.service";
import {
  createListingSchema,
  listQuerySchema,
  listingReadySchema,
  resolveListingAttributes,
  updateListingSchema,
  type CatalogListingLinkedProductSummaryDto,
  type CatalogListingRecord,
  type CatalogListingStatus,
  type InternalProductRecord,
  type ListingPublicationHook,
  type ManagementRepository,
  type PaginatedResult,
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
 * Implementação padrão sem chamadas externas aos marketplaces nesta entrega (`3c`).
 */
export class NoopListingPublicationHook implements ListingPublicationHook {
  async onListingReadyForIntegration(): Promise<void> {
    // Intencionalmente vazio em 003-product-listing-management.
  }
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
    const productsWithQty: Array<InternalProductRecord & { quantity: number }> =
      [];

    for (const item of record.items) {
      if (item.sourceType === "OWN" && item.internalProductId) {
        const prod = resolvedMap.get(item.internalProductId);
        if (prod) {
          productsWithQty.push({ ...prod, quantity: item.quantity });
          linkedProducts.push({
            id: prod.id,
            sourceType: "OWN",
            internalSku: prod.internalSku,
            title: prod.title,
            imageUrl: prod.imageUrl,
            costPrice: prod.costPrice,
            extraCost: prod.extraCost,
            quantity: item.quantity,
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

    const totalItemCount =
      record.items.length + record.dropshippingProductIds.length;
    const isSingleProduct =
      productsWithQty.length === 1 &&
      record.dropshippingProductIds.length === 0 &&
      productsWithQty[0].quantity === 1 &&
      totalItemCount === 1;

    const totalProductCost =
      Math.round(
        productsWithQty.reduce(
          (acc, p) => acc + (p.costPrice + p.extraCost) * p.quantity,
          0
        ) * 100
      ) / 100;

    return {
      id: record.id,
      title: record.title,
      description: record.description,
      imageUrl: record.imageUrl,
      salePrice: record.salePrice,
      stockQuantity: record.stockQuantity,
      ownProductIds: record.ownProductIds,
      dropshippingProductIds: record.dropshippingProductIds,
      linkedProducts,
      isSingleProduct,
      inheritedFromProductId: isSingleProduct ? productsWithQty[0].id : null,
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

  private async loadAndValidateOwnProducts(
    userId: string,
    ownProducts: Array<{ productId: string; quantity: number }>
  ): Promise<Array<InternalProductRecord & { quantity: number }>> {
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
        message: "Um ou mais produtos selecionados não existem ou não pertencem à sua conta.",
      });
    }

    // Agrega quantidades se o mesmo produto aparecer repetido
    const aggregated = new Map<string, number>();
    for (const item of ownProducts) {
      aggregated.set(
        item.productId,
        (aggregated.get(item.productId) ?? 0) + item.quantity
      );
    }

    return Array.from(aggregated.entries()).map(([productId, quantity]) => ({
      ...byId.get(productId)!,
      quantity,
    }));
  }

  async createListing(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicCatalogListingDto> {
    const parsed = createListingSchema.parse(rawInput);
    const productsWithQty = await this.loadAndValidateOwnProducts(
      userId,
      parsed.ownProducts
    );

    const resolved = resolveListingAttributes({
      products: productsWithQty,
      input: {
        imageUrl: parsed.imageUrl,
        brand: parsed.brand,
        ncm: parsed.ncm,
        weightKg: parsed.weightKg,
        heightCm: parsed.heightCm,
        widthCm: parsed.widthCm,
        lengthCm: parsed.lengthCm,
      },
    });

    if (resolved.isSingleProduct && parsed.syncSingleProductAttributes) {
      const single = productsWithQty[0];
      await this.repo.updateProduct(single.id, {
        brand: resolved.brand,
        ncm: resolved.ncm,
        weightKg: resolved.weightKg,
        heightCm: resolved.heightCm,
        widthCm: resolved.widthCm,
        lengthCm: resolved.lengthCm,
        ...(resolved.imageUrl ? { imageUrl: resolved.imageUrl } : {}),
      });
    }

    const ownProductIds = productsWithQty.map((p) => p.id);
    const created = await this.repo.createListing({
      userId,
      title: parsed.title,
      description: parsed.description ?? null,
      imageUrl: resolved.imageUrl,
      salePrice: parsed.salePrice,
      stockQuantity: parsed.stockQuantity,
      ownProductIds,
      dropshippingProductIds: [],
      items: productsWithQty.map((p, idx) => ({
        sourceType: "OWN",
        internalProductId: p.id,
        dropshippingProductId: null,
        quantity: p.quantity,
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
        isSingleProduct: resolved.isSingleProduct,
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
          quantity: it.quantity,
        }));

    if (effectiveOwnInput.length === 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "ownProducts",
        message: "O anúncio precisa ter ao menos 1 produto vinculado.",
      });
    }

    const productsWithQty = await this.loadAndValidateOwnProducts(
      userId,
      effectiveOwnInput
    );

    const resolved = resolveListingAttributes({
      products: productsWithQty,
      input: {
        imageUrl:
          parsed.imageUrl !== undefined ? parsed.imageUrl : existing.imageUrl,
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

    if (resolved.isSingleProduct && parsed.syncSingleProductAttributes) {
      const single = productsWithQty[0];
      await this.repo.updateProduct(single.id, {
        brand: resolved.brand,
        ncm: resolved.ncm,
        weightKg: resolved.weightKg,
        heightCm: resolved.heightCm,
        widthCm: resolved.widthCm,
        lengthCm: resolved.lengthCm,
        ...(resolved.imageUrl ? { imageUrl: resolved.imageUrl } : {}),
      });
    }

    const ownProductIds = productsWithQty.map((p) => p.id);
    const updated = await this.repo.updateListing(listingId, {
      title: parsed.title,
      description: parsed.description,
      imageUrl: resolved.imageUrl,
      salePrice: parsed.salePrice,
      stockQuantity: parsed.stockQuantity,
      ownProductIds: parsed.ownProducts ? ownProductIds : undefined,
      dropshippingProductIds: parsed.dropshippingProductIds,
      items: parsed.ownProducts
        ? productsWithQty.map((p, idx) => ({
            sourceType: "OWN",
            internalProductId: p.id,
            dropshippingProductId: null,
            quantity: p.quantity,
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
