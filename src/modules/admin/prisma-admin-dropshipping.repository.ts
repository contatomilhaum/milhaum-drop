import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/http/error-response";
import { computeAggregatedStockInfo } from "@/modules/dropshipping/types";
import type {
  SupplierVariantAvailability,
  SupplierVariationAttributeDefinition,
} from "@/modules/dropshipping/types";
import type {
  AdminDropshippingListQuery,
  AdminDropshippingProductEntity,
  AdminDropshippingProductSaveInput,
  AdminDropshippingRepository,
  AdminSupplierPixEntity,
  DropshippingImportConfirmResult,
  DropshippingImportParsedProduct,
} from "./dropshipping.types";

function parseVariationAttributes(
  raw: Prisma.JsonValue | null | undefined
): SupplierVariationAttributeDefinition[] {
  if (!Array.isArray(raw)) return [];
  const out: SupplierVariationAttributeDefinition[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "name" in item &&
      "values" in item &&
      typeof item.name === "string" &&
      Array.isArray(item.values)
    ) {
      out.push({
        name: item.name,
        values: item.values.filter((v): v is string => typeof v === "string"),
      });
    }
  }
  return out;
}

function parseVariantAttributes(
  raw: Prisma.JsonValue | null | undefined
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

const PRODUCT_INCLUDE = {
  variants: {
    orderBy: { createdAt: "asc" as const },
    include: {
      _count: { select: { supplierOrders: true } },
    },
  },
  _count: {
    select: {
      supplierOrders: true,
      listingItems: true,
      savedByUsers: true,
    },
  },
} as const;

type ProductWithCounts = Prisma.SupplierProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

function mapProduct(row: ProductWithCounts): AdminDropshippingProductEntity {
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
    weightKg: row.weightKg === null ? null : Number(row.weightKg),
    heightCm: row.heightCm === null ? null : Number(row.heightCm),
    widthCm: row.widthCm === null ? null : Number(row.widthCm),
    lengthCm: row.lengthCm === null ? null : Number(row.lengthCm),
    hasVariants: row.hasVariants,
    variationAttributes: parseVariationAttributes(row.variationAttributes),
    stockQuantity: row.stockQuantity,
    trackQuantity: row.trackQuantity,
    active: row.active,
    counts: {
      supplierOrders: row._count.supplierOrders,
      listingItems: row._count.listingItems,
      savedFavorites: row._count.savedByUsers,
    },
    variants: row.variants.map((v) => ({
      id: v.id,
      supplierProductId: v.supplierProductId,
      variantName: v.variantName,
      variantSku: v.variantSku,
      attributes: parseVariantAttributes(v.attributes),
      costPrice: Number(v.costPrice),
      trackQuantity: v.trackQuantity,
      quantity: v.quantity,
      availabilityStatus: v.availabilityStatus as SupplierVariantAvailability,
      supplierOrdersCount: v._count.supplierOrders,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function handlePrismaUniqueError(err: unknown): never {
  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002"
  ) {
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(",")
      : String(err.meta?.target ?? "");
    if (target.includes("brand_key")) {
      throw new AppError({
        status: 409,
        code: "BRAND_KEY_ALREADY_EXISTS",
        field: "brandName",
        message: "Já existe um fornecedor cadastrado com esse nome.",
      });
    }
    throw new AppError({
      status: 409,
      code: "SKU_ALREADY_EXISTS",
      message: "Já existe um produto ou variação com este SKU.",
    });
  }
  throw err;
}

export class PrismaAdminDropshippingRepository
  implements AdminDropshippingRepository
{
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrisma();
  }

  async listProducts(query: AdminDropshippingListQuery): Promise<{
    items: AdminDropshippingProductEntity[];
    total: number;
  }> {
    const where: Prisma.SupplierProductWhereInput = {};
    if (query.status === "ACTIVE") where.active = true;
    if (query.status === "INACTIVE") where.active = false;
    if (query.q.length > 0) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { supplierName: { contains: query.q, mode: "insensitive" } },
        { supplierSku: { contains: query.q, mode: "insensitive" } },
        { brand: { contains: query.q, mode: "insensitive" } },
        {
          variants: {
            some: { variantSku: { contains: query.q, mode: "insensitive" } },
          },
        },
      ];
    }

    const allRows = await this.prisma.supplierProduct.findMany({
      where,
      include: PRODUCT_INCLUDE,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    });

    const mapped = allRows.map(mapProduct);
    const filtered =
      query.availability === "ALL"
        ? mapped
        : mapped.filter((p) => {
            const agg = computeAggregatedStockInfo({
              hasVariants: p.hasVariants,
              trackQuantity: p.trackQuantity,
              stockQuantity: p.stockQuantity,
              variants: p.variants,
            });
            return query.availability === "IN_STOCK"
              ? agg.inStock
              : !agg.inStock;
          });

    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
    };
  }

  async findProductById(
    id: string
  ): Promise<AdminDropshippingProductEntity | null> {
    const row = await this.prisma.supplierProduct.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    return row ? mapProduct(row) : null;
  }

  async findExistingSkus(params: {
    productSkus: string[];
    variantSkus: string[];
  }): Promise<{
    productSkuSet: Set<string>;
    variantSkuSet: Set<string>;
  }> {
    const [products, variants] = await Promise.all([
      params.productSkus.length > 0
        ? this.prisma.supplierProduct.findMany({
            select: { supplierSku: true },
          })
        : Promise.resolve([]),
      params.variantSkus.length > 0
        ? this.prisma.supplierVariantInventory.findMany({
            select: { variantSku: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      productSkuSet: new Set(products.map((p) => p.supplierSku.toLowerCase())),
      variantSkuSet: new Set(variants.map((v) => v.variantSku.toLowerCase())),
    };
  }

  async createProductAndAudit(params: {
    actorUserId: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const gallery = Array.from(new Set(params.input.imageUrls));
        const dupProduct = await tx.supplierProduct.findFirst({
          where: {
            supplierSku: {
              equals: params.input.supplierSku,
              mode: "insensitive",
            },
          },
          select: { id: true },
        });
        if (dupProduct) {
          throw new AppError({
            status: 409,
            code: "SKU_ALREADY_EXISTS",
            field: "supplierSku",
            message: `Já existe um produto com o SKU "${params.input.supplierSku}".`,
          });
        }

        const created = await tx.supplierProduct.create({
          data: {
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
            variationAttributes:
              params.input.variationAttributes as unknown as Prisma.InputJsonValue,
            stockQuantity: params.input.stockQuantity,
            trackQuantity: params.input.trackQuantity,
            active: params.input.active,
            variants: params.input.hasVariants
              ? {
                  create: params.input.variants.map((v) => ({
                    variantName: v.variantName,
                    variantSku: v.variantSku,
                    attributes: v.attributes as Prisma.InputJsonValue,
                    costPrice: v.costPrice,
                    trackQuantity: v.trackQuantity,
                    quantity: v.quantity,
                    availabilityStatus: v.availabilityStatus,
                  })),
                }
              : undefined,
          },
          include: PRODUCT_INCLUDE,
        });

        await tx.adminAuditLog.create({
          data: {
            actorUserId: params.actorUserId,
            targetUserId: null,
            eventType: "ADMIN_DROPSHIPPING_PRODUCT_CREATED",
            ipAnonymized: params.ipAnonymized,
            metadata: {
              productId: created.id,
              supplierSku: created.supplierSku,
              variantsCount: created.variants.length,
            },
          },
        });

        return mapProduct(created);
      });
    } catch (err) {
      if (err instanceof AppError) throw err;
      handlePrismaUniqueError(err);
    }
  }

  async updateProductAndAudit(params: {
    actorUserId: string;
    id: string;
    input: AdminDropshippingProductSaveInput;
    ipAnonymized: string | null;
  }): Promise<AdminDropshippingProductEntity | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.supplierProduct.findUnique({
          where: { id: params.id },
          include: PRODUCT_INCLUDE,
        });
        if (!existing) return null;

        const dupProduct = await tx.supplierProduct.findFirst({
          where: {
            id: { not: existing.id },
            supplierSku: {
              equals: params.input.supplierSku,
              mode: "insensitive",
            },
          },
          select: { id: true },
        });
        if (dupProduct) {
          throw new AppError({
            status: 409,
            code: "SKU_ALREADY_EXISTS",
            field: "supplierSku",
            message: `Já existe um produto com o SKU "${params.input.supplierSku}".`,
          });
        }

        const incomingIds = new Set(
          params.input.variants
            .map((v) => v.id)
            .filter((v): v is string => Boolean(v))
        );
        const variantsToDelete = existing.variants.filter(
          (v) => !incomingIds.has(v.id)
        );
        const blockedVariant = variantsToDelete.find(
          (v) => v._count.supplierOrders > 0
        );
        if (blockedVariant) {
          throw new AppError({
            status: 409,
            code: "VARIANT_HAS_ORDERS",
            message: `A variação "${blockedVariant.variantSku}" possui pedidos vinculados e não pode ser removida. Marque-a como OUT_OF_STOCK.`,
          });
        }

        if (variantsToDelete.length > 0) {
          await tx.supplierVariantInventory.deleteMany({
            where: { id: { in: variantsToDelete.map((v) => v.id) } },
          });
        }

        for (const v of params.input.variants) {
          if (v.id && existing.variants.some((ev) => ev.id === v.id)) {
            await tx.supplierVariantInventory.update({
              where: { id: v.id },
              data: {
                variantName: v.variantName,
                variantSku: v.variantSku,
                attributes: v.attributes as Prisma.InputJsonValue,
                costPrice: v.costPrice,
                trackQuantity: v.trackQuantity,
                quantity: v.quantity,
                availabilityStatus: v.availabilityStatus,
              },
            });
          } else if (params.input.hasVariants) {
            await tx.supplierVariantInventory.create({
              data: {
                supplierProductId: existing.id,
                variantName: v.variantName,
                variantSku: v.variantSku,
                attributes: v.attributes as Prisma.InputJsonValue,
                costPrice: v.costPrice,
                trackQuantity: v.trackQuantity,
                quantity: v.quantity,
                availabilityStatus: v.availabilityStatus,
              },
            });
          }
        }

        const gallery = Array.from(new Set(params.input.imageUrls));
        const updated = await tx.supplierProduct.update({
          where: { id: existing.id },
          data: {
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
            variationAttributes:
              params.input.variationAttributes as unknown as Prisma.InputJsonValue,
            stockQuantity: params.input.stockQuantity,
            trackQuantity: params.input.trackQuantity,
            active: params.input.active,
          },
          include: PRODUCT_INCLUDE,
        });

        await tx.adminAuditLog.create({
          data: {
            actorUserId: params.actorUserId,
            targetUserId: null,
            eventType: "ADMIN_DROPSHIPPING_PRODUCT_UPDATED",
            ipAnonymized: params.ipAnonymized,
            metadata: {
              productId: updated.id,
              supplierSku: updated.supplierSku,
              variantsCount: updated.variants.length,
            },
          },
        });

        return mapProduct(updated);
      });
    } catch (err) {
      if (err instanceof AppError) throw err;
      handlePrismaUniqueError(err);
    }
  }

  async toggleProductActiveAndAudit(params: {
    actorUserId: string;
    id: string;
    active: boolean;
    ipAnonymized: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.supplierProduct.findUnique({
        where: { id: params.id },
        include: PRODUCT_INCLUDE,
      });
      if (!existing) return null;
      const previousActive = existing.active;
      if (previousActive === params.active) {
        return {
          product: mapProduct(existing),
          previousActive,
          changed: false,
        };
      }
      const updated = await tx.supplierProduct.update({
        where: { id: existing.id },
        data: { active: params.active },
        include: PRODUCT_INCLUDE,
      });
      await tx.adminAuditLog.create({
        data: {
          actorUserId: params.actorUserId,
          targetUserId: null,
          eventType: "ADMIN_DROPSHIPPING_PRODUCT_TOGGLED",
          ipAnonymized: params.ipAnonymized,
          metadata: {
            productId: updated.id,
            supplierSku: updated.supplierSku,
            previousActive,
            nextActive: params.active,
          },
        },
      });
      return {
        product: mapProduct(updated),
        previousActive,
        changed: true,
      };
    });
  }

  async deleteProductIfUnlinkedAndAudit(params: {
    actorUserId: string;
    id: string;
    ipAnonymized: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.supplierProduct.findUnique({
        where: { id: params.id },
        include: {
          _count: {
            select: {
              supplierOrders: true,
              listingItems: true,
              savedByUsers: true,
            },
          },
        },
      });
      if (!existing) return null;

      const { supplierOrders, listingItems, savedByUsers } = existing._count;
      if (supplierOrders > 0 || listingItems > 0 || savedByUsers > 0) {
        throw new AppError({
          status: 409,
          code: "PRODUCT_HAS_LINKS",
          message: `Não é possível excluir: há ${supplierOrders} pedido(s), ${listingItems} anúncio(s) e ${savedByUsers} favorito(s) vinculado(s). Inative o produto.`,
        });
      }

      await tx.supplierProduct.delete({ where: { id: existing.id } });
      await tx.adminAuditLog.create({
        data: {
          actorUserId: params.actorUserId,
          targetUserId: null,
          eventType: "ADMIN_DROPSHIPPING_PRODUCT_DELETED",
          ipAnonymized: params.ipAnonymized,
          metadata: {
            productId: existing.id,
            supplierSku: existing.supplierSku,
          },
        },
      });
      return { deleted: true as const, supplierSku: existing.supplierSku };
    });
  }

  async upsertImportedProductsAndAudit(params: {
    actorUserId: string;
    products: DropshippingImportParsedProduct[];
    ipAnonymized: string | null;
  }): Promise<DropshippingImportConfirmResult> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        let createdProducts = 0;
        let updatedProducts = 0;
        let createdVariants = 0;
        let updatedVariants = 0;

        for (const item of params.products) {
          const existing = await tx.supplierProduct.findFirst({
            where: {
              supplierSku: { equals: item.supplierSku, mode: "insensitive" },
            },
            include: { variants: true },
          });

          if (!existing) {
            const gallery = Array.from(new Set(item.imageUrls));
            await tx.supplierProduct.create({
              data: {
                supplierSku: item.supplierSku,
                supplierName: item.supplierName,
                brand: item.brand,
                title: item.title,
                description: item.description,
                mainImageUrl: gallery[0] ?? null,
                imageUrls: gallery,
                baseCostPrice: item.baseCostPrice,
                trackQuantity: item.trackQuantity,
                stockQuantity: item.stockQuantity,
                active: item.active,
                ncm: item.ncm,
                weightKg: item.weightKg,
                heightCm: item.heightCm,
                widthCm: item.widthCm,
                lengthCm: item.lengthCm,
                hasVariants: item.variants.length > 0,
                variants:
                  item.variants.length > 0
                    ? {
                        create: item.variants.map((v) => {
                          createdVariants += 1;
                          return {
                            variantSku: v.variantSku,
                            variantName: v.variantName,
                            attributes: v.attributes as Prisma.InputJsonValue,
                            costPrice: v.costPrice,
                            trackQuantity: v.trackQuantity,
                            quantity: v.quantity,
                            availabilityStatus: v.availabilityStatus,
                          };
                        }),
                      }
                    : undefined,
              },
            });
            createdProducts += 1;
          } else {
            const gallery =
              item.imageUrls.length > 0
                ? Array.from(new Set(item.imageUrls))
                : existing.imageUrls;
            await tx.supplierProduct.update({
              where: { id: existing.id },
              data: {
                supplierName: item.supplierName,
                brand: item.brand,
                title: item.title,
                description: item.description ?? existing.description,
                mainImageUrl: gallery[0] ?? null,
                imageUrls: gallery,
                baseCostPrice: item.baseCostPrice,
                trackQuantity: item.trackQuantity,
                stockQuantity: item.stockQuantity,
                active: item.active,
                ncm: item.ncm ?? existing.ncm,
                weightKg: item.weightKg ?? existing.weightKg,
                heightCm: item.heightCm ?? existing.heightCm,
                widthCm: item.widthCm ?? existing.widthCm,
                lengthCm: item.lengthCm ?? existing.lengthCm,
                hasVariants:
                  item.variants.length > 0 ? true : existing.hasVariants,
              },
            });

            for (const v of item.variants) {
              const ev = existing.variants.find(
                (x) =>
                  x.variantSku.toLowerCase() === v.variantSku.toLowerCase()
              );
              if (ev) {
                await tx.supplierVariantInventory.update({
                  where: { id: ev.id },
                  data: {
                    variantName: v.variantName,
                    attributes: v.attributes as Prisma.InputJsonValue,
                    costPrice: v.costPrice,
                    trackQuantity: v.trackQuantity,
                    quantity: v.quantity,
                    availabilityStatus: v.availabilityStatus,
                  },
                });
                updatedVariants += 1;
              } else {
                await tx.supplierVariantInventory.create({
                  data: {
                    supplierProductId: existing.id,
                    variantSku: v.variantSku,
                    variantName: v.variantName,
                    attributes: v.attributes as Prisma.InputJsonValue,
                    costPrice: v.costPrice,
                    trackQuantity: v.trackQuantity,
                    quantity: v.quantity,
                    availabilityStatus: v.availabilityStatus,
                  },
                });
                createdVariants += 1;
              }
            }
            updatedProducts += 1;
          }
        }

        await tx.adminAuditLog.create({
          data: {
            actorUserId: params.actorUserId,
            targetUserId: null,
            eventType: "ADMIN_DROPSHIPPING_IMPORT_CONFIRMED",
            ipAnonymized: params.ipAnonymized,
            metadata: {
              createdProducts,
              updatedProducts,
              createdVariants,
              updatedVariants,
            },
          },
        });

        return {
          createdProducts,
          updatedProducts,
          createdVariants,
          updatedVariants,
        };
      });
    } catch (err) {
      if (err instanceof AppError) throw err;
      handlePrismaUniqueError(err);
    }
  }

  async listSuppliers(): Promise<AdminSupplierPixEntity[]> {
    return this.prisma.supplierBrandPixKey.findMany({
      orderBy: { brandName: "asc" },
    });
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
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.supplierBrandPixKey.create({
          data: {
            brandKey: params.brandKey,
            brandName: params.brandName,
            pixKey: params.pixKey,
            merchantName: params.merchantName,
            merchantCity: params.merchantCity,
            logisticAddress: params.logisticAddress,
            active: params.active,
          },
        });
        await tx.adminAuditLog.create({
          data: {
            actorUserId: params.actorUserId,
            targetUserId: null,
            eventType: "ADMIN_SUPPLIER_PIX_CREATED",
            ipAnonymized: params.ipAnonymized,
            metadata: {
              supplierId: created.id,
              brandKey: created.brandKey,
              pixKeyMasked: params.pixKeyMasked,
              active: created.active,
            },
          },
        });
        return created;
      });
    } catch (err) {
      handlePrismaUniqueError(err);
    }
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
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.supplierBrandPixKey.findUnique({
          where: { id: params.id },
        });
        if (!existing) return null;

        const updated = await tx.supplierBrandPixKey.update({
          where: { id: existing.id },
          data: {
            brandKey: params.brandKey,
            brandName: params.brandName,
            pixKey: params.pixKey,
            merchantName: params.merchantName,
            merchantCity: params.merchantCity,
            logisticAddress: params.logisticAddress,
            active: params.active,
          },
        });

        const isOnlyToggle =
          params.active !== undefined &&
          params.brandName === undefined &&
          params.pixKey === undefined &&
          params.merchantName === undefined &&
          params.merchantCity === undefined &&
          params.logisticAddress === undefined;

        await tx.adminAuditLog.create({
          data: {
            actorUserId: params.actorUserId,
            targetUserId: null,
            eventType: isOnlyToggle
              ? "ADMIN_SUPPLIER_PIX_TOGGLED"
              : "ADMIN_SUPPLIER_PIX_UPDATED",
            ipAnonymized: params.ipAnonymized,
            metadata: {
              supplierId: updated.id,
              brandKey: updated.brandKey,
              pixKeyMasked: params.pixKeyMasked ?? null,
              active: updated.active,
            },
          },
        });

        return updated;
      });
    } catch (err) {
      handlePrismaUniqueError(err);
    }
  }

  async logImageUpload(params: {
    actorUserId: string;
    mimeType: string;
    sizeBytes: number;
    ipAnonymized: string | null;
  }): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: {
        actorUserId: params.actorUserId,
        targetUserId: null,
        eventType: "ADMIN_DROPSHIPPING_IMAGE_UPLOADED",
        ipAnonymized: params.ipAnonymized,
        metadata: {
          mimeType: params.mimeType,
          sizeBytes: params.sizeBytes,
        },
      },
    });
  }
}
