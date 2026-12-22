import { z } from "zod";
import type { SupplierOrderStatus } from "@/modules/sales/types";

export const ALLOWED_SUPPLIER_ORDER_TRANSITIONS: Record<
  SupplierOrderStatus,
  readonly SupplierOrderStatus[]
> = {
  CREATED: ["PAID", "CANCELED"],
  PAID: ["SENT", "CANCELED"],
  SENT: [],
  CANCELED: [],
};

export type AdminSupplierOrderDocFilter =
  | "ALL"
  | "WITH_RECEIPT"
  | "WHATSAPP"
  | "MISSING_LABEL";

export interface AdminSupplierOrderCountsDto {
  total: number;
  created: number;
  paid: number;
  sent: number;
  canceled: number;
}

export interface AdminSupplierOrderDto {
  id: string;
  seller: {
    id: string;
    name: string;
    email: string;
  };
  externalOrderId: string | null;
  supplierProductId: string;
  supplierVariantId: string | null;
  supplierName: string;
  brand: string | null;
  productTitle: string;
  variantSku: string;
  quantity: number;
  unitCostSnapshot: number;
  pixAmount: number | null;
  pixKeyMasked: string | null;
  shippingLabelUrl: string | null;
  paymentReceiptUrls: string[];
  sendViaWhatsapp: boolean;
  copyableSummary: string;
  status: SupplierOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSupplierOrdersPageDto {
  items: AdminSupplierOrderDto[];
  total: number;
  page: number;
  pageSize: 10 | 20 | 50;
  totalPages: number;
  counts: AdminSupplierOrderCountsDto;
}

export interface AdminSupplierOrderStatusUpdateResultDto {
  id: string;
  previousStatus: SupplierOrderStatus;
  status: SupplierOrderStatus;
  changed: boolean;
  stockRestored: number;
  updatedAt: string;
}

export interface AdminSupplierOrderEntity {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  externalOrderId: string | null;
  supplierProductId: string;
  supplierVariantId: string | null;
  supplierName: string;
  brand: string | null;
  productTitle: string;
  variantSku: string;
  quantity: number;
  unitCostSnapshot: number;
  pixAmount: number | null;
  pixKey: string | null;
  shippingLabelUrl: string | null;
  paymentReceiptUrls: string[];
  sendViaWhatsapp: boolean;
  copyableSummary: string;
  status: SupplierOrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSupplierOrdersListQuery {
  q: string;
  status: "ALL" | SupplierOrderStatus;
  docFilter: AdminSupplierOrderDocFilter;
  from: string | null;
  to: string | null;
  page: number;
  pageSize: 10 | 20 | 50;
}

export interface AdminSupplierOrdersRepository {
  listOrders(query: AdminSupplierOrdersListQuery): Promise<{
    items: AdminSupplierOrderEntity[];
    total: number;
    counts: AdminSupplierOrderCountsDto;
  }>;
  findOrderById(id: string): Promise<AdminSupplierOrderEntity | null>;
  updateOrderStatusAndAudit(params: {
    actorUserId: string;
    id: string;
    nextStatus: SupplierOrderStatus;
    reason: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    order: AdminSupplierOrderEntity;
    previousStatus: SupplierOrderStatus;
    changed: boolean;
    stockRestored: number;
  } | null>;
}

const dateKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD.");

export const adminSupplierOrderIdSchema = z
  .string({ required_error: "Identificador do pedido obrigatório." })
  .uuid("Identificador de pedido inválido.");

export const adminSupplierOrdersListQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : ""))
    .refine((v) => v.length <= 120, {
      message: "A busca deve ter no máximo 120 caracteres.",
    }),
  status: z
    .enum(["ALL", "CREATED", "PAID", "SENT", "CANCELED"])
    .default("ALL"),
  docFilter: z
    .enum(["ALL", "WITH_RECEIPT", "WHATSAPP", "MISSING_LABEL"])
    .default("ALL"),
  from: dateKeySchema.optional().nullable().default(null),
  to: dateKeySchema.optional().nullable().default(null),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((v): v is 10 | 20 | 50 => v === 10 || v === 20 || v === 50, {
      message: "Tamanho de página deve ser 10, 20 ou 50.",
    })
    .default(20),
});

export const adminSupplierOrderStatusUpdateSchema = z.object({
  status: z.enum(["CREATED", "PAID", "SENT", "CANCELED"], {
    required_error: "Informe o novo status.",
  }),
  reason: z
    .string()
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined || v === null) return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    })
    .refine((v) => v === null || v.length <= 300, {
      message: "A justificativa deve ter no máximo 300 caracteres.",
    }),
});
