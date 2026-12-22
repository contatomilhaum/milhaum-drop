import { AppError } from "@/lib/http/error-response";
import type {
  SupplierOrderDispatchHook,
  SupplierOrderGuardRequirement,
  SupplierStockReservationPort,
} from "@/modules/dropshipping/types";
import { SalesAuditService } from "./audit.service";
import { roundMoney } from "./calculations";
import {
  DEFAULT_FALLBACK_BRAND_PIX,
  INITIAL_BRAND_PIX_KEYS,
  buildPixEmvPayload,
  generatePixQrCodeDataUrl,
} from "./pix";
import {
  supplierOrderCreateSchema,
  supplierOrderDocumentsUpdateSchema,
  type PublicSupplierOrderDto,
  type SalesRepository,
  type SupplierOrderRecord,
  type SupplierPixPreviewDto,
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
  brand: string | null;
  title: string;
  variantSku: string;
  quantity: number;
  recipient: SupplierRecipientSummary | null;
}): string {
  const lines = [
    `Pedido: ${params.orderExternalId}`,
    `Fornecedor: ${params.supplierName}${params.brand ? ` (${params.brand})` : ""}`,
    `Produto: ${params.title}`,
    `SKU: ${params.variantSku} | Qtd: ${params.quantity}`,
  ];
  if (params.recipient && params.recipient.recipientName) {
    const complementPart = params.recipient.complement
      ? `, ${params.recipient.complement}`
      : "";
    lines.push(
      `Destinatário: ${params.recipient.recipientName}`,
      `Endereço: ${params.recipient.street}, ${params.recipient.number}${complementPart} - ${params.recipient.neighborhood}`,
      `Cidade/UF: ${params.recipient.city}/${params.recipient.state} | CEP: ${params.recipient.zipCode}`
    );
  } else {
    lines.push("Destinatário: Conforme etiqueta de despacho");
  }
  return lines.join("\n");
}

function toPublicSupplierOrderDto(
  record: SupplierOrderRecord
): PublicSupplierOrderDto {
  return {
    id: record.id,
    salesOrderItemId: record.salesOrderItemId,
    supplierProductId: record.supplierProductId,
    supplierVariantId: record.supplierVariantId,
    supplierName: record.supplierName,
    brand: record.brand,
    variantSku: record.variantSku,
    quantity: record.quantity,
    unitCostSnapshot: record.unitCostSnapshot,
    pixKey: record.pixKey,
    pixPayload: record.pixPayload,
    pixAmount: record.pixAmount,
    shippingLabelUrl: record.shippingLabelUrl,
    paymentReceiptUrls: record.paymentReceiptUrls,
    sendViaWhatsapp: record.sendViaWhatsapp,
    recipientSummary: record.recipientSummary,
    copyableSummary: record.copyableSummary,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
  };
}

export class SupplierOrderService {
  readonly guards = SUPPLIER_ORDER_GUARD_REQUIREMENT;

  constructor(
    private readonly repo: SalesRepository,
    private readonly audit: SalesAuditService,
    private readonly stockPort: SupplierStockReservationPort,
    private readonly dispatchHook: SupplierOrderDispatchHook = new NoopSupplierOrderDispatchHook()
  ) {}

  private async resolvePixData(params: {
    supplierName: string | null;
    brand: string | null;
    amount: number;
    txid: string;
  }): Promise<{
    pixKey: string;
    merchantName: string;
    merchantCity: string;
    pixAmount: number;
    pixPayload: string;
  }> {
    await this.repo.ensureBrandPixKeysSeeded(INITIAL_BRAND_PIX_KEYS);
    const bySupplier = params.supplierName
      ? await this.repo.findBrandPixKeyByBrand(params.supplierName)
      : null;
    const byBrand =
      !bySupplier && params.brand
        ? await this.repo.findBrandPixKeyByBrand(params.brand)
        : null;
    const resolved = bySupplier ?? byBrand ?? DEFAULT_FALLBACK_BRAND_PIX;
    const pixAmount = roundMoney(Math.max(0, params.amount));
    const pixPayload = buildPixEmvPayload({
      pixKey: resolved.pixKey,
      merchantName: resolved.merchantName,
      merchantCity: resolved.merchantCity,
      amount: pixAmount,
      txid: params.txid,
    });

    return {
      pixKey: resolved.pixKey,
      merchantName: resolved.merchantName,
      merchantCity: resolved.merchantCity,
      pixAmount,
      pixPayload,
    };
  }

