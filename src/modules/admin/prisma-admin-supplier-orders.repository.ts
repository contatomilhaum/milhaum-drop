import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/http/error-response";
import { endOfDayBrt, startOfDayBrt } from "@/modules/analytics/timezone";
import type { SupplierOrderStatus } from "@/modules/sales/types";
import {
  ALLOWED_SUPPLIER_ORDER_TRANSITIONS,
  type AdminSupplierOrderCountsDto,
  type AdminSupplierOrderEntity,
  type AdminSupplierOrdersListQuery,
  type AdminSupplierOrdersRepository,
} from "./supplier-orders.types";

const ORDER_INCLUDE = {
  user: { select: { id: true, name: true, email: true } },
  supplierProduct: { select: { title: true } },
  salesOrderItem: {
    select: {
      salesOrder: { select: { externalOrderId: true } },
    },
  },
} as const;

type OrderWithRelations = Prisma.SupplierOrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

function mapOrder(row: OrderWithRelations): AdminSupplierOrderEntity {
  return {
    id: row.id,
    sellerId: row.user.id,
    sellerName: row.user.name,
    sellerEmail: row.user.email,
    externalOrderId: row.salesOrderItem?.salesOrder?.externalOrderId ?? null,
    supplierProductId: row.supplierProductId,
    supplierVariantId: row.supplierVariantId,
    supplierName: row.supplierName,
    brand: row.brand,
    productTitle: row.supplierProduct.title,
    variantSku: row.variantSku,
    quantity: row.quantity,
    unitCostSnapshot: Number(row.unitCostSnapshot),
    pixAmount: row.pixAmount === null ? null : Number(row.pixAmount),
    pixKey: row.pixKey,
    shippingLabelUrl: row.shippingLabelUrl,
    paymentReceiptUrls: row.paymentReceiptUrls,
    sendViaWhatsapp: row.sendViaWhatsapp,
    copyableSummary: row.copyableSummary,
    status: row.status as SupplierOrderStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaAdminSupplierOrdersRepository
  implements AdminSupplierOrdersRepository
{
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrisma();
  }

  async listOrders(query: AdminSupplierOrdersListQuery): Promise<{
    items: AdminSupplierOrderEntity[];
    total: number;
    counts: AdminSupplierOrderCountsDto;
  }> {
    const where: Prisma.SupplierOrderWhereInput = {};

    if (query.status !== "ALL") {
      where.status = query.status;
    }

    if (query.docFilter === "WITH_RECEIPT") {
      where.NOT = { paymentReceiptUrls: { isEmpty: true } };
    } else if (query.docFilter === "WHATSAPP") {
      where.sendViaWhatsapp = true;
    } else if (query.docFilter === "MISSING_LABEL") {
      where.shippingLabelUrl = null;
    }

    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: startOfDayBrt(query.from) } : {}),
        ...(query.to ? { lte: endOfDayBrt(query.to) } : {}),
      };
    }

    if (query.q.length > 0) {
      where.OR = [
        { variantSku: { contains: query.q, mode: "insensitive" } },
        { supplierName: { contains: query.q, mode: "insensitive" } },
        { brand: { contains: query.q, mode: "insensitive" } },
        { user: { name: { contains: query.q, mode: "insensitive" } } },
        { user: { email: { contains: query.q, mode: "insensitive" } } },
        {
          salesOrderItem: {
            salesOrder: {
              externalOrderId: { contains: query.q, mode: "insensitive" },
            },
          },
        },
      ];
    }

    const skip = (query.page - 1) * query.pageSize;

    const [rows, total, countTotal, created, paid, sent, canceled] =
      await Promise.all([
        this.prisma.supplierOrder.findMany({
          where,
          include: ORDER_INCLUDE,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip,
          take: query.pageSize,
        }),
        this.prisma.supplierOrder.count({ where }),
        this.prisma.supplierOrder.count(),
        this.prisma.supplierOrder.count({ where: { status: "CREATED" } }),
        this.prisma.supplierOrder.count({ where: { status: "PAID" } }),
        this.prisma.supplierOrder.count({ where: { status: "SENT" } }),
        this.prisma.supplierOrder.count({ where: { status: "CANCELED" } }),
      ]);

    return {
      items: rows.map(mapOrder),
      total,
      counts: { total: countTotal, created, paid, sent, canceled },
    };
  }

  async findOrderById(id: string): Promise<AdminSupplierOrderEntity | null> {
    const row = await this.prisma.supplierOrder.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
    return row ? mapOrder(row) : null;
  }

  async updateOrderStatusAndAudit(params: {
    actorUserId: string;
    id: string;
    nextStatus: SupplierOrderStatus;
    reason: string | null;
    ipAnonymized: string | null;
  }) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.supplierOrder.findUnique({
            where: { id: params.id },
            include: ORDER_INCLUDE,
          });
          if (!existing) return null;

          const previousStatus = existing.status as SupplierOrderStatus;
          if (previousStatus === params.nextStatus) {
            return {
              order: mapOrder(existing),
              previousStatus,
              changed: false,
              stockRestored: 0,
            };
          }

          const allowed =
            ALLOWED_SUPPLIER_ORDER_TRANSITIONS[previousStatus] ?? [];
          if (!allowed.includes(params.nextStatus)) {
            throw new AppError({
              status: 409,
              code: "INVALID_STATUS_TRANSITION",
              message: `Transição de status inválida: ${previousStatus} → ${params.nextStatus}.`,
            });
          }

          let stockRestored = 0;
          let stockTarget: string | null = null;

          if (params.nextStatus === "CANCELED") {
            if (existing.supplierVariantId) {
              const variant = await tx.supplierVariantInventory.findUnique({
                where: { id: existing.supplierVariantId },
              });
              if (variant && variant.trackQuantity) {
                const nextQty = variant.quantity + existing.quantity;
                await tx.supplierVariantInventory.update({
                  where: { id: variant.id },
                  data: {
                    quantity: nextQty,
                    availabilityStatus:
                      nextQty > 0 ? "IN_STOCK" : variant.availabilityStatus,
                  },
                });
                stockRestored = existing.quantity;
                stockTarget = `variant:${variant.id}`;
              }
            } else {
              const product = await tx.supplierProduct.findUnique({
                where: { id: existing.supplierProductId },
              });
              if (product && product.trackQuantity) {
                await tx.supplierProduct.update({
                  where: { id: product.id },
                  data: { stockQuantity: product.stockQuantity + existing.quantity },
                });
                stockRestored = existing.quantity;
                stockTarget = `product:${product.id}`;
              }
            }
          }

          const updated = await tx.supplierOrder.update({
            where: { id: existing.id },
            data: { status: params.nextStatus },
            include: ORDER_INCLUDE,
          });

          await tx.adminAuditLog.create({
            data: {
              actorUserId: params.actorUserId,
              targetUserId: existing.userId,
              eventType: "ADMIN_SUPPLIER_ORDER_STATUS_CHANGED",
              ipAnonymized: params.ipAnonymized,
              metadata: {
                supplierOrderId: existing.id,
                previousStatus,
                nextStatus: params.nextStatus,
                reason: params.reason,
                stockRestored,
                stockTarget,
              },
            },
          });

          return {
            order: mapOrder(updated),
            previousStatus,
            changed: true,
            stockRestored,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2034"
      ) {
        throw new AppError({
          status: 409,
          code: "INVALID_STATUS_TRANSITION",
          message:
            "Conflito concorrente ao atualizar o pedido. Atualize a tela e tente novamente.",
        });
      }
      throw err;
    }
  }
}
