import { randomUUID } from "node:crypto";
import type {
  CatalogListingItemRecord,
  CatalogListingRecord,
  CatalogListingStatus,
  CreateListingData,
  CreateProductData,
  DuplicateImportPolicy,
  InternalProductRecord,
  ManagementAuditLogInput,
  ManagementRepository,
  SpreadsheetImportConfirmResult,
  UpdateListingData,
  UpdateProductData,
} from "@/modules/management/types";

export class InMemoryManagementRepository implements ManagementRepository {
  readonly products = new Map<string, InternalProductRecord>();
  readonly listings = new Map<string, CatalogListingRecord>();
  readonly auditLogs: Array<
    ManagementAuditLogInput & { id: string; createdAt: Date }
  > = [];

  async listProductsByUser(params: {
    userId: string;
    query?: string;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: Array<InternalProductRecord & { linkedListingsCount: number }>;
    total: number;
  }> {
    const q = (params.query ?? "").trim().toLowerCase();
    const filtered = Array.from(this.products.values())
      .filter((p) => {
        if (p.userId !== params.userId || p.deletedAt !== null) return false;
        if (!q) return true;
        return (
          p.internalSku.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const paged = filtered.slice(start, start + params.pageSize);

    const items = await Promise.all(
      paged.map(async (p) => ({
        ...p,
        linkedListingsCount: await this.countLinkedListingsForProduct(p.id),
      }))
    );

    return { items, total };
  }

  async findProductById(id: string): Promise<InternalProductRecord | null> {
    const found = this.products.get(id);
    if (!found || found.deletedAt !== null) return null;
    return found;
  }

  async findProductsByIdsForUser(
    userId: string,
    ids: string[]
  ): Promise<InternalProductRecord[]> {
    const idSet = new Set(ids);
    return Array.from(this.products.values()).filter(
      (p) => p.userId === userId && p.deletedAt === null && idSet.has(p.id)
    );
  }

  async findActiveProductBySku(
    userId: string,
    internalSku: string
  ): Promise<InternalProductRecord | null> {
    const target = internalSku.trim().toLowerCase();
    for (const p of this.products.values()) {
      if (
        p.userId === userId &&
        p.deletedAt === null &&
        p.internalSku.toLowerCase() === target
      ) {
        return p;
      }
    }
    return null;
  }

  async findActiveProductsBySkus(
    userId: string,
    skus: string[]
  ): Promise<InternalProductRecord[]> {
    const set = new Set(skus.map((s) => s.trim().toLowerCase()));
    return Array.from(this.products.values()).filter(
      (p) =>
        p.userId === userId &&
        p.deletedAt === null &&
        set.has(p.internalSku.toLowerCase())
    );
  }

  async countLinkedListingsForProduct(productId: string): Promise<number> {
    let count = 0;
    for (const l of this.listings.values()) {
      if (l.deletedAt !== null) continue;
      if (l.items.some((it) => it.internalProductId === productId)) {
        count += 1;
      }
    }
    return count;
  }

  async createProduct(data: CreateProductData): Promise<InternalProductRecord> {
    const now = new Date();
    const record: InternalProductRecord = {
      id: randomUUID(),
      userId: data.userId,
      internalSku: data.internalSku,
      title: data.title,
      imageUrl: data.imageUrl,
      costPrice: data.costPrice,
      extraCost: data.extraCost,
      brand: data.brand,
      ncm: data.ncm,
      weightKg: data.weightKg,
      heightCm: data.heightCm,
      widthCm: data.widthCm,
      lengthCm: data.lengthCm,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.products.set(record.id, record);
    return record;
  }

  async updateProduct(
    id: string,
    data: UpdateProductData
  ): Promise<InternalProductRecord> {
    const existing = this.products.get(id);
    if (!existing) {
      throw new Error(`Product ${id} not found`);
    }
    const definedEntries = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined)
    ) as Partial<UpdateProductData>;

    const updated: InternalProductRecord = {
      ...existing,
      ...definedEntries,
      updatedAt: new Date(),
    };
    this.products.set(id, updated);
    return updated;
  }

  async softDeleteProductAndUnlink(id: string): Promise<void> {
    const existing = this.products.get(id);
    if (!existing) return;
    this.products.set(id, {
      ...existing,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
    for (const [listingId, listing] of this.listings.entries()) {
      const nextOwnIds = listing.ownProductIds.filter((pid) => pid !== id);
      const nextItems = listing.items.filter((it) => it.internalProductId !== id);
      this.listings.set(listingId, {
        ...listing,
        ownProductIds: nextOwnIds,
        items: nextItems,
      });
    }
  }

  async applyBulkProductImport(params: {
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
  }): Promise<SpreadsheetImportConfirmResult> {
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const row of params.rows) {
      const existing = await this.findActiveProductBySku(
        params.userId,
        row.internalSku
      );
      if (existing) {
        if (params.duplicatePolicy === "UPSERT") {
          await this.updateProduct(existing.id, {
            title: row.title,
            costPrice: row.costPrice,
            extraCost: row.extraCost,
            imageUrl: row.imageUrl ?? existing.imageUrl,
            brand: row.brand ?? existing.brand,
            ncm: row.ncm ?? existing.ncm,
            weightKg: row.weightKg ?? existing.weightKg,
            heightCm: row.heightCm ?? existing.heightCm,
            widthCm: row.widthCm ?? existing.widthCm,
            lengthCm: row.lengthCm ?? existing.lengthCm,
          });
          updatedCount += 1;
        } else {
          skippedCount += 1;
        }
      } else {
        await this.createProduct({
          userId: params.userId,
          ...row,
        });
        createdCount += 1;
      }
    }

    return { createdCount, updatedCount, skippedCount };
  }

  async listListingsByUser(params: {
    userId: string;
    query?: string;
    status?: CatalogListingStatus;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{ items: CatalogListingRecord[]; total: number }> {
    const q = (params.query ?? "").trim().toLowerCase();
    const filtered = Array.from(this.listings.values())
      .filter((l) => {
        if (l.userId !== params.userId || l.deletedAt !== null) return false;
        if (params.status && l.status !== params.status) return false;
        if (!q) return true;
        if (l.title.toLowerCase().includes(q)) return true;
        return l.items.some((it) => {
          if (!it.internalProductId) return false;
          const prod = this.products.get(it.internalProductId);
          return (
            prod?.internalSku.toLowerCase().includes(q) ||
            prod?.title.toLowerCase().includes(q)
          );
        });
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    return {
      items: filtered.slice(start, start + params.pageSize),
      total,
    };
  }

  async findListingById(id: string): Promise<CatalogListingRecord | null> {
    const found = this.listings.get(id);
    if (!found || found.deletedAt !== null) return null;
    return found;
  }

  async createListing(data: CreateListingData): Promise<CatalogListingRecord> {
    const id = randomUUID();
    const now = new Date();
    const items: CatalogListingItemRecord[] = data.items.map((item) => ({
      id: randomUUID(),
      listingId: id,
      ...item,
    }));
    const record: CatalogListingRecord = {
      id,
      userId: data.userId,
      title: data.title,
      description: data.description,
      imageUrl: data.imageUrl,
      salePrice: data.salePrice,
      stockQuantity: data.stockQuantity,
      ownProductIds: data.ownProductIds,
      dropshippingProductIds: data.dropshippingProductIds,
      brand: data.brand,
      ncm: data.ncm,
      weightKg: data.weightKg,
      heightCm: data.heightCm,
      widthCm: data.widthCm,
      lengthCm: data.lengthCm,
      status: data.status ?? "DRAFT",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      items,
    };
    this.listings.set(id, record);
    return record;
  }

  async updateListing(
    id: string,
    data: UpdateListingData
  ): Promise<CatalogListingRecord> {
    const existing = this.listings.get(id);
    if (!existing) {
      throw new Error(`Listing ${id} not found`);
    }
    const definedEntries = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined)
    ) as Partial<UpdateListingData>;

    const items: CatalogListingItemRecord[] = definedEntries.items
      ? definedEntries.items.map((item) => ({
          id: randomUUID(),
          listingId: id,
          ...item,
        }))
      : existing.items;

    const updated: CatalogListingRecord = {
      ...existing,
      ...definedEntries,
      items,
      updatedAt: new Date(),
    };
    this.listings.set(id, updated);
    return updated;
  }

  async softDeleteListing(id: string): Promise<void> {
    const existing = this.listings.get(id);
    if (!existing) return;
    this.listings.set(id, {
      ...existing,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async recordAuditLog(input: ManagementAuditLogInput): Promise<void> {
    this.auditLogs.push({
      id: randomUUID(),
      createdAt: new Date(),
      ...input,
    });
  }
}
