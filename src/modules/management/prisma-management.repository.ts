import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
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
} from "./types";

function toDecimalNumber(value: Prisma.Decimal | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function mapProduct(row: {
  id: string;
  userId: string;
  internalSku: string;
  title: string;
  imageUrl: string | null;
  costPrice: Prisma.Decimal;
  extraCost: Prisma.Decimal;
  brand: string | null;
  ncm: string | null;
  weightKg: Prisma.Decimal | null;
  heightCm: Prisma.Decimal | null;
  widthCm: Prisma.Decimal | null;
  lengthCm: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): InternalProductRecord {
  return {
    id: row.id,
    userId: row.userId,
    internalSku: row.internalSku,
    title: row.title,
    imageUrl: row.imageUrl,
    costPrice: Number(row.costPrice),
    extraCost: Number(row.extraCost),
    brand: row.brand,
    ncm: row.ncm,
    weightKg: toDecimalNumber(row.weightKg),
    heightCm: toDecimalNumber(row.heightCm),
    widthCm: toDecimalNumber(row.widthCm),
    lengthCm: toDecimalNumber(row.lengthCm),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapListing(row: {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: Prisma.Decimal;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  brand: string | null;
  ncm: string | null;
  weightKg: Prisma.Decimal | null;
  heightCm: Prisma.Decimal | null;
  widthCm: Prisma.Decimal | null;
  lengthCm: Prisma.Decimal | null;
  status: CatalogListingStatus;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  items: Array<{
    id: string;
    listingId: string;
    sourceType: "OWN" | "DROPSHIPPING";
    internalProductId: string | null;
    dropshippingProductId: string | null;
    quantity: number;
    sortOrder: number;
  }>;
}): CatalogListingRecord {
  const items: CatalogListingItemRecord[] = row.items.map((it) => ({
    id: it.id,
    listingId: it.listingId,
    sourceType: it.sourceType,
    internalProductId: it.internalProductId,
    dropshippingProductId: it.dropshippingProductId,
    quantity: it.quantity,
    sortOrder: it.sortOrder,
  }));

  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    description: row.description,
    imageUrl: row.imageUrl,
    salePrice: Number(row.salePrice),
    stockQuantity: row.stockQuantity,
    ownProductIds: row.ownProductIds,
    dropshippingProductIds: row.dropshippingProductIds,
    brand: row.brand,
    ncm: row.ncm,
    weightKg: toDecimalNumber(row.weightKg),
    heightCm: toDecimalNumber(row.heightCm),
    widthCm: toDecimalNumber(row.widthCm),
    lengthCm: toDecimalNumber(row.lengthCm),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    items,
  };
}

export class PrismaManagementRepository implements ManagementRepository {
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async listProductsByUser(params: {
    userId: string;
    query?: string;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{
    items: Array<InternalProductRecord & { linkedListingsCount: number }>;
    total: number;
  }> {
    const q = (params.query ?? "").trim();
    const where: Prisma.InternalProductWhereInput = {
      userId: params.userId,
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { internalSku: { contains: q, mode: "insensitive" } },
              { title: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.internalProduct.count({ where }),
      this.prisma.internalProduct.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          listingItems: {
            where: { listing: { deletedAt: null } },
            select: { listingId: true },
          },
        },
      }),
    ]);

    return {
      total,
      items: rows.map((row) => {
        const distinctListings = new Set(
          row.listingItems.map((it) => it.listingId)
        );
        return {
          ...mapProduct(row),
          linkedListingsCount: distinctListings.size,
        };
      }),
    };
  }

  async findProductById(id: string): Promise<InternalProductRecord | null> {
    const row = await this.prisma.internalProduct.findFirst({
      where: { id, deletedAt: null },
    });
    return row ? mapProduct(row) : null;
  }

  async findProductsByIdsForUser(
    userId: string,
    ids: string[]
  ): Promise<InternalProductRecord[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.internalProduct.findMany({
      where: {
        userId,
        deletedAt: null,
        id: { in: ids },
      },
    });
    return rows.map(mapProduct);
  }

  async findActiveProductBySku(
    userId: string,
    internalSku: string
  ): Promise<InternalProductRecord | null> {
    const row = await this.prisma.internalProduct.findFirst({
      where: {
        userId,
        deletedAt: null,
        internalSku: { equals: internalSku.trim(), mode: "insensitive" },
      },
    });
    return row ? mapProduct(row) : null;
  }

  async findActiveProductsBySkus(
    userId: string,
    skus: string[]
  ): Promise<InternalProductRecord[]> {
    if (skus.length === 0) return [];
    const rows = await this.prisma.internalProduct.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: skus.map((sku) => ({
          internalSku: { equals: sku.trim(), mode: "insensitive" },
        })),
      },
    });
    return rows.map(mapProduct);
  }

  async countLinkedListingsForProduct(productId: string): Promise<number> {
    const rows = await this.prisma.catalogListingItem.findMany({
      where: {
        internalProductId: productId,
        listing: { deletedAt: null },
      },
      select: { listingId: true },
      distinct: ["listingId"],
    });
    return rows.length;
  }

  async createProduct(data: CreateProductData): Promise<InternalProductRecord> {
    const created = await this.prisma.internalProduct.create({
      data: {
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
      },
    });
    return mapProduct(created);
  }

  async updateProduct(
    id: string,
    data: UpdateProductData
  ): Promise<InternalProductRecord> {
    const updated = await this.prisma.internalProduct.update({
      where: { id },
      data,
    });
    return mapProduct(updated);
  }

  async softDeleteProductAndUnlink(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const affectedItems = await tx.catalogListingItem.findMany({
        where: { internalProductId: id },
        select: { listingId: true },
        distinct: ["listingId"],
      });

      if (affectedItems.length > 0) {
        await tx.catalogListingItem.deleteMany({
          where: { internalProductId: id },
        });

        for (const { listingId } of affectedItems) {
          const listing = await tx.catalogListing.findUnique({
            where: { id: listingId },
            select: { ownProductIds: true },
          });
          if (listing) {
            await tx.catalogListing.update({
              where: { id: listingId },
              data: {
                ownProductIds: listing.ownProductIds.filter((pid) => pid !== id),
              },
            });
          }
        }
      }

      await tx.internalProduct.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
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
    return this.prisma.$transaction(async (tx) => {
      const existingProducts = await tx.internalProduct.findMany({
        where: {
          userId: params.userId,
          deletedAt: null,
        },
      });

      const bySkuLower = new Map(
        existingProducts.map((p) => [p.internalSku.toLowerCase(), p])
      );

      let createdCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      for (const row of params.rows) {
        const key = row.internalSku.trim().toLowerCase();
        const existing = bySkuLower.get(key);
        if (existing) {
          if (params.duplicatePolicy === "UPSERT") {
            const updated = await tx.internalProduct.update({
              where: { id: existing.id },
              data: {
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
              },
            });
            bySkuLower.set(key, updated);
            updatedCount += 1;
          } else {
            skippedCount += 1;
          }
        } else {
          const created = await tx.internalProduct.create({
            data: {
              userId: params.userId,
              internalSku: row.internalSku,
              title: row.title,
              costPrice: row.costPrice,
              extraCost: row.extraCost,
              imageUrl: row.imageUrl,
              brand: row.brand,
              ncm: row.ncm,
              weightKg: row.weightKg,
              heightCm: row.heightCm,
              widthCm: row.widthCm,
              lengthCm: row.lengthCm,
            },
          });
          bySkuLower.set(key, created);
          createdCount += 1;
        }
      }

      return { createdCount, updatedCount, skippedCount };
    });
  }

  async listListingsByUser(params: {
    userId: string;
    query?: string;
    status?: CatalogListingStatus;
    page: number;
    pageSize: 10 | 25 | 50;
  }): Promise<{ items: CatalogListingRecord[]; total: number }> {
    const q = (params.query ?? "").trim();
    const where: Prisma.CatalogListingWhereInput = {
      userId: params.userId,
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              {
                items: {
                  some: {
                    internalProduct: {
                      OR: [
                        { internalSku: { contains: q, mode: "insensitive" } },
                        { title: { contains: q, mode: "insensitive" } },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.catalogListing.count({ where }),
      this.prisma.catalogListing.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          items: {
            orderBy: { sortOrder: "asc" },
          },
        },
      }),
    ]);

    return {
      total,
      items: rows.map(mapListing),
    };
  }

  async findListingById(id: string): Promise<CatalogListingRecord | null> {
    const row = await this.prisma.catalogListing.findFirst({
      where: { id, deletedAt: null },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    return row ? mapListing(row) : null;
  }

  async createListing(data: CreateListingData): Promise<CatalogListingRecord> {
    const created = await this.prisma.catalogListing.create({
      data: {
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
        items: {
          create: data.items.map((item) => ({
            sourceType: item.sourceType,
            internalProductId: item.internalProductId,
            dropshippingProductId: item.dropshippingProductId,
            quantity: item.quantity,
            sortOrder: item.sortOrder,
          })),
        },
      },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    return mapListing(created);
  }

  async updateListing(
    id: string,
    data: UpdateListingData
  ): Promise<CatalogListingRecord> {
    return this.prisma.$transaction(async (tx) => {
      if (data.items) {
        await tx.catalogListingItem.deleteMany({
          where: { listingId: id },
        });
      }

      const updated = await tx.catalogListing.update({
        where: { id },
        data: {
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
          status: data.status,
          ...(data.items
            ? {
                items: {
                  create: data.items.map((item) => ({
                    sourceType: item.sourceType,
                    internalProductId: item.internalProductId,
                    dropshippingProductId: item.dropshippingProductId,
                    quantity: item.quantity,
                    sortOrder: item.sortOrder,
                  })),
                },
              }
            : {}),
        },
        include: {
          items: {
            orderBy: { sortOrder: "asc" },
          },
        },
      });

      return mapListing(updated);
    });
  }

  async softDeleteListing(id: string): Promise<void> {
    await this.prisma.catalogListing.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async recordAuditLog(input: ManagementAuditLogInput): Promise<void> {
    await this.prisma.managementAuditLog.create({
      data: {
        userId: input.userId,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        eventType: input.eventType,
        ipAnonymized: input.ipAnonymized,
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }
}
