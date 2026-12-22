import { AppError } from "@/lib/http/error-response";
import { endOfDayBrt, startOfDayBrt } from "@/modules/analytics/timezone";
import {
  ALLOWED_SUPPLIER_ORDER_TRANSITIONS,
  type AdminSupplierOrderCountsDto,
  type AdminSupplierOrderEntity,
  type AdminSupplierOrdersListQuery,
  type AdminSupplierOrdersRepository,
} from "@/modules/admin/supplier-orders.types";
import type { SupplierOrderStatus } from "@/modules/sales/types";

export class InMemoryAdminSupplierOrdersRepository
  implements AdminSupplierOrdersRepository
{
  orders: AdminSupplierOrderEntity[] = [];
  variantStock = new Map<
    string,
    {
      quantity: number;
      trackQuantity: boolean;
      availabilityStatus: "IN_STOCK" | "OUT_OF_STOCK";
    }
  >();
  productStock = new Map<
    string,
    { stockQuantity: number; trackQuantity: boolean }
  >();
  auditLogs: Array<Record<string, unknown>> = [];

  async listOrders(query: AdminSupplierOrdersListQuery): Promise<{
    items: AdminSupplierOrderEntity[];
    total: number;
    counts: AdminSupplierOrderCountsDto;
  }> {
    const qLower = query.q.toLowerCase();
    const fromDate = query.from ? startOfDayBrt(query.from) : null;
    const toDate = query.to ? endOfDayBrt(query.to) : null;

    const filtered = this.orders
      .filter((o) => {
        if (query.status !== "ALL" && o.status !== query.status) return false;
        if (query.docFilter === "WITH_RECEIPT" && o.paymentReceiptUrls.length === 0) {
          return false;
        }
        if (query.docFilter === "WHATSAPP" && !o.sendViaWhatsapp) return false;
        if (query.docFilter === "MISSING_LABEL" && o.shippingLabelUrl !== null) {
          return false;
        }
        if (fromDate && o.createdAt < fromDate) return false;
        if (toDate && o.createdAt > toDate) return false;
        if (qLower.length > 0) {
          const hit =
            o.variantSku.toLowerCase().includes(qLower) ||
            o.supplierName.toLowerCase().includes(qLower) ||
            (o.brand ?? "").toLowerCase().includes(qLower) ||
            o.sellerName.toLowerCase().includes(qLower) ||
            o.sellerEmail.toLowerCase().includes(qLower) ||
            (o.externalOrderId ?? "").toLowerCase().includes(qLower);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const counts: AdminSupplierOrderCountsDto = {
      total: this.orders.length,
      created: this.orders.filter((o) => o.status === "CREATED").length,
      paid: this.orders.filter((o) => o.status === "PAID").length,
      sent: this.orders.filter((o) => o.status === "SENT").length,
      canceled: this.orders.filter((o) => o.status === "CANCELED").length,
    };

    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
      counts,
    };
  }

  async findOrderById(id: string): Promise<AdminSupplierOrderEntity | null> {
    return this.orders.find((o) => o.id === id) ?? null;
  }

  async updateOrderStatusAndAudit(params: {
    actorUserId: string;
    id: string;
    nextStatus: SupplierOrderStatus;
    reason: string | null;
    ipAnonymized: string | null;
  }) {
    const order = this.orders.find((o) => o.id === params.id);
    if (!order) return null;
    const previousStatus = order.status;
    if (previousStatus === params.nextStatus) {
      return { order, previousStatus, changed: false, stockRestored: 0 };
    }
    const allowed = ALLOWED_SUPPLIER_ORDER_TRANSITIONS[previousStatus] ?? [];
    if (!allowed.includes(params.nextStatus)) {
      throw new AppError({
        status: 409,
        code: "INVALID_STATUS_TRANSITION",
        message: `Transição de status inválida: ${previousStatus} → ${params.nextStatus}.`,
      });
    }

    let stockRestored = 0;
    if (params.nextStatus === "CANCELED") {
      if (order.supplierVariantId) {
        const st = this.variantStock.get(order.supplierVariantId);
        if (st && st.trackQuantity) {
          st.quantity += order.quantity;
          if (st.quantity > 0) st.availabilityStatus = "IN_STOCK";
          stockRestored = order.quantity;
        }
      } else {
        const st = this.productStock.get(order.supplierProductId);
        if (st && st.trackQuantity) {
          st.stockQuantity += order.quantity;
          stockRestored = order.quantity;
        }
      }
    }

    order.status = params.nextStatus;
    order.updatedAt = new Date();
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      eventType: "ADMIN_SUPPLIER_ORDER_STATUS_CHANGED",
      supplierOrderId: order.id,
      previousStatus,
      nextStatus: params.nextStatus,
      reason: params.reason,
      stockRestored,
    });

    return { order, previousStatus, changed: true, stockRestored };
  }
}
