import { AppError } from "@/lib/http/error-response";
import type {
  SupplierProductRecord,
  SupplierVariantInventoryRecord,
} from "@/modules/dropshipping/types";
import { ManagementAuditService } from "./audit.service";
import {
  createListingSchema,
  listQuerySchema,
  listingConnectionStatusSchema,
  normalizeListingImageUrls,
  resolveListingAttributes,
  updateListingSchema,
  type AttributeInheritableProduct,
  type CatalogListingLinkedProductSummaryDto,
  type CatalogListingRecord,
  type CatalogListingStatus,
  type InternalProductRecord,
  type ListingPublicationHook,
  type ManagementItemSource,
  type ManagementRepository,
  type PaginatedResult,
  type ProductVariantRecord,
  type PublicCatalogListingDto,
  type ReadyListingSnapshot,
} from "./types";

export interface DropshippingCatalogLookup {
  findCatalogProductsByIds(
    supplierProductIds: string[]
  ): Promise<SupplierProductRecord[]>;
}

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
    // Intencionalmente vazio até etapa dedicada de publicação multi-canal.
  }
}

type ResolvedSelectionItem =
  | {
      sourceType: "OWN";
      sourceKey: string;
      product: InternalProductRecord;
      variant: ProductVariantRecord | null;
      quantity: number;
      salePrice: number | null;
      stockQuantity: number | null;
    }
  | {
      sourceType: "DROPSHIPPING";
      sourceKey: string;
      product: SupplierProductRecord;
      variant: SupplierVariantInventoryRecord | null;
      quantity: number;
      salePrice: number | null;
      stockQuantity: number | null;
    };

function toInheritableArgs(items: ResolvedSelectionItem[]): Array<{
  sourceKey: string;
  product: AttributeInheritableProduct;
  variant: { costPrice: number | null; extraCost: number | null } | null;
  quantity: number;
}> {
  return items.map((item) => {
    if (item.sourceType === "OWN") {
      return {
        sourceKey: item.sourceKey,
        product: item.product,
        variant: item.variant,
        quantity: item.quantity,
      };
    }
    return {
      sourceKey: item.sourceKey,
      product: {
        id: item.product.id,
        costPrice: item.product.baseCostPrice,
        extraCost: 0,
        brand: item.product.brand,
        ncm: item.product.ncm,
        weightKg: item.product.weightKg,
        heightCm: item.product.heightCm,
        widthCm: item.product.widthCm,
        lengthCm: item.product.lengthCm,
      },
      variant: item.variant
        ? { costPrice: item.variant.costPrice, extraCost: 0 }
        : null,
      quantity: item.quantity,
    };
  });
}

function toDbListingItems(
  items: ResolvedSelectionItem[],
  isKit: boolean
): Array<{
  sourceType: ManagementItemSource;
  internalProductId: string | null;
  productVariantId: string | null;
  dropshippingProductId: string | null;
  supplierVariantId: string | null;
  quantity: number;
  salePrice: number | null;
  stockQuantity: number | null;
  sortOrder: number;
}> {
  return items.map((item, idx) => ({
    sourceType: item.sourceType,
    internalProductId: item.sourceType === "OWN" ? item.product.id : null,
    productVariantId:
      item.sourceType === "OWN" ? (item.variant?.id ?? null) : null,
    dropshippingProductId:
      item.sourceType === "DROPSHIPPING" ? item.product.id : null,
    supplierVariantId:
      item.sourceType === "DROPSHIPPING" ? (item.variant?.id ?? null) : null,
    quantity: item.quantity,
    salePrice: isKit ? null : item.salePrice,
    stockQuantity: isKit ? null : item.stockQuantity,
    sortOrder: idx,
  }));
}

export class ListingService {
  constructor(
    private readonly repo: ManagementRepository,
    private readonly audit: ManagementAuditService,
    private readonly publicationHook: ListingPublicationHook,
    private readonly dropshippingLookup?: DropshippingCatalogLookup
  ) {}

