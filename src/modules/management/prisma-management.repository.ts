import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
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
} from "./types";

function toDecimalNumber(
  value: Prisma.Decimal | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function parseVariationAttributes(
  raw: Prisma.JsonValue | null | undefined
): VariationAttributeDefinition[] {
  if (!Array.isArray(raw)) return [];
  const result: VariationAttributeDefinition[] = [];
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
  productId: string;
  userId: string;
  variantSku: string;
  label: string;
  attributes: Prisma.JsonValue;
  costPrice: Prisma.Decimal | null;
  extraCost: Prisma.Decimal | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): ProductVariantRecord {
  return {
    id: row.id,
    productId: row.productId,
    userId: row.userId,
    variantSku: row.variantSku,
    label: row.label,
    attributes: parseVariantAttributes(row.attributes),
    costPrice: toDecimalNumber(row.costPrice),
    extraCost: toDecimalNumber(row.extraCost),
    imageUrl: row.imageUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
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
  variationAttributes: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  variants?: Array<{
    id: string;
    productId: string;
    userId: string;
    variantSku: string;
    label: string;
    attributes: Prisma.JsonValue;
    costPrice: Prisma.Decimal | null;
    extraCost: Prisma.Decimal | null;
    imageUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }>;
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
    variationAttributes: parseVariationAttributes(row.variationAttributes),
    variants: (row.variants ?? []).map(mapVariant),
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
  imageUrls: string[];
  isKit: boolean;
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
    productVariantId: string | null;
    dropshippingProductId: string | null;
    supplierVariantId: string | null;
    quantity: number;
    salePrice: Prisma.Decimal | null;
    stockQuantity: number | null;
    sortOrder: number;
  }>;
}): CatalogListingRecord {
  const items: CatalogListingItemRecord[] = row.items.map((it) => ({
    id: it.id,
    listingId: it.listingId,
    sourceType: it.sourceType,
    internalProductId: it.internalProductId,
    productVariantId: it.productVariantId,
    dropshippingProductId: it.dropshippingProductId,
    supplierVariantId: it.supplierVariantId,
    quantity: it.quantity,
    salePrice: toDecimalNumber(it.salePrice),
    stockQuantity: it.stockQuantity,
    sortOrder: it.sortOrder,
  }));

  const normalizedImages =
    row.imageUrls.length > 0
      ? row.imageUrls
      : row.imageUrl
      ? [row.imageUrl]
      : [];

  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    description: row.description,
    imageUrl: normalizedImages[0] ?? null,
    imageUrls: normalizedImages,
    isKit: row.isKit,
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

function mergeVariationAttributes(
  current: VariationAttributeDefinition[],
  attributes: Record<string, string>
): VariationAttributeDefinition[] {
  const byName = new Map<string, Set<string>>();
  for (const def of current) {
    byName.set(def.name, new Set(def.values));
  }
  for (const [k, v] of Object.entries(attributes)) {
    const existing = byName.get(k) ?? new Set<string>();
    existing.add(v);
    byName.set(k, existing);
  }
  return Array.from(byName.entries()).map(([name, values]) => ({
    name,
    values: Array.from(values),
  }));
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
              {
                variants: {
                  some: {
                    deletedAt: null,
                    OR: [
                      { variantSku: { contains: q, mode: "insensitive" } },
                      { label: { contains: q, mode: "insensitive" } },
                    ],
                  },
                },
              },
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
          variants: {
            where: { deletedAt: null },
            orderBy: { createdAt: "asc" },
          },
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
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
      },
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
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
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
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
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
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    return rows.map(mapProduct);
  }

  async findActiveVariantsBySkus(
    userId: string,
    skus: string[]
  ): Promise<ProductVariantRecord[]> {
    if (skus.length === 0) return [];
    const rows = await this.prisma.productVariant.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: skus.map((sku) => ({
          variantSku: { equals: sku.trim(), mode: "insensitive" },
        })),
      },
    });
    return rows.map(mapVariant);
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
        variationAttributes:
          data.variationAttributes as unknown as Prisma.InputJsonValue,
        variants:
          data.variants.length > 0
            ? {
                create: data.variants.map((v) => ({
                  userId: data.userId,
                  variantSku: v.variantSku,
                  label: formatVariantLabel(v.attributes, v.label),
                  attributes: v.attributes as Prisma.InputJsonValue,
                  costPrice: v.costPrice,
                  extraCost: v.extraCost,
                  imageUrl: v.imageUrl,
                })),
              }
            : undefined,
      },
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    return mapProduct(created);
  }

  async updateProduct(
    id: string,
    data: UpdateProductData
  ): Promise<InternalProductRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.internalProduct.findUniqueOrThrow({
        where: { id },
        include: { variants: { where: { deletedAt: null } } },
      });

      if (data.variants !== undefined) {
        const incomingById = new Map(
          data.variants.filter((v) => v.id).map((v) => [v.id!, v])
        );
        const now = new Date();

        // Soft-delete variantes removidas
        for (const existingVar of existing.variants) {
          const matched =
            incomingById.get(existingVar.id) ??
            data.variants.find(
              (v) =>
                !v.id &&
                v.variantSku.toLowerCase() ===
                  existingVar.variantSku.toLowerCase()
            );
          if (!matched) {
            await tx.productVariant.update({
              where: { id: existingVar.id },
              data: { deletedAt: now },
            });
          }
        }

        // Upsert variantes mantidas ou novas
        for (const v of data.variants) {
          const existingMatch =
            (v.id
              ? existing.variants.find((ev) => ev.id === v.id)
              : undefined) ??
            existing.variants.find(
              (ev) => ev.variantSku.toLowerCase() === v.variantSku.toLowerCase()
            );

          if (existingMatch) {
            await tx.productVariant.update({
              where: { id: existingMatch.id },
              data: {
                variantSku: v.variantSku,
                label: formatVariantLabel(v.attributes, v.label),
                attributes: v.attributes as Prisma.InputJsonValue,
                costPrice: v.costPrice,
                extraCost: v.extraCost,
                imageUrl: v.imageUrl,
                deletedAt: null,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                userId: existing.userId,
                variantSku: v.variantSku,
                label: formatVariantLabel(v.attributes, v.label),
                attributes: v.attributes as Prisma.InputJsonValue,
                costPrice: v.costPrice,
                extraCost: v.extraCost,
                imageUrl: v.imageUrl,
              },
            });
          }
        }
      }

      const updated = await tx.internalProduct.update({
        where: { id },
        data: {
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
          ...(data.variationAttributes !== undefined
            ? {
                variationAttributes:
                  data.variationAttributes as unknown as Prisma.InputJsonValue,
              }
            : {}),
        },
        include: {
          variants: {
            where: { deletedAt: null },
            orderBy: { createdAt: "asc" },
          },
        },
      });
      return mapProduct(updated);
    });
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

      const now = new Date();
      await tx.productVariant.updateMany({
        where: { productId: id, deletedAt: null },
        data: { deletedAt: now },
      });

      await tx.internalProduct.update({
        where: { id },
        data: { deletedAt: now },
      });
    });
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
    return this.prisma.$transaction(async (tx) => {
      const existingProducts = await tx.internalProduct.findMany({
        where: { userId: params.userId, deletedAt: null },
      });
      const existingVariants = await tx.productVariant.findMany({
        where: { userId: params.userId, deletedAt: null },
      });

      const productBySku = new Map(
        existingProducts.map((p) => [p.internalSku.toLowerCase(), p])
      );
      const variantBySku = new Map(
        existingVariants.map((v) => [v.variantSku.toLowerCase(), v])
      );

      let createdCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      const productRows = params.rows.filter((r) => r.rowType === "PRODUCT");
      const variantRows = params.rows.filter((r) => r.rowType === "VARIANT");

      for (const row of productRows) {
        const key = row.internalSku.trim().toLowerCase();
        const existing = productBySku.get(key);
        if (existing) {
          if (params.duplicatePolicy === "UPSERT") {
            const updated = await tx.internalProduct.update({
              where: { id: existing.id },
              data: {
                title: row.title,
                costPrice: row.costPrice ?? Number(existing.costPrice),
                extraCost: row.extraCost ?? Number(existing.extraCost),
                imageUrl: row.imageUrl ?? existing.imageUrl,
                brand: row.brand ?? existing.brand,
                ncm: row.ncm ?? existing.ncm,
                weightKg: row.weightKg ?? existing.weightKg,
                heightCm: row.heightCm ?? existing.heightCm,
                widthCm: row.widthCm ?? existing.widthCm,
                lengthCm: row.lengthCm ?? existing.lengthCm,
              },
            });
            productBySku.set(key, updated);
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
              costPrice: row.costPrice ?? 0,
              extraCost: row.extraCost ?? 0,
              imageUrl: row.imageUrl,
              brand: row.brand,
              ncm: row.ncm,
              weightKg: row.weightKg,
              heightCm: row.heightCm,
              widthCm: row.widthCm,
              lengthCm: row.lengthCm,
              variationAttributes: [] as unknown as Prisma.InputJsonValue,
            },
          });
          productBySku.set(key, created);
          createdCount += 1;
        }
      }

      for (const row of variantRows) {
        const parentKey = (row.parentSku ?? "").trim().toLowerCase();
        const parent = productBySku.get(parentKey);
        if (!parent || !row.attributes) {
          skippedCount += 1;
          continue;
        }

        const mergedAttrs = mergeVariationAttributes(
          parseVariationAttributes(parent.variationAttributes),
          row.attributes
        );
        const updatedParent = await tx.internalProduct.update({
          where: { id: parent.id },
          data: {
            variationAttributes:
              mergedAttrs as unknown as Prisma.InputJsonValue,
          },
        });
        productBySku.set(parentKey, updatedParent);

        const varKey = row.internalSku.trim().toLowerCase();
        const existingVar = variantBySku.get(varKey);
        const label = formatVariantLabel(row.attributes, row.title || null);

        if (existingVar) {
          if (params.duplicatePolicy === "UPSERT") {
            const updatedVar = await tx.productVariant.update({
              where: { id: existingVar.id },
              data: {
                productId: parent.id,
                label,
                attributes: row.attributes as Prisma.InputJsonValue,
                costPrice: row.costPrice ?? existingVar.costPrice,
                extraCost: row.extraCost ?? existingVar.extraCost,
                imageUrl: row.imageUrl ?? existingVar.imageUrl,
              },
            });
            variantBySku.set(varKey, updatedVar);
            updatedCount += 1;
          } else {
            skippedCount += 1;
          }
        } else {
          const createdVar = await tx.productVariant.create({
            data: {
              productId: parent.id,
              userId: params.userId,
              variantSku: row.internalSku,
              label,
              attributes: row.attributes as Prisma.InputJsonValue,
              costPrice: row.costPrice,
              extraCost: row.extraCost,
              imageUrl: row.imageUrl,
            },
          });
          variantBySku.set(varKey, createdVar);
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
                    OR: [
                      {
                        internalProduct: {
                          OR: [
                            { internalSku: { contains: q, mode: "insensitive" } },
                            { title: { contains: q, mode: "insensitive" } },
                          ],
                        },
                      },
                      {
                        productVariant: {
                          OR: [
                            { variantSku: { contains: q, mode: "insensitive" } },
                            { label: { contains: q, mode: "insensitive" } },
                          ],
                        },
                      },
                      {
                        dropshippingProduct: {
                          OR: [
                            { supplierSku: { contains: q, mode: "insensitive" } },
                            { title: { contains: q, mode: "insensitive" } },
                          ],
                        },
                      },
                      {
                        supplierVariant: {
                          OR: [
                            { variantSku: { contains: q, mode: "insensitive" } },
                            { variantName: { contains: q, mode: "insensitive" } },
                          ],
                        },
                      },
                    ],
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
        items: {
          create: data.items.map((item) => ({
            sourceType: item.sourceType,
            internalProductId: item.internalProductId,
            productVariantId: item.productVariantId,
            dropshippingProductId: item.dropshippingProductId,
            supplierVariantId: item.supplierVariantId ?? null,
            quantity: item.quantity,
            salePrice: item.salePrice,
            stockQuantity: item.stockQuantity,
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
          status: data.status,
          ...(data.items
            ? {
                items: {
                  create: data.items.map((item) => ({
                    sourceType: item.sourceType,
                    internalProductId: item.internalProductId,
                    productVariantId: item.productVariantId,
                    dropshippingProductId: item.dropshippingProductId,
                    supplierVariantId: item.supplierVariantId ?? null,
                    quantity: item.quantity,
                    salePrice: item.salePrice,
                    stockQuantity: item.stockQuantity,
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
