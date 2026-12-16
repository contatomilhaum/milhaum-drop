import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import type {
  DropshippingAuditLogInput,
  DropshippingRepository,
  SupplierProductRecord,
  SupplierStockReservationPort,
  SupplierVariantAvailability,
  SupplierVariantInventoryRecord,
  SupplierVariationAttributeDefinition,
  UpsertSupplierProductInput,
} from "./types";

function toDecimalNumber(
  value: Prisma.Decimal | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function parseVariationAttributes(
  raw: Prisma.JsonValue | null | undefined
): SupplierVariationAttributeDefinition[] {
  if (!Array.isArray(raw)) return [];
  const result: SupplierVariationAttributeDefinition[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      "name" in entry &&
      "values" in entry &&
      typeof entry.name === "string" &&
      Array.isArray(entry.values)
    ) {
      result.push({
        name: entry.name,
        values: entry.values.filter((v): v is string => typeof v === "string"),
      });
    }
  }
  return result;
}

function parseVariantAttributes(
  raw: Prisma.JsonValue | null | undefined
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") {
      result[k] = v;
    }
  }
  return result;
}

function mapVariant(row: {
  id: string;
  supplierProductId: string;
  variantName: string;
  variantSku: string;
  attributes: Prisma.JsonValue;
  costPrice: Prisma.Decimal;
  trackQuantity: boolean;
  quantity: number;
  availabilityStatus: SupplierVariantAvailability;
  createdAt: Date;
  updatedAt: Date;
}): SupplierVariantInventoryRecord {
  return {
    id: row.id,
    supplierProductId: row.supplierProductId,
    variantName: row.variantName,
    variantSku: row.variantSku,
    attributes: parseVariantAttributes(row.attributes),
    costPrice: Number(row.costPrice),
    trackQuantity: row.trackQuantity,
    quantity: row.quantity,
    availabilityStatus: row.availabilityStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapProduct(row: {
  id: string;
  supplierName: string;
  supplierSku: string;
  title: string;
  description: string | null;
  mainImageUrl: string | null;
  imageUrls: string[];
  baseCostPrice: Prisma.Decimal;
  brand: string | null;
  ncm: string | null;
  weightKg: Prisma.Decimal | null;
  heightCm: Prisma.Decimal | null;
  widthCm: Prisma.Decimal | null;
  lengthCm: Prisma.Decimal | null;
  hasVariants: boolean;
  variationAttributes: Prisma.JsonValue | null;
  stockQuantity: number;
  trackQuantity: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  variants?: Array<{
    id: string;
    supplierProductId: string;
    variantName: string;
    variantSku: string;
    attributes: Prisma.JsonValue;
    costPrice: Prisma.Decimal;
    trackQuantity: boolean;
    quantity: number;
    availabilityStatus: SupplierVariantAvailability;
    createdAt: Date;
    updatedAt: Date;
  }>;
}): SupplierProductRecord {
  return {
    id: row.id,
    supplierName: row.supplierName,
    supplierSku: row.supplierSku,
    title: row.title,
    description: row.description,
    mainImageUrl: row.mainImageUrl,
    imageUrls: row.imageUrls,
    baseCostPrice: Number(row.baseCostPrice),
    brand: row.brand,
    ncm: row.ncm,
    weightKg: toDecimalNumber(row.weightKg),
    heightCm: toDecimalNumber(row.heightCm),
    widthCm: toDecimalNumber(row.widthCm),
    lengthCm: toDecimalNumber(row.lengthCm),
    hasVariants: row.hasVariants,
    variationAttributes: parseVariationAttributes(row.variationAttributes),
    stockQuantity: row.stockQuantity,
    trackQuantity: row.trackQuantity,
    active: row.active,
    variants: (row.variants ?? []).map(mapVariant),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function buildSearchWhere(query: string): Prisma.SupplierProductWhereInput {
  const q = query.trim();
  if (!q) return {};
  return {
    OR: [
      { title: { contains: q, mode: "insensitive" } },
      { supplierName: { contains: q, mode: "insensitive" } },
      { supplierSku: { contains: q, mode: "insensitive" } },
      {
        variants: {
          some: {
            OR: [
              { variantSku: { contains: q, mode: "insensitive" } },
              { variantName: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      },
    ],
  };
}

export class PrismaDropshippingRepository
  implements DropshippingRepository, SupplierStockReservationPort
{
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async countActiveCatalogProducts(): Promise<number> {
    return this.prisma.supplierProduct.count({
      where: { active: true },
    });
  }

  async upsertCatalogProducts(
    items: UpsertSupplierProductInput[]
  ): Promise<number> {
    let processed = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        const upserted = await tx.supplierProduct.upsert({
          where: { supplierSku: item.supplierSku },
          create: {
            supplierName: item.supplierName,
            supplierSku: item.supplierSku,
            title: item.title,
            description: item.description,
            mainImageUrl: item.mainImageUrl,
            imageUrls: item.imageUrls,
            baseCostPrice: item.baseCostPrice,
            brand: item.brand,
            ncm: item.ncm,
            weightKg: item.weightKg,
            heightCm: item.heightCm,
            widthCm: item.widthCm,
            lengthCm: item.lengthCm,
            hasVariants: item.hasVariants,
            variationAttributes:
              item.variationAttributes.length > 0
                ? (item.variationAttributes as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            stockQuantity: item.stockQuantity,
            trackQuantity: item.trackQuantity,
            active: item.active,
          },
          update: {
            supplierName: item.supplierName,
            title: item.title,
            description: item.description,
            mainImageUrl: item.mainImageUrl,
            imageUrls: item.imageUrls,
            baseCostPrice: item.baseCostPrice,
            brand: item.brand,
            ncm: item.ncm,
            weightKg: item.weightKg,
            heightCm: item.heightCm,
            widthCm: item.widthCm,
            lengthCm: item.lengthCm,
            hasVariants: item.hasVariants,
            variationAttributes:
              item.variationAttributes.length > 0
                ? (item.variationAttributes as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            stockQuantity: item.stockQuantity,
            trackQuantity: item.trackQuantity,
            active: item.active,
          },
        });

        for (const variant of item.variants) {
          await tx.supplierVariantInventory.upsert({
            where: { variantSku: variant.variantSku },
            create: {
              supplierProductId: upserted.id,
              variantName: variant.variantName,
              variantSku: variant.variantSku,
              attributes: variant.attributes as Prisma.InputJsonValue,
              costPrice: variant.costPrice,
              trackQuantity: variant.trackQuantity,
              quantity: variant.quantity,
              availabilityStatus: variant.availabilityStatus,
            },
            update: {
              supplierProductId: upserted.id,
              variantName: variant.variantName,
              attributes: variant.attributes as Prisma.InputJsonValue,
              costPrice: variant.costPrice,
              trackQuantity: variant.trackQuantity,
              quantity: variant.quantity,
              availabilityStatus: variant.availabilityStatus,
            },
          });
        }

        processed += 1;
      }
    });

    return processed;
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
    const where: Prisma.SupplierProductWhereInput = {
      active: true,
      ...buildSearchWhere(params.query),
    };

    const [total, rows] = await Promise.all([
      this.prisma.supplierProduct.count({ where }),
      this.prisma.supplierProduct.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { title: "asc" }],
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          variants: { orderBy: { variantName: "asc" } },
          savedByUsers: {
            where: { userId: params.userId },
            select: { createdAt: true },
          },
        },
      }),
    ]);

    return {
      total,
      items: rows.map((row) => ({
        product: mapProduct(row),
        savedAt: row.savedByUsers[0]?.createdAt ?? null,
      })),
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
    const productFilter: Prisma.SupplierProductWhereInput = {
      active: true,
      ...buildSearchWhere(params.query),
    };

    const where: Prisma.UserSavedCatalogItemWhereInput = {
      userId: params.userId,
      supplierProduct: productFilter,
    };

    const [totalAllSaved, total, rows] = await Promise.all([
      this.prisma.userSavedCatalogItem.count({
        where: { userId: params.userId, supplierProduct: { active: true } },
      }),
      this.prisma.userSavedCatalogItem.count({ where }),
      this.prisma.userSavedCatalogItem.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          supplierProduct: {
            include: {
              variants: { orderBy: { variantName: "asc" } },
            },
          },
        },
      }),
    ]);

    return {
      totalAllSaved,
      total,
      items: rows.map((row) => ({
        product: mapProduct(row.supplierProduct),
        savedAt: row.createdAt,
      })),
    };
  }

  async findActiveCatalogProductById(
    supplierProductId: string
  ): Promise<SupplierProductRecord | null> {
    const row = await this.prisma.supplierProduct.findFirst({
      where: { id: supplierProductId, active: true },
      include: {
        variants: { orderBy: { variantName: "asc" } },
      },
    });
    return row ? mapProduct(row) : null;
  }

  async findActiveCatalogProductDetailForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ product: SupplierProductRecord; savedAt: Date | null } | null> {
    const row = await this.prisma.supplierProduct.findFirst({
      where: { id: params.supplierProductId, active: true },
      include: {
        variants: { orderBy: { variantName: "asc" } },
        savedByUsers: {
          where: { userId: params.userId },
          select: { createdAt: true },
        },
      },
    });
    if (!row) return null;
    return {
      product: mapProduct(row),
      savedAt: row.savedByUsers[0]?.createdAt ?? null,
    };
  }

  async findCatalogProductsByIds(
    supplierProductIds: string[]
  ): Promise<SupplierProductRecord[]> {
    if (supplierProductIds.length === 0) return [];
    const rows = await this.prisma.supplierProduct.findMany({
      where: {
        id: { in: supplierProductIds },
        active: true,
      },
      include: {
        variants: { orderBy: { variantName: "asc" } },
      },
    });
    return rows.map(mapProduct);
  }

  async saveCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<{ savedAt: Date }> {
    const saved = await this.prisma.userSavedCatalogItem.upsert({
      where: {
        userId_supplierProductId: {
          userId: params.userId,
          supplierProductId: params.supplierProductId,
        },
      },
      create: {
        userId: params.userId,
        supplierProductId: params.supplierProductId,
      },
      update: {},
    });
    return { savedAt: saved.createdAt };
  }

  async removeSavedCatalogItemForUser(params: {
    userId: string;
    supplierProductId: string;
  }): Promise<boolean> {
    const res = await this.prisma.userSavedCatalogItem.deleteMany({
      where: {
        userId: params.userId,
        supplierProductId: params.supplierProductId,
      },
    });
    return res.count > 0;
  }

  async createAuditLog(entry: DropshippingAuditLogInput): Promise<void> {
    await this.prisma.dropshippingAuditLog.create({
      data: {
        userId: entry.userId ?? null,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        eventType: entry.eventType,
        ipAnonymized: entry.ipAnonymized ?? null,
        metadata: entry.metadata
          ? (entry.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }

  async reserveVariantStock(params: {
    supplierProductId: string;
    supplierVariantId: string | null;
    quantity: number;
  }): Promise<{ reserved: boolean; remainingQuantity: number }> {
    const requested = Math.max(1, Math.trunc(params.quantity));
    return this.prisma.$transaction(async (tx) => {
      if (params.supplierVariantId) {
        const variant = await tx.supplierVariantInventory.findFirst({
          where: {
            id: params.supplierVariantId,
            supplierProductId: params.supplierProductId,
          },
        });
        if (!variant || variant.availabilityStatus === "OUT_OF_STOCK") {
          return { reserved: false, remainingQuantity: 0 };
        }
        if (!variant.trackQuantity) {
          return { reserved: true, remainingQuantity: variant.quantity };
        }

        const updated = await tx.supplierVariantInventory.updateMany({
          where: {
            id: variant.id,
            availabilityStatus: "IN_STOCK",
            quantity: { gte: requested },
          },
          data: {
            quantity: { decrement: requested },
          },
        });
        if (updated.count === 0) {
          return { reserved: false, remainingQuantity: variant.quantity };
        }

        const after = await tx.supplierVariantInventory.findUniqueOrThrow({
          where: { id: variant.id },
        });
        if (after.quantity <= 0) {
          await tx.supplierVariantInventory.update({
            where: { id: variant.id },
            data: { availabilityStatus: "OUT_OF_STOCK" },
          });
        }
        return { reserved: true, remainingQuantity: after.quantity };
      }

      const product = await tx.supplierProduct.findFirst({
        where: { id: params.supplierProductId, active: true },
      });
      if (!product) {
        return { reserved: false, remainingQuantity: 0 };
      }
      if (!product.trackQuantity) {
        return { reserved: true, remainingQuantity: product.stockQuantity };
      }

      const updated = await tx.supplierProduct.updateMany({
        where: {
          id: product.id,
          active: true,
          stockQuantity: { gte: requested },
        },
        data: {
          stockQuantity: { decrement: requested },
        },
      });
      if (updated.count === 0) {
        return { reserved: false, remainingQuantity: product.stockQuantity };
      }

      const after = await tx.supplierProduct.findUniqueOrThrow({
        where: { id: product.id },
      });
      return { reserved: true, remainingQuantity: after.stockQuantity };
    });
  }
}