  private async toPublicDto(
    record: CatalogListingRecord,
    ownProductsById?: Map<string, InternalProductRecord>,
    dropshippingProductsById?: Map<string, SupplierProductRecord>
  ): Promise<PublicCatalogListingDto> {
    let resolvedOwnMap = ownProductsById;
    if (!resolvedOwnMap) {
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
      resolvedOwnMap = new Map(loaded.map((p) => [p.id, p]));
    }

    let resolvedDropMap = dropshippingProductsById;
    if (!resolvedDropMap) {
      const dropIds = Array.from(
        new Set([
          ...record.dropshippingProductIds,
          ...record.items
            .map((it) => it.dropshippingProductId)
            .filter((id): id is string => Boolean(id)),
        ])
      );
      if (dropIds.length > 0 && this.dropshippingLookup) {
        const loadedDrop =
          await this.dropshippingLookup.findCatalogProductsByIds(dropIds);
        resolvedDropMap = new Map(loadedDrop.map((p) => [p.id, p]));
      } else {
        resolvedDropMap = new Map();
      }
    }

    const linkedProducts: CatalogListingLinkedProductSummaryDto[] = [];
    const distinctKeys = new Set<string>();
    const distinctRawIds: string[] = [];
    const unitCosts: number[] = [];
    let allQuantitiesOne = true;

    for (const item of record.items) {
      if (item.sourceType === "OWN" && item.internalProductId) {
        const prod = resolvedOwnMap.get(item.internalProductId);
        if (prod) {
          const variant = item.productVariantId
            ? prod.variants.find((v) => v.id === item.productVariantId) ?? null
            : null;
          distinctKeys.add(`OWN:${prod.id}`);
          if (!distinctRawIds.includes(prod.id)) distinctRawIds.push(prod.id);
          if (item.quantity !== 1) allQuantitiesOne = false;

          const cost = variant?.costPrice ?? prod.costPrice;
          const extra = variant?.extraCost ?? prod.extraCost;
          unitCosts.push((cost + extra) * item.quantity);

          linkedProducts.push({
            listingItemId: item.id,
            id: prod.id,
            productVariantId: variant?.id ?? item.productVariantId ?? null,
            supplierVariantId: null,
            variantSku: variant?.variantSku ?? null,
            variantLabel: variant?.label ?? null,
            variantAttributes: variant?.attributes ?? null,
            sourceType: "OWN",
            internalSku: prod.internalSku,
            title: prod.title,
            description: null,
            imageUrl: variant?.imageUrl ?? prod.imageUrl,
            costPrice: cost,
            extraCost: extra,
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
      } else if (
        item.sourceType === "DROPSHIPPING" &&
        item.dropshippingProductId
      ) {
        const dropProd = resolvedDropMap.get(item.dropshippingProductId);
        if (dropProd) {
          const variant = item.supplierVariantId
            ? dropProd.variants.find((v) => v.id === item.supplierVariantId) ??
              null
            : null;
          distinctKeys.add(`DROP:${dropProd.id}`);
          if (!distinctRawIds.includes(dropProd.id)) {
            distinctRawIds.push(dropProd.id);
          }
          if (item.quantity !== 1) allQuantitiesOne = false;

          const cost = variant?.costPrice ?? dropProd.baseCostPrice;
          unitCosts.push(cost * item.quantity);

          linkedProducts.push({
            listingItemId: item.id,
            id: dropProd.id,
            productVariantId: null,
            supplierVariantId: variant?.id ?? item.supplierVariantId ?? null,
            variantSku: variant?.variantSku ?? null,
            variantLabel: variant?.variantName ?? null,
            variantAttributes: variant?.attributes ?? null,
            sourceType: "DROPSHIPPING",
            internalSku: dropProd.supplierSku,
            title: dropProd.title,
            description: dropProd.description,
            imageUrl:
              dropProd.mainImageUrl ??
              dropProd.imageUrls[0] ??
              null,
            costPrice: cost,
            extraCost: 0,
            quantity: item.quantity,
            salePrice: item.salePrice,
            stockQuantity: item.stockQuantity,
            brand: dropProd.brand,
            ncm: dropProd.ncm,
            weightKg: dropProd.weightKg,
            heightCm: dropProd.heightCm,
            widthCm: dropProd.widthCm,
            lengthCm: dropProd.lengthCm,
          });
        }
      }
    }

    const isSingleProduct =
      !record.isKit && distinctKeys.size === 1 && allQuantitiesOne;

    const totalProductCost =
      unitCosts.length === 0
        ? 0
        : isSingleProduct && unitCosts.length > 1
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
      inheritedFromProductId: isSingleProduct ? distinctRawIds[0] ?? null : null,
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
      ["NOT_CONNECTED", "CONNECTED", "ARCHIVED"].includes(rawObj.status)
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
    const allDropIds = Array.from(
      new Set(
        items.flatMap((l) => [
          ...l.dropshippingProductIds,
          ...l.items
            .map((it) => it.dropshippingProductId)
            .filter((id): id is string => Boolean(id)),
        ])
      )
    );

    const [loadedOwn, loadedDrop] = await Promise.all([
      this.repo.findProductsByIdsForUser(userId, allOwnIds),
      allDropIds.length > 0 && this.dropshippingLookup
        ? this.dropshippingLookup.findCatalogProductsByIds(allDropIds)
        : Promise.resolve([]),
    ]);

    const ownProductsById = new Map(loadedOwn.map((p) => [p.id, p]));
    const dropProductsById = new Map(loadedDrop.map((p) => [p.id, p]));

    const dtos = await Promise.all(
      items.map((item) =>
        this.toPublicDto(item, ownProductsById, dropProductsById)
      )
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
  ): Promise<ResolvedSelectionItem[]> {
    if (ownProducts.length === 0) return [];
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

    const resolved: ResolvedSelectionItem[] = [];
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
        sourceType: "OWN",
        sourceKey: `OWN:${product.id}`,
        product,
        variant,
        quantity: entry.quantity,
        salePrice: entry.salePrice ?? null,
        stockQuantity: entry.stockQuantity ?? null,
      });
    }

    return resolved;
  }

  private async loadAndValidateDropshippingItems(
    dropshippingProducts: Array<{
      productId: string;
      supplierVariantId?: string | null;
      quantity: number;
      salePrice?: number | null;
      stockQuantity?: number | null;
    }>
  ): Promise<ResolvedSelectionItem[]> {
    if (dropshippingProducts.length === 0) return [];
    if (!this.dropshippingLookup) {
      throw new AppError({
        status: 503,
        code: "DROPSHIPPING_UNAVAILABLE",
        message: "Catálogo de Dropshipping indisponível no momento.",
      });
    }

    const requestedIds = Array.from(
      new Set(dropshippingProducts.map((item) => item.productId))
    );
    const records =
      await this.dropshippingLookup.findCatalogProductsByIds(requestedIds);
    const byId = new Map(records.map((r) => [r.id, r]));

    if (byId.size !== requestedIds.length) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "dropshippingProducts",
        message:
          "Um ou mais produtos de dropshipping selecionados não estão disponíveis no catálogo.",
      });
    }

    const resolved: ResolvedSelectionItem[] = [];
    for (const entry of dropshippingProducts) {
      const product = byId.get(entry.productId)!;
      let variant: SupplierVariantInventoryRecord | null = null;
      if (entry.supplierVariantId) {
        variant =
          product.variants.find((v) => v.id === entry.supplierVariantId) ??
          null;
        if (!variant) {
          throw new AppError({
            status: 400,
            code: "VALIDATION_ERROR",
            field: "dropshippingProducts",
            message: `A variação selecionada não pertence ao produto de fabricante "${product.supplierSku}".`,
          });
        }
      }
      resolved.push({
        sourceType: "DROPSHIPPING",
        sourceKey: `DROP:${product.id}`,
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
    items: ResolvedSelectionItem[];
    fallbackSalePrice: number;
    fallbackStockQuantity: number;
  }): {
    isKit: boolean;
    salePrice: number;
    stockQuantity: number;
  } {
    const distinctKeys = Array.from(
      new Set(params.items.map((i) => i.sourceKey))
    );

    const inferredIsKit =
      params.requestedIsKit !== undefined
        ? params.requestedIsKit || distinctKeys.length > 1
        : distinctKeys.length > 1 ||
          params.items.some((i) => i.quantity > 1);

    if (!inferredIsKit && distinctKeys.length === 1) {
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

    const dropInput =
      parsed.dropshippingProducts.length > 0
        ? parsed.dropshippingProducts
        : parsed.dropshippingProductIds.map((productId) => ({
            productId,
            supplierVariantId: null,
            quantity: 1,
            salePrice: null,
            stockQuantity: null,
          }));

    const [ownItems, dropItems] = await Promise.all([
      this.loadAndValidateOwnItems(userId, parsed.ownProducts),
      this.loadAndValidateDropshippingItems(dropInput),
    ]);
    const items = [...ownItems, ...dropItems];

    const { isKit, salePrice, stockQuantity } =
      this.computeEffectiveListingModeAndPricing({
        requestedIsKit: parsed.isKit,
        items,
        fallbackSalePrice: parsed.salePrice,
        fallbackStockQuantity: parsed.stockQuantity,
      });

    const resolved = resolveListingAttributes({
      isKit,
      products: toInheritableArgs(items),
      input: {
        brand: parsed.brand,
        ncm: parsed.ncm,
        weightKg: parsed.weightKg,
        heightCm: parsed.heightCm,
        widthCm: parsed.widthCm,
        lengthCm: parsed.lengthCm,
      },
    });

    // Descrição herda do único produto de dropshipping quando não informada (3a).
    const inheritedDescription =
      resolved.isSingleProduct &&
      !parsed.description &&
      items[0]?.sourceType === "DROPSHIPPING"
        ? items[0].product.description
        : null;
    const effectiveDescription =
      parsed.description ?? inheritedDescription ?? null;

    // Galeria de até 8 imagens preenchida exclusivamente no Anúncio (4b — sem herança automática obrigatória)
    const imageUrls = normalizeListingImageUrls(
      parsed.imageUrls,
      parsed.imageUrl
    );
    const imageUrl = imageUrls[0] ?? null;

    if (
      resolved.isSingleProduct &&
      parsed.syncSingleProductAttributes &&
      items[0]?.sourceType === "OWN"
    ) {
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

    const ownProductIds = Array.from(
      new Set(ownItems.map((i) => i.product.id))
    );
    const dropshippingProductIds = Array.from(
      new Set(dropItems.map((i) => i.product.id))
    );

    const created = await this.repo.createListing({
      userId,
      title: parsed.title,
      description: effectiveDescription,
      imageUrl,
      imageUrls,
      isKit,
      salePrice,
      stockQuantity,
      ownProductIds,
      dropshippingProductIds,
      items: toDbListingItems(items, isKit),
      brand: resolved.brand,
      ncm: resolved.ncm,
      weightKg: resolved.weightKg,
      heightCm: resolved.heightCm,
      widthCm: resolved.widthCm,
      lengthCm: resolved.lengthCm,
      status: "NOT_CONNECTED",
    });

    await this.audit.log({
      userId,
      entityType: "LISTING",
      entityId: created.id,
      eventType: "LISTING_CREATED",
      ipAddress,
      metadata: {
        ownProductCount: ownProductIds.length,
        dropshippingProductCount: dropshippingProductIds.length,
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

    const effectiveDropInput =
      parsed.dropshippingProducts ??
      (parsed.dropshippingProductIds
        ? parsed.dropshippingProductIds.map((productId) => ({
            productId,
            supplierVariantId: null,
            quantity: 1,
            salePrice: null,
            stockQuantity: null,
          }))
        : existing.items
            .filter(
              (it) => it.sourceType === "DROPSHIPPING" && it.dropshippingProductId
            )
            .map((it) => ({
              productId: it.dropshippingProductId!,
              supplierVariantId: it.supplierVariantId,
              quantity: it.quantity,
              salePrice: it.salePrice,
              stockQuantity: it.stockQuantity,
            })));

    if (effectiveOwnInput.length === 0 && effectiveDropInput.length === 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "ownProducts",
        message: "O anúncio precisa ter ao menos 1 produto vinculado.",
      });
    }

    const [ownItems, dropItems] = await Promise.all([
      this.loadAndValidateOwnItems(userId, effectiveOwnInput),
      this.loadAndValidateDropshippingItems(effectiveDropInput),
    ]);
    const items = [...ownItems, ...dropItems];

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
      products: toInheritableArgs(items),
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

    if (
      resolved.isSingleProduct &&
      parsed.syncSingleProductAttributes &&
      items[0]?.sourceType === "OWN"
    ) {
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

    const itemsWereUpdated =
      parsed.ownProducts !== undefined ||
      parsed.dropshippingProducts !== undefined ||
      parsed.dropshippingProductIds !== undefined;

    const ownProductIds = Array.from(
      new Set(ownItems.map((i) => i.product.id))
    );
    const dropshippingProductIds = Array.from(
      new Set(dropItems.map((i) => i.product.id))
    );

    const updated = await this.repo.updateListing(listingId, {
      title: parsed.title,
      description: parsed.description,
      imageUrl,
      imageUrls,
      isKit,
      salePrice,
      stockQuantity,
      ownProductIds: itemsWereUpdated ? ownProductIds : undefined,
      dropshippingProductIds: itemsWereUpdated
        ? dropshippingProductIds
        : undefined,
      items: itemsWereUpdated ? toDbListingItems(items, isKit) : undefined,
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

  async setConnectionStatus(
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

    const parsed = listingConnectionStatusSchema.parse(rawInput);

    if (parsed.status === "CONNECTED") {
      if (
        existing.ownProductIds.length === 0 &&
        existing.dropshippingProductIds.length === 0
      ) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          message:
            "Vincule ao menos um produto antes de conectar o anúncio a um marketplace.",
        });
      }
      if (existing.salePrice <= 0) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "salePrice",
          message:
            "Informe um preço de venda maior que zero para conectar o anúncio.",
        });
      }
    }

    const updated = await this.repo.updateListing(listingId, {
      status: parsed.status,
    });

    if (parsed.status === "CONNECTED") {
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
        parsed.status === "CONNECTED"
          ? "LISTING_CONNECTED"
          : "LISTING_DISCONNECTED",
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
