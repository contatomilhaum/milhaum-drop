import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/http/error-response";
import { computeAggregatedStockInfo } from "@/modules/dropshipping/types";
import type {
  AdminDropshippingListQuery,
  AdminDropshippingProductEntity,
  AdminDropshippingProductSaveInput,
  AdminDropshippingRepository,
  AdminSupplierPixEntity,
  DropshippingImportConfirmResult,
  DropshippingImportParsedProduct,
} from "@/modules/admin/dropshipping.types";

export class InMemoryAdminDropshippingRepository
  implements AdminDropshippingRepository
{
  products: AdminDropshippingProductEntity[] = [];
  suppliers: AdminSupplierPixEntity[] = [];
  auditLogs: Array<Record<string, unknown>> = [];

  async listProducts(query: AdminDropshippingListQuery): Promise<{
    items: AdminDropshippingProductEntity[];
    total: number;
  }> {
    const qLower = query.q.toLowerCase();
    const filtered = this.products
      .filter((p) => {
        if (query.status === "ACTIVE" && !p.active) return false;
        if (query.status === "INACTIVE" && p.active) return false;
        const agg = computeAggregatedStockInfo({
          hasVariants: p.hasVariants,
          trackQuantity: p.trackQuantity,
          stockQuantity: p.stockQuantity,
          variants: p.variants,
        });
        if (query.availability === "IN_STOCK" && !agg.inStock) return false;
        if (query.availability === "OUT_OF_STOCK" && agg.inStock) return false;
        if (qLower.length > 0) {
          const hit =
            p.title.toLowerCase().includes(qLower) ||
            p.supplierName.toLowerCase().includes(qLower) ||
            p.supplierSku.toLowerCase().includes(qLower) ||
            (p.brand ?? "").toLowerCase().includes(qLower) ||
            p.variants.some((v) =>
              v.variantSku.toLowerCase().includes(qLower)
            );
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
    };
  }

  async findProductById(
    id: string
  ): Promise<AdminDropshippingProductEntity | null> {
    return this.products.find((p) => p.id === id) ?? null;
  }

  async findExistingSkus(params: {
    productSkus: string[];
    variantSkus: string[];
  }): Promise<{
    productSkuSet: Set<string>;
    variantSkuSet: Set<string>;
  }> {
    const pLower = new Set(params.productSkus.map((s) => s.toLowerCase()));
    const vLower = new Set(params.variantSkus.map((s) => s.toLowerCase()));
    const productSkuSet = new Set<string>();
    const variantSkuSet = new Set<string>();

    for (const p of this.products) {
      if (pLower.has(p.supplierSku.toLowerCase())) {
        productSkuSet.add(p.supplierSku.toLowerCase());
      }
      for (const v of p.variants) {
        if (vLower.has(v.variantSku.toLowerCase())) {
          variantSkuSet.add(v.variantSku.toLowerCase());
        }
      }
    }
    return { productSkuSet, variantSkuSet };
  }

  private assertUniqueSkus(
    input: AdminDropshippingProductSaveInput,
    ignoreProductId?: string
  ) {
    const targetSku = input.supplierSku.toLowerCase();
    if (
      this.products.some(
        (p) =>
          p.id !== ignoreProductId && p.supplierSku.toLowerCase() === targetSku
      )
    ) {
      throw new AppError({
        status: 409,
        code: "SKU_ALREADY_EXISTS",
        field: "supplierSku",
        message: `Já existe um produto com o SKU "${input.supplierSku}".`,
      });
    }

    for (const v of input.variants) {
      const vLower = v.variantSku.toLowerCase();
      const conflict = this.products.some((p) =>
        p.variants.some(
          (ev) =>
            !(p.id === ignoreProductId && ev.id === v.id) &&
            ev.variantSku.toLowerCase() === vLower
        )
      );
      if (conflict) {
        throw new AppError({
          status: 409,
          code: "SKU_ALREADY_EXISTS",
          field: "variants",
          message: `Já existe uma variação com o SKU "${v.variantSku}".`,
        });
      }
    }
  }

  async createProductAndAudit(params: {
    actorUserId: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity> {
    this.assertUniqueSkus(params.input);
    const now = new Date();
    const id = randomUUID();
    const gallery = Array.from(new Set(params.input.imageUrls));

    const entity: AdminDropshippingProductEntity = {
      id,
      supplierName: params.input.supplierName,
      supplierSku: params.input.supplierSku,
      title: params.input.title,
      description: params.input.description,
      mainImageUrl: gallery[0] ?? null,
      imageUrls: gallery,
      baseCostPrice: params.input.baseCostPrice,
      brand: params.input.brand,
      ncm: params.input.ncm,
      weightKg: params.input.weightKg,
      heightCm: params.input.heightCm,
      widthCm: params.input.widthCm,
      lengthCm: params.input.lengthCm,
      hasVariants: params.input.hasVariants,
      variationAttributes: params.input.variationAttributes,
      stockQuantity: params.input.stockQuantity,
      trackQuantity: params.input.trackQuantity,
      active: params.input.active,
      counts: { supplierOrders: 0, listingItems: 0, savedFavorites: 0 },
      variants: params.input.variants.map((v) => ({
        id: randomUUID(),
        supplierProductId: id,
        variantName: v.variantName,
        variantSku: v.variantSku,
        attributes: v.attributes,
        costPrice: v.costPrice,
        trackQuantity: v.trackQuantity,
        quantity: v.quantity,
        availabilityStatus: v.availabilityStatus,
        supplierOrdersCount: 0,
        createdAt: now,
        updatedAt: now,
      })),
      createdAt: now,
      updatedAt: now,
    };

    this.products.push(entity);
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_PRODUCT_CREATED",
      productId: entity.id,
      supplierSku: entity.supplierSku,
      ipAnonymized: params.ipAnonymized,
    });
    return entity;
  }

  async updateProductAndAudit(params: {
    actorUserId: string;
    id: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity | null> {
    const idx = this.products.findIndex((p) => p.id === params.id);
    if (idx === -1) return null;
    const existing = this.products[idx];
    this.assertUniqueSkus(params.input, existing.id);

    const incomingIds = new Set(
      params.input.variants.map((v) => v.id).filter(Boolean)
    );
    const removedWithOrders = existing.variants.find(
      (ev) => !incomingIds.has(ev.id) && ev.supplierOrdersCount > 0
    );
    if (removedWithOrders) {
      throw new AppError({
        status: 409,
        code: "VARIANT_HAS_ORDERS",
        message: `A variação "${removedWithOrders.variantSku}" possui pedidos vinculados e não pode ser removida. Marque-a como OUT_OF_STOCK.`,
      });
    }

    const now = new Date();
    const gallery = Array.from(new Set(params.input.imageUrls));
    const existingById = new Map(existing.variants.map((v) => [v.id, v]));

    const nextVariants = params.input.variants.map((v) => {
      const prev = v.id ? existingById.get(v.id) : undefined;
      return {
        id: prev?.id ?? randomUUID(),
        supplierProductId: existing.id,
        variantName: v.variantName,
        variantSku: v.variantSku,
        attributes: v.attributes,
        costPrice: v.costPrice,
        trackQuantity: v.trackQuantity,
        quantity: v.quantity,
        availabilityStatus: v.availabilityStatus,
        supplierOrdersCount: prev?.supplierOrdersCount ?? 0,
        createdAt: prev?.createdAt ?? now,
        updatedAt: now,
      };
    });

    const updated: AdminDropshippingProductEntity = {
      ...existing,
      supplierName: params.input.supplierName,
      supplierSku: params.input.supplierSku,
      title: params.input.title,
      description: params.input.description,
      mainImageUrl: gallery[0] ?? null,
      imageUrls: gallery,
      baseCostPrice: params.input.baseCostPrice,
      brand: params.input.brand,
      ncm: params.input.ncm,
      weightKg: params.input.weightKg,
      heightCm: params.input.heightCm,
      widthCm: params.input.widthCm,
      lengthCm: params.input.lengthCm,
      hasVariants: params.input.hasVariants,
      variationAttributes: params.input.variationAttributes,
      stockQuantity: params.input.stockQuantity,
      trackQuantity: params.input.trackQuantity,
      active: params.input.active,
      variants: nextVariants,
      updatedAt: now,
    };

    this.products[idx] = updated;
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_PRODUCT_UPDATED",
      productId: updated.id,
      supplierSku: updated.supplierSku,
      ipAnonymized: params.ipAnonymized,
    });
    return updated;
  }

  async toggleProductActiveAndAudit(params: {
    actorUserId: string;
    id: string;
    active: boolean;
    ipAnonymized: string | null;
  }) {
    const existing = this.products.find((p) => p.id === params.id);
    if (!existing) return null;
    const previousActive = existing.active;
    if (previousActive === params.active) {
      return { product: existing, previousActive, changed: false };
    }
    existing.active = params.active;
    existing.updatedAt = new Date();
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_PRODUCT_TOGGLED",
      productId: existing.id,
      previousActive,
      nextActive: params.active,
    });
    return { product: existing, previousActive, changed: true };
  }

  async deleteProductIfUnlinkedAndAudit(params: {
    actorUserId: string;
    id: string;
    ipAnonymized: string | null;
  }) {
    const idx = this.products.findIndex((p) => p.id === params.id);
    if (idx === -1) return null;
    const existing = this.products[idx];
    const { supplierOrders, listingItems, savedFavorites } = existing.counts;
    if (supplierOrders > 0 || listingItems > 0 || savedFavorites > 0) {
      throw new AppError({
        status: 409,
        code: "PRODUCT_HAS_LINKS",
        message: `Não é possível excluir: há ${supplierOrders} pedido(s), ${listingItems} anúncio(s) e ${savedFavorites} favorito(s) vinculado(s). Inative o produto.`,
      });
    }
    this.products.splice(idx, 1);
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_PRODUCT_DELETED",
      productId: existing.id,
      supplierSku: existing.supplierSku,
    });
    return { deleted: true as const, supplierSku: existing.supplierSku };
  }

  async upsertImportedProductsAndAudit(params: {
    actorUserId: string;
    products: DropshippingImportParsedProduct[];
    ipAnonymized: string | null;
  }): Promise<DropshippingImportConfirmResult> {
    let createdProducts = 0;
    let updatedProducts = 0;
    let createdVariants = 0;
    let updatedVariants = 0;
    const now = new Date();

    for (const item of params.products) {
      const existing = this.products.find(
        (p) => p.supplierSku.toLowerCase() === item.supplierSku.toLowerCase()
      );
      if (!existing) {
        const id = randomUUID();
        const gallery = Array.from(new Set(item.imageUrls));
        this.products.push({
          id,
          supplierName: item.supplierName,
          supplierSku: item.supplierSku,
          title: item.title,
          description: item.description,
          mainImageUrl: gallery[0] ?? null,
          imageUrls: gallery,
          baseCostPrice: item.baseCostPrice,
          brand: item.brand,
          ncm: item.ncm,
          weightKg: item.weightKg,
          heightCm: item.heightCm,
          widthCm: item.widthCm,
          lengthCm: item.lengthCm,
          hasVariants: item.variants.length > 0,
          variationAttributes: [],
          stockQuantity: item.stockQuantity,
          trackQuantity: item.trackQuantity,
          active: item.active,
          counts: { supplierOrders: 0, listingItems: 0, savedFavorites: 0 },
          variants: item.variants.map((v) => {
            createdVariants += 1;
            return {
              id: randomUUID(),
              supplierProductId: id,
              variantName: v.variantName,
              variantSku: v.variantSku,
              attributes: v.attributes,
              costPrice: v.costPrice,
              trackQuantity: v.trackQuantity,
              quantity: v.quantity,
              availabilityStatus: v.availabilityStatus,
              supplierOrdersCount: 0,
              createdAt: now,
              updatedAt: now,
            };
          }),
          createdAt: now,
          updatedAt: now,
        });
        createdProducts += 1;
      } else {
        const gallery =
          item.imageUrls.length > 0
            ? Array.from(new Set(item.imageUrls))
            : existing.imageUrls;
        existing.supplierName = item.supplierName;
        existing.title = item.title;
        existing.brand = item.brand;
        existing.description = item.description ?? existing.description;
        existing.baseCostPrice = item.baseCostPrice;
        existing.trackQuantity = item.trackQuantity;
        existing.stockQuantity = item.stockQuantity;
        existing.active = item.active;
        existing.ncm = item.ncm ?? existing.ncm;
        existing.weightKg = item.weightKg ?? existing.weightKg;
        existing.heightCm = item.heightCm ?? existing.heightCm;
        existing.widthCm = item.widthCm ?? existing.widthCm;
        existing.lengthCm = item.lengthCm ?? existing.lengthCm;
        existing.imageUrls = gallery;
        existing.mainImageUrl = gallery[0] ?? null;
        existing.updatedAt = now;
        if (item.variants.length > 0) {
          existing.hasVariants = true;
          for (const v of item.variants) {
            const ev = existing.variants.find(
              (x) => x.variantSku.toLowerCase() === v.variantSku.toLowerCase()
            );
            if (ev) {
              ev.variantName = v.variantName;
              ev.attributes = v.attributes;
              ev.costPrice = v.costPrice;
              ev.trackQuantity = v.trackQuantity;
              ev.quantity = v.quantity;
              ev.availabilityStatus = v.availabilityStatus;
              ev.updatedAt = now;
              updatedVariants += 1;
            } else {
              existing.variants.push({
                id: randomUUID(),
                supplierProductId: existing.id,
                variantName: v.variantName,
                variantSku: v.variantSku,
                attributes: v.attributes,
                costPrice: v.costPrice,
                trackQuantity: v.trackQuantity,
                quantity: v.quantity,
                availabilityStatus: v.availabilityStatus,
                supplierOrdersCount: 0,
                createdAt: now,
                updatedAt: now,
              });
              createdVariants += 1;
            }
          }
        }
        updatedProducts += 1;
      }
    }

    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_IMPORT_CONFIRMED",
      createdProducts,
      updatedProducts,
      createdVariants,
      updatedVariants,
    });

    return {
      createdProducts,
      updatedProducts,
      createdVariants,
      updatedVariants,
    };
  }

  async listSuppliers(): Promise<AdminSupplierPixEntity[]> {
    return [...this.suppliers].sort((a, b) =>
      a.brandName.localeCompare(b.brandName, "pt-BR")
    );
  }

  async createSupplierAndAudit(params: {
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
  }): Promise<AdminSupplierPixEntity> {
    if (this.suppliers.some((s) => s.brandKey === params.brandKey)) {
      throw new AppError({
        status: 409,
        code: "BRAND_KEY_ALREADY_EXISTS",
        field: "brandName",
        message: `Já existe um fornecedor cadastrado com o nome "${params.brandName}".`,
      });
    }
    const now = new Date();
    const entity: AdminSupplierPixEntity = {
      id: randomUUID(),
      brandKey: params.brandKey,
      brandName: params.brandName,
      pixKey: params.pixKey,
      merchantName: params.merchantName,
      merchantCity: params.merchantCity,
      logisticAddress: params.logisticAddress,
      active: params.active,
      createdAt: now,
      updatedAt: now,
    };
    this.suppliers.push(entity);
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_SUPPLIER_PIX_CREATED",
      brandKey: entity.brandKey,
      pixKeyMasked: params.pixKeyMasked,
    });
    return entity;
  }

  async updateSupplierAndAudit(params: {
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
  }): Promise<AdminSupplierPixEntity | null> {
    const existing = this.suppliers.find((s) => s.id === params.id);
    if (!existing) return null;

    if (
      params.brandKey &&
      params.brandKey !== existing.brandKey &&
      this.suppliers.some((s) => s.brandKey === params.brandKey)
    ) {
      throw new AppError({
        status: 409,
        code: "BRAND_KEY_ALREADY_EXISTS",
        field: "brandName",
        message: `Já existe um fornecedor cadastrado com esse nome.`,
      });
    }

    if (params.brandKey !== undefined) existing.brandKey = params.brandKey;
    if (params.brandName !== undefined) existing.brandName = params.brandName;
    if (params.pixKey !== undefined) existing.pixKey = params.pixKey;
    if (params.merchantName !== undefined)
      existing.merchantName = params.merchantName;
    if (params.merchantCity !== undefined)
      existing.merchantCity = params.merchantCity;
    if (params.logisticAddress !== undefined)
      existing.logisticAddress = params.logisticAddress;
    if (params.active !== undefined) existing.active = params.active;
    existing.updatedAt = new Date();

    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_SUPPLIER_PIX_UPDATED",
      brandKey: existing.brandKey,
      pixKeyMasked: params.pixKeyMasked ?? null,
    });
    return existing;
  }

  async logImageUpload(params: {
    actorUserId: string;
    mimeType: string;
    sizeBytes: number;
    ipAnonymized: string | null;
  }): Promise<void> {
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_DROPSHIPPING_IMAGE_UPLOADED",
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
    });
  }
}
