import { AppError } from "@/lib/http/error-response";
import type {
  SupplierOrderDispatchHook,
  SupplierOrderGuardRequirement,
  SupplierStockReservationPort,
} from "@/modules/dropshipping/types";
import { SalesAuditService } from "./audit.service";
import {
  supplierOrderCreateSchema,
  type PublicSupplierOrderDto,
  type SalesRepository,
  type SupplierRecipientSummary,
} from "./types";

export class NoopSupplierOrderDispatchHook
  implements SupplierOrderDispatchHook
{
  async onSupplierOrderCreated(): Promise<void> {
    // Ponto de extensão para envio automatizado ao fabricante em evoluções futuras.
  }
}

export const SUPPLIER_ORDER_GUARD_REQUIREMENT: SupplierOrderGuardRequirement = {
  requireActiveSubscription: true,
  requireCompleteProfileCpf: true,
  requireAtomicStockValidation: true,
};

function buildCopyableSupplierSummary(params: {
  orderExternalId: string;
  supplierName: string;
  title: string;
  variantSku: string;
  quantity: number;
  recipient: SupplierRecipientSummary;
}): string {
  const { recipient } = params;
  const complementPart = recipient.complement
    ? `, ${recipient.complement}`
    : "";
  return [
    `Pedido: ${params.orderExternalId}`,
    `Fornecedor: ${params.supplierName}`,
    `Produto: ${params.title}`,
    `SKU: ${params.variantSku} | Qtd: ${params.quantity}`,
    `Destinatário: ${recipient.recipientName}`,
    `Endereço: ${recipient.street}, ${recipient.number}${complementPart} - ${recipient.neighborhood}`,
    `Cidade/UF: ${recipient.city}/${recipient.state} | CEP: ${recipient.zipCode}`,
  ].join("\n");
}

export class SupplierOrderService {
  readonly guards = SUPPLIER_ORDER_GUARD_REQUIREMENT;

  constructor(
    private readonly repo: SalesRepository,
    private readonly audit: SalesAuditService,
    private readonly stockPort: SupplierStockReservationPort,
    private readonly dispatchHook: SupplierOrderDispatchHook = new NoopSupplierOrderDispatchHook()
  ) {}

  async createSupplierOrder(
    userId: string,
    orderId: string,
    itemId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicSupplierOrderDto> {
    const parsed = supplierOrderCreateSchema.parse(rawInput);
    const order = await this.repo.findOrderById(orderId, userId);
    if (!order) {
      throw new AppError({
        status: 404,
        code: "ORDER_NOT_FOUND",
        message: "Pedido não encontrado.",
      });
    }

    const item = order.items.find((i) => i.id === itemId);
    if (!item) {
      throw new AppError({
        status: 404,
        code: "ORDER_ITEM_NOT_FOUND",
        message: "Item do pedido não encontrado.",
      });
    }

    if (item.sourceType !== "DROPSHIPPING" || !item.supplierProductId) {
      throw new AppError({
        status: 400,
        code: "ITEM_NOT_DROPSHIPPING",
        message:
          "Apenas itens vinculados ao catálogo de Dropshipping permitem pedido ao fabricante.",
      });
    }

    const existingOrder = await this.repo.findSupplierOrderByOrderItemId(
      item.id
    );
    if (existingOrder) {
      throw new AppError({
        status: 409,
        code: "SUPPLIER_ORDER_ALREADY_EXISTS",
        message: "Este item já possui pedido registrado para o fabricante.",
      });
    }

    const profile = await this.repo.findUserGuardProfile(userId);
    if (!profile || profile.accessTier !== "ACTIVE") {
      throw new AppError({
        status: 403,
        code: "SUBSCRIPTION_REQUIRED",
        message:
          "Assinatura ativa (ACTIVE) necessária para criar pedidos ao fabricante de dropshipping.",
      });
    }

    if (!profile.profileCompleted || !profile.cpf) {
      throw new AppError({
        status: 403,
        code: "PROFILE_INCOMPLETE_CPF",
        message:
          "Complete seu perfil com CPF válido antes de registrar pedidos ao fabricante.",
      });
    }

    const reservation = await this.stockPort.reserveVariantStock({
      supplierProductId: item.supplierProductId,
      supplierVariantId: item.supplierVariantId,
      quantity: item.quantity,
    });
    if (!reservation.reserved) {
      throw new AppError({
        status: 409,
        code: "SUPPLIER_OUT_OF_STOCK",
        message:
          "Estoque insuficiente no fabricante para reservar a quantidade vendida.",
      });
    }

    const supplierInfo = await this.repo.findLinkableProduct({
      userId,
      sourceType: "DROPSHIPPING",
      productId: item.supplierProductId,
      variantId: item.supplierVariantId,
    });

    const supplierName = "Fabricante Dropshipping";
    const variantSku =
      item.externalSku ?? supplierInfo?.sku ?? item.supplierProductId;
    const copyableSummary = buildCopyableSupplierSummary({
      orderExternalId: order.externalOrderId,
      supplierName,
      title: item.title,
      variantSku,
      quantity: item.quantity,
      recipient: parsed.recipientSummary,
    });

    const created = await this.repo.createSupplierOrder({
      userId,
      salesOrderItemId: item.id,
      supplierProductId: item.supplierProductId,
      supplierVariantId: item.supplierVariantId,
      supplierName,
      variantSku,
      quantity: item.quantity,
      unitCostSnapshot: item.unitCostSnapshot,
      recipientSummary: parsed.recipientSummary,
      copyableSummary,
    });

    await this.audit.log({
      userId,
      entityType: "SUPPLIER_ORDER",
      entityId: created.id,
      eventType: "SUPPLIER_ORDER_CREATED",
      ipAddress,
      metadata: {
        salesOrderId: order.id,
        salesOrderItemId: item.id,
        variantSku,
        quantity: item.quantity,
        remainingQuantity: reservation.remainingQuantity,
      },
    });

    await this.dispatchHook.onSupplierOrderCreated({
      orderId: created.id,
      userId,
      supplierName: created.supplierName,
      variantSku: created.variantSku,
      quantity: created.quantity,
    });

    return {
      id: created.id,
      salesOrderItemId: created.salesOrderItemId,
      supplierProductId: created.supplierProductId,
      supplierVariantId: created.supplierVariantId,
      supplierName: created.supplierName,
      variantSku: created.variantSku,
      quantity: created.quantity,
      unitCostSnapshot: created.unitCostSnapshot,
      recipientSummary: created.recipientSummary,
      copyableSummary: created.copyableSummary,
      status: created.status,
      createdAt: created.createdAt.toISOString(),
    };
  }
}
