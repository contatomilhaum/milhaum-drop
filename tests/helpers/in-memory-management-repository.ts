import { randomUUID } from "node:crypto";
import {
  formatVariantLabel,
  type CatalogListingItemRecord,
  type CatalogListingRecord,
  type CatalogListingStatus,
  type CreateListingData,
  type CreateProductData,
  type DuplicateImportPolicy,
  type InternalProductRecord,
  type ManagementAuditLogInput,
  type ManagementRepository,
  type ProductVariantRecord,
  type SpreadsheetImportConfirmResult,
  type UpdateListingData,
  type UpdateProductData,
  type VariationAttributeDefinition,
} from "@/modules/management/types";

function mergeAttrs(
  current: VariationAttributeDefinition[],
  attributes: Record<string, string>
): VariationAttributeDefinition[] {
  const byName = new Map<string, Set<string>>();
  for (const def of current) {
    byName.set(def.name, new Set(def.values));
  }
  for (const [k, v] of Object.entries(attributes)) {
    const set = byName.get(k) ?? new Set<string>();
    set.add(v);
    byName.set(k, set);
  }
  return Array.from(byName.entries()).map(([name, values]) => ({
    name,
    values: Array.from(values),
  }));
}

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
        if (
          p.internalSku.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q)
        ) {
          return true;
        }
        return p.variants.some(
          (v) =>
            v.deletedAt === null &&
            (v.variantSku.toLowerCase().includes(q) ||
              v.label.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const paged = filtered.slice(start, start + params.pageSize);

    const items = await Promise.all(
      paged.map(async (p) => ({
        ...p,
        variants: p.variants.filter((v) => v.deletedAt === null),
        linkedListingsCount: await this.countLinkedListingsForProduct(p.id),
      }))
    );

    return { items, total };
  }

  async findProductById(id: string): Promise<InternalProductRecord | null> {
    const found = this.products.get(id);
    if (!found || found.deletedAt !== null) return null;
    return {
      ...found,
      variants: found.variants.filter((v) => v.deletedAt === null),
    };
  }

  async findProductsByIdsForUser(
    userId: string,
    ids: string[]
  ): Promise<InternalProductRecord[]> {
    const idSet = new Set(ids);
    return Array.from(this.products.values())
      .filter((p) => p.userId === userId && p.deletedAt === null && idSet.has(p.id))
      .map((p) => ({
        ...p,
        variants: p.variants.filter((v) => v.deletedAt === null),
      }));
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
        return {
          ...p,
          variants: p.variants.filter((v) => v.deletedAt === null),
        };
      }
    }
    return null;
  }

  async findActiveProductsBySkus(
    userId: string,
    skus: string[]
  ): Promise<InternalProductRecord[]> {
    const set = new Set(skus.map((s) => s.trim().toLowerCase()));
    return Array.from(this.products.values())
      .filter(
        (p) =>
          p.userId === userId &&
          p.deletedAt === null &&
          set.has(p.internalSku.toLowerCase())
      )
      .map((p) => ({
        ...p,
        variants: p.variants.filter((v) => v.deletedAt === null),
      }));
  }

  async findActiveVariantsBySkus(
    userId: string,
    skus: string[]
  ): Promise<ProductVariantRecord[]> {
    const set = new Set(skus.map((s) => s.trim().toLowerCase()));
    const result: ProductVariantRecord[] = [];
    for (const p of this.products.values()) {
      if (p.userId !== userId || p.deletedAt !== null) continue;
      for (const v of p.variants) {
        if (v.deletedAt === null && set.has(v.variantSku.toLowerCase())) {
          result.push(v);
        }
      }
    }
    return result;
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
    const id = randomUUID();
    const variants: ProductVariantRecord[] = data.variants.map((v) => ({
      id: v.id ?? randomUUID(),
      productId: id,
      userId: data.userId,
      variantSku: v.variantSku,
      label: formatVariantLabel(v.attributes, v.label),
      attributes: v.attributes,
      costPrice: v.costPrice,
      extraCost: v.extraCost,
      imageUrl: v.imageUrl,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    }));
    const record: InternalProductRecord = {
      id,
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
      variationAttributes: data.variationAttributes,
      variants,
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
    const now = new Date();
    const definedEntries = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined)
    ) as Partial<UpdateProductData>;

    let nextVariants = existing.variants;
    if (definedEntries.variants !== undefined) {
      nextVariants = definedEntries.variants.map((v) => {
        const match =
          (v.id
            ? existing.variants.find((ev) => ev.id === v.id)
            : undefined) ??
          existing.variants.find(
            (ev) => ev.variantSku.toLowerCase() === v.variantSku.toLowerCase()
          );
        return {
          id: match?.id ?? v.id ?? randomUUID(),
          productId: id,
          userId: existing.userId,
          variantSku: v.variantSku,
          label: formatVariantLabel(v.attributes, v.label),
          attributes: v.attributes,
          costPrice: v.costPrice,
          extraCost: v.extraCost,
          imageUrl: v.imageUrl,
          createdAt: match?.createdAt ?? now,
          updatedAt: now,
          deletedAt: null,
        };
      });
    }

    const updated: InternalProductRecord = {
      ...existing,
      ...definedEntries,
      variants: nextVariants,
      updatedAt: now,
    };
    this.products.set(id, updated);
    return updated;
  }

  async softDeleteProductAndUnlink(id: string): Promise<void> {
    const existing = this.products.get(id);
    if (!existing) return;
    const now = new Date();
    this.products.set(id, {
      ...existing,
      variants: existing.variants.map((v) => ({ ...v, deletedAt: now })),
      deletedAt: now,
      updatedAt: now,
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
  }): Promise<SpreadsheetImportConfirmResult> {
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    const productRows = params.rows.filter((r) => r.rowType === "PRODUCT");
    const variantRows = params.rows.filter((r) => r.rowType === "VARIANT");

    for (const row of productRows) {
      const existing = await this.findActiveProductBySku(
        params.userId,
        row.internalSku
      );
      if (existing) {
        if (params.duplicatePolicy === "UPSERT") {
          await this.updateProduct(existing.id, {
            title: row.title,
            costPrice: row.costPrice ?? existing.costPrice,
            extraCost: row.extraCost ?? existing.extraCost,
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
          internalSku: row.internalSku,
          title: row.title,
          costPrice: row.costPrice ?? 0,
          extraCost: row.extraCost ?? 0,
          imageUrl: row.imageUrl,
          brand: row.brand,
          ncm: row.ncm,
          weightKg: row.weightKg,
          heightCm: row.heightCm,
          widthCm: row.widthCm,
          lengthCm: row.lengthCm,
          variationAttributes: [],
          variants: [],
        });
        createdCount += 1;
      }
    }

    for (const row of variantRows) {
      if (!row.parentSku || !row.attributes) {
        skippedCount += 1;
        continue;
      }
      const parent = await this.findActiveProductBySku(
        params.userId,
        row.parentSku
      );
      if (!parent) {
        skippedCount += 1;
        continue;
      }

      const existingVar = parent.variants.find(
        (v) => v.variantSku.toLowerCase() === row.internalSku.toLowerCase()
      );
      const label = formatVariantLabel(row.attributes, row.title || null);
      const nextVariationAttrs = mergeAttrs(
        parent.variationAttributes,
        row.attributes
      );

      if (existingVar) {
        if (params.duplicatePolicy === "UPSERT") {
          const nextVariants = parent.variants.map((v) =>
            v.id === existingVar.id
              ? {
                  ...v,
                  label,
                  attributes: row.attributes!,
                  costPrice: row.costPrice ?? v.costPrice,
                  extraCost: row.extraCost ?? v.extraCost,
                  imageUrl: row.imageUrl ?? v.imageUrl,
                }
              : v
          );
          await this.updateProduct(parent.id, {
            variationAttributes: nextVariationAttrs,
            variants: nextVariants,
          });
          updatedCount += 1;
        } else {
          skippedCount += 1;
        }
      } else {
        const now = new Date();
        const nextVariants = [
          ...parent.variants,
          {
            id: randomUUID(),
            productId: parent.id,
            userId: params.userId,
            variantSku: row.internalSku,
            label,
            attributes: row.attributes,
            costPrice: row.costPrice,
            extraCost: row.extraCost,
            imageUrl: row.imageUrl,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          },
        ];
        await this.updateProduct(parent.id, {
          variationAttributes: nextVariationAttrs,
          variants: nextVariants,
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
          const varMatch =
            it.productVariantId &&
            prod?.variants.some(
              (v) =>
                v.id === it.productVariantId &&
                (v.variantSku.toLowerCase().includes(q) ||
                  v.label.toLowerCase().includes(q))
            );
          return (
            Boolean(varMatch) ||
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
      supplierVariantId: item.supplierVariantId ?? null,
    }));
    const record: CatalogListingRecord = {
      id,
      userId: data.userId,
      title: data.title,
      description: data.description,
      imageUrl: data.imageUrl,
      imageUrls: data.imageUrls,
      isKit: data.isKit,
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
      status: data.status ?? "NOT_CONNECTED",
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
          supplierVariantId: item.supplierVariantId ?? null,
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