  async getPixPreview(
    userId: string,
    orderId: string,
    itemId: string
  ): Promise<SupplierPixPreviewDto> {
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
          "Apenas itens vinculados ao catálogo de Dropshipping geram PIX para o fabricante.",
      });
    }

    const supplierInfo = await this.repo.findLinkableProduct({
      userId,
      sourceType: "DROPSHIPPING",
      productId: item.supplierProductId,
      variantId: item.supplierVariantId,
    });

    const supplierName =
      supplierInfo?.supplierName ?? item.supplierOrder?.supplierName ?? null;
    const brand = supplierInfo?.brand ?? item.supplierOrder?.brand ?? null;
    const existing = item.supplierOrder;

    if (existing?.pixPayload && existing.pixKey) {
      const qrCodeDataUrl = await generatePixQrCodeDataUrl(existing.pixPayload);
      return {
        brand,
        pixKey: existing.pixKey,
        merchantName: existing.supplierName ?? brand ?? "FORNECEDOR",
        merchantCity: "BRASIL",
        pixAmount:
          existing.pixAmount ??
          roundMoney(item.unitCostSnapshot * item.quantity),
        pixPayload: existing.pixPayload,
        qrCodeDataUrl,
      };
    }

    const pixData = await this.resolvePixData({
      supplierName,
      brand,
      amount: item.unitCostSnapshot * item.quantity,
      txid: item.id,
    });
    const qrCodeDataUrl = await generatePixQrCodeDataUrl(pixData.pixPayload);

    return {
      brand,
      pixKey: pixData.pixKey,
      merchantName: pixData.merchantName,
      merchantCity: pixData.merchantCity,
      pixAmount: pixData.pixAmount,
      pixPayload: pixData.pixPayload,
      qrCodeDataUrl,
    };
  }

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

    const supplierName = supplierInfo?.supplierName ?? "Fabricante Dropshipping";
    const brand = supplierInfo?.brand ?? null;
    const variantSku =
      item.externalSku ?? supplierInfo?.sku ?? item.supplierProductId;

    const pixData = await this.resolvePixData({
      supplierName,
      brand,
      amount: item.unitCostSnapshot * item.quantity,
      txid: item.id,
    });

    const copyableSummary = buildCopyableSupplierSummary({
      orderExternalId: order.externalOrderId,
      supplierName,
      brand,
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
      brand,
      variantSku,
      quantity: item.quantity,
      unitCostSnapshot: item.unitCostSnapshot,
      pixKey: pixData.pixKey,
      pixPayload: pixData.pixPayload,
      pixAmount: pixData.pixAmount,
      shippingLabelUrl: parsed.shippingLabelUrl ?? null,
      paymentReceiptUrls: parsed.paymentReceiptUrls,
      sendViaWhatsapp: parsed.sendViaWhatsapp,
      recipientSummary: parsed.recipientSummary ?? null,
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
        brand,
        variantSku,
        quantity: item.quantity,
        sendViaWhatsapp: parsed.sendViaWhatsapp,
        receiptsCount: parsed.paymentReceiptUrls.length,
        hasShippingLabel: Boolean(parsed.shippingLabelUrl),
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

    return toPublicSupplierOrderDto(created);
  }

  async updateSupplierOrderDocuments(
    userId: string,
    supplierOrderId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicSupplierOrderDto> {
    const parsed = supplierOrderDocumentsUpdateSchema.parse(rawInput);
    const updated = await this.repo.updateSupplierOrderDocuments({
      supplierOrderId,
      userId,
      shippingLabelUrl: parsed.shippingLabelUrl,
      paymentReceiptUrls: parsed.paymentReceiptUrls,
      sendViaWhatsapp: parsed.sendViaWhatsapp,
    });

    if (!updated) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_ORDER_NOT_FOUND",
        message: "Pedido ao fabricante não encontrado.",
      });
    }

    await this.audit.log({
      userId,
      entityType: "SUPPLIER_ORDER",
      entityId: updated.id,
      eventType: "SUPPLIER_ORDER_DOCUMENTS_UPDATED",
      ipAddress,
      metadata: {
        hasShippingLabel: Boolean(updated.shippingLabelUrl),
        receiptsCount: updated.paymentReceiptUrls.length,
        sendViaWhatsapp: updated.sendViaWhatsapp,
      },
    });

    return toPublicSupplierOrderDto(updated);
  }
}
