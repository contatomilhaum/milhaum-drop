import { randomUUID } from "node:crypto";
import type {
  DropshippingAuditLogInput,
  DropshippingRepository,
  SupplierProductRecord,
  UpsertSupplierProductInput,
  UserSavedCatalogItemRecord,
} from "@/modules/dropshipping/types";

export class InMemoryDropshippingRepository implements DropshippingRepository {
  readonly products = new Map<string, SupplierProductRecord>();
  readonly savedItems = new Map<string, UserSavedCatalogItemRecord>();
  readonly auditLogs: Array<
    DropshippingAuditLogInput & { id: string; createdAt: Date }
  > = [];

  async countActiveCatalogProducts(): Promise<number> {
    let count = 0;
    for (const p of this.products.values()) {
      if (p.active) count += 1;
    }
    return count;
  }

  async upsertCatalogProducts(
    items: UpsertSupplierProductInput[]
  ): Promise<number> {
    let count = 0;
    for (const input of items) {
      const existing = Array.from(this.products.values()).find(
        (p) => p.supplierSku === input.supplierSku
      );
      const now = new Date();
      const productId = existing?.id ?? randomUUID();

      const variants = input.variants.map((v) => {
        const existingVar = existing?.variants.find(
          (ev) => ev.variantSku === v.variantSku
        );
        return {
          id: existingVar?.id ?? randomUUID(),
          supplierProductId: productId,
          variantName: v.variantName,
          variantSku: v.variantSku,
          attributes: v.attributes,
          costPrice: v.costPrice,
          trackQuantity: v.trackQuantity,
          quantity: v.quantity,
          availabilityStatus: v.availabilityStatus,
          createdAt: existingVar?.createdAt ?? now,
          updatedAt: now,
        };
      });

      this.products.set(productId, {
        id: productId,
        supplierName: input.supplierName,
        supplierSku: input.supplierSku,
        title: input.title,
        description: input.description,
        mainImageUrl: input.mainImageUrl,
        imageUrls: input.imageUrls,
        baseCostPrice: input.baseCostPrice,
        brand: input.brand,
        ncm: input.ncm,
        weightKg: input.weightKg,
        heightCm: input.heightCm,
        widthCm: input.widthCm,
        lengthCm: input.lengthCm,
        hasVariants: input.hasVariants,
        variationAttributes: input.variationAttributes,
        stockQuantity: input.stockQuantity,
        trackQuantity: input.trackQuantity,
        active: input.active,
        variants,
        createdAt: existing?.createdAt ?? new Date(now.getTime() + count),
        updatedAt: now,
      });
      count += 1;
    }
    return count;
  }

  private matchesQuery(product: SupplierProductRecord, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    if (
      product.title.toLowerCase().includes(q) ||
      product.supplierName.toLowerCase().includes(q) ||
      product.supplierSku.toLowerCase().includes(q)
    ) {
      return true;
    }
    return product.variants.some(
      (v) =>
        v.variantSku.toLowerCase().includes(q) ||
        v.variantName.toLowerCase().includes(q)
    );
  }

  async listCatalogProducts(params: {
    userId: string;
    query: string;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: Array<{ product: SupplierProductRecord; savedAt: Date | null }>;
    total: number;
  }> {
    const savedByProdId = new Map<string, Date>();
    for (const saved of this.savedItems.values()) {
      if (saved.userId === params.userId) {
        savedByProdId.set(saved.supplierProductId, saved.createdAt);
      }
    }

    const filtered = Array.from(this.products.values())
      .filter((p) => p.active && this.matchesQuery(p, params.query))
      .sort((a, b) => a.title.localeCompare(b.title));

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const paged = filtered.slice(start, start + params.pageSize);

    return {
      items: paged.map((product) => ({
        product,
        savedAt: savedByProdId.get(product.id) ?? null,
      })),
      total,
    };
  }

  async listSavedCatalogProducts(params: {
    userId: string;
    query: string;
    page: number;
    pageSize: number;
  }): Promise<{
    items: Array<{ product: SupplierProductRecord; savedAt: Date }>;
    total: number;
    totalAllSaved: number;
  }> {
    const userSaved = Array.from(this.savedItems.values())
      .filter((s) => s.userId === params.userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const activeSaved = userSaved
      .map((s) => {
        const product = this.products.get(s.supplierProductId);
        if (!product || !product.active) return null;
        return { product, savedAt: s.createdAt };
      })
      .filter(
        (x): x is { product: SupplierProductRecord; savedAt: Date } =>
          x !== null
      );

    const totalAllSaved = activeSaved.length;
    const filtered = activeSaved.filter((entry) =>
      this.matchesQuery(entry.product, params.query)
    );

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const paged = filtered.slice(start, start + params.pageSize);

    return { items: paged, total, totalAllSaved };
  }

  async findActiveCatalogProductById(
    supplierProductId: string
  ): Promise<SupplierProductRecord | null> {
    const found = this.products.get(supplierProductId);
    if (!found || !found.active) return null;
    return found;
  }

  async findActiveCatalogProductDetailForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ product: SupplierProductRecord; savedAt: Date | null } | null> {
    const product = await this.findActiveCatalogProductById(
      params.supplierProductId
    );
    if (!product) return null;
    const saved = this.savedItems.get(
      `${params.userId}:${params.supplierProductId}`
    );
    return { product, savedAt: saved?.createdAt ?? null };
  }

  async findCatalogProductsByIds(
    supplierProductIds: string[]
  ): Promise<SupplierProductRecord[]> {
    const idSet = new Set(supplierProductIds);
    return Array.from(this.products.values()).filter(
      (p) => p.active && idSet.has(p.id)
    );
  }

  async saveCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ savedAt: Date }> {
    const key = `${params.userId}:${params.supplierProductId}`;
    const existing = this.savedItems.get(key);
    if (existing) {
      return { savedAt: existing.createdAt };
    }
    const createdAt = new Date(Date.now() + this.savedItems.size);
    this.savedItems.set(key, {
      id: randomUUID(),
      userId: params.userId,
      supplierProductId: params.supplierProductId,
      createdAt,
    });
    return { savedAt: createdAt };
  }

  async removeSavedCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<boolean> {
    const key = `${params.userId}:${params.supplierProductId}`;
    return this.savedItems.delete(key);
  }

  async createAuditLog(entry: DropshippingAuditLogInput): Promise<void> {
    this.auditLogs.push({
      ...entry,
      id: randomUUID(),
      createdAt: new Date(),
    });
  }
}
