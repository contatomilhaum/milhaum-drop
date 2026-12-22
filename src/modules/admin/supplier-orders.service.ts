import { AppError } from "@/lib/http/error-response";
import { maskPixKey } from "./dropshipping.types";
import {
  ALLOWED_SUPPLIER_ORDER_TRANSITIONS,
  adminSupplierOrderIdSchema,
  adminSupplierOrderStatusUpdateSchema,
  adminSupplierOrdersListQuerySchema,
  type AdminSupplierOrderDto,
  type AdminSupplierOrderEntity,
  type AdminSupplierOrderStatusUpdateResultDto,
  type AdminSupplierOrdersPageDto,
  type AdminSupplierOrdersRepository,
} from "./supplier-orders.types";

function toAdminSupplierOrderDto(
  entity: AdminSupplierOrderEntity
): AdminSupplierOrderDto {
  return {
    id: entity.id,
    seller: {
      id: entity.sellerId,
      name: entity.sellerName,
      email: entity.sellerEmail,
    },
    externalOrderId: entity.externalOrderId,
    supplierProductId: entity.supplierProductId,
    supplierVariantId: entity.supplierVariantId,
    supplierName: entity.supplierName,
    brand: entity.brand,
    productTitle: entity.productTitle,
    variantSku: entity.variantSku,
    quantity: entity.quantity,
    unitCostSnapshot: entity.unitCostSnapshot,
    pixAmount: entity.pixAmount,
    pixKeyMasked: entity.pixKey ? maskPixKey(entity.pixKey) : null,
    shippingLabelUrl: entity.shippingLabelUrl,
    paymentReceiptUrls: entity.paymentReceiptUrls,
    sendViaWhatsapp: entity.sendViaWhatsapp,
    copyableSummary: entity.copyableSummary,
    status: entity.status,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}

export class AdminSupplierOrdersService {
  constructor(private readonly repo: AdminSupplierOrdersRepository) {}

  async listOrders(rawQuery: unknown): Promise<AdminSupplierOrdersPageDto> {
    const query = adminSupplierOrdersListQuerySchema.parse(rawQuery);
    const { items, total, counts } = await this.repo.listOrders(query);
    return {
      items: items.map(toAdminSupplierOrderDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      counts,
    };
  }

  async getOrderById(rawId: string): Promise<AdminSupplierOrderDto> {
    const id = adminSupplierOrderIdSchema.parse(rawId);
    const entity = await this.repo.findOrderById(id);
    if (!entity) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_ORDER_NOT_FOUND",
        message: "Pedido ao fabricante não encontrado.",
      });
    }
    return toAdminSupplierOrderDto(entity);
  }

  async updateOrderStatus(params: {
    actorUserId: string;
    rawId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminSupplierOrderStatusUpdateResultDto> {
    const id = adminSupplierOrderIdSchema.parse(params.rawId);
    const parsed = adminSupplierOrderStatusUpdateSchema.parse(params.rawInput);

    const existing = await this.repo.findOrderById(id);
    if (!existing) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_ORDER_NOT_FOUND",
        message: "Pedido ao fabricante não encontrado.",
      });
    }

    if (existing.status === parsed.status) {
      return {
        id: existing.id,
        previousStatus: existing.status,
        status: existing.status,
        changed: false,
        stockRestored: 0,
        updatedAt: existing.updatedAt.toISOString(),
      };
    }

    const allowed = ALLOWED_SUPPLIER_ORDER_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(parsed.status)) {
      throw new AppError({
        status: 409,
        code: "INVALID_STATUS_TRANSITION",
        message: `Transição de status inválida: ${existing.status} → ${parsed.status}.`,
      });
    }

    const updated = await this.repo.updateOrderStatusAndAudit({
      actorUserId: params.actorUserId,
      id,
      nextStatus: parsed.status,
      reason: parsed.reason,
      ipAnonymized: params.ipAnonymized,
    });

    if (!updated) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_ORDER_NOT_FOUND",
        message: "Pedido ao fabricante não encontrado.",
      });
    }

    return {
      id: updated.order.id,
      previousStatus: updated.previousStatus,
      status: updated.order.status,
      changed: updated.changed,
      stockRestored: updated.stockRestored,
      updatedAt: updated.order.updatedAt.toISOString(),
    };
  }
}
