import { describe, expect, it, vi } from "vitest";
import { validateSupplierDocumentBuffer } from "@/lib/storage/object-storage";
import type { SupplierStockReservationPort } from "@/modules/dropshipping/types";
import { SalesAuditService } from "@/modules/sales/audit.service";
import { SupplierOrderService } from "@/modules/sales/supplier-order.service";
import { InMemorySalesRepository } from "../helpers/in-memory-sales-repository";

function createOrderWithDropItem(repo: InMemorySalesRepository, userId: string) {
  return repo.createOrder({
    userId,
    originType: "MANUAL",
    connectionId: null,
    marketplace: null,
    catalogListingId: "listing-1",
    externalOrderId: "MANUAL-001",
    externalListingId: null,
    status: "PAID",
    logisticType: "Venda Manual",
    orderCreatedAt: new Date(),
    orderApprovedAt: new Date(),
    grossTotal: 120,
    marketplaceCommission: 0,
    shippingFee: 0,
    marketplaceNetAmount: 120,
    taxRatePct: 10,
    taxAmount: 12,
    productCostTotal: 45,
    extraCostTotal: 0,
    eventualCostTotal: 0,
    netProfit: 63,
    marginPct: 52.5,
    isEstimated: false,
    items: [
      {
        sourceType: "DROPSHIPPING",
        internalProductId: null,
        productVariantId: null,
        supplierProductId: "sup-prod-1",
        supplierVariantId: "sup-var-1",
        externalListingId: null,
        externalSku: "TSL-GAR-500-PT",
        title: "Garrafa Térmica 500ml",
        imageUrl: null,
        quantity: 2,
        unitPrice: 60,
        totalPrice: 120,
        unitCostSnapshot: 22.5,
        extraCostSnapshot: 0,
        costLinked: true,
        itemNetAmount: 120,
        itemTaxAmount: 12,
        itemProfit: 63,
        itemMarginPct: 52.5,
      },
    ],
  });
}

const VALID_RECIPIENT = {
  recipientName: "Arthur Silva",
  zipCode: "01001-000",
  street: "Praça da Sé",
  number: "100",
  complement: "Sala 2",
  neighborhood: "Sé",
  city: "São Paulo",
  state: "SP",
};

describe("SupplierOrderService — Despacho de Dropshipping, PIX por Marca e Documentos", () => {
  it("bloqueia usuário em tier DEMO (403 SUBSCRIPTION_REQUIRED)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-demo", {
      id: "user-demo",
      accessTier: "DEMO",
      profileCompleted: true,
      cpf: "12345678909",
    });
    const order = await createOrderWithDropItem(repo, "user-demo");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi.fn(),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-demo",
        order.id,
        order.items[0].id,
        { sendViaWhatsapp: true, recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 403, code: "SUBSCRIPTION_REQUIRED" });
    expect(stockPort.reserveVariantStock).not.toHaveBeenCalled();
  });

  it("bloqueia usuário ACTIVE sem CPF/perfil completo (403 PROFILE_INCOMPLETE_CPF)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: false,
      cpf: null,
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi.fn(),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-active",
        order.id,
        order.items[0].id,
        { sendViaWhatsapp: true, recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 403, code: "PROFILE_INCOMPLETE_CPF" });
  });

  it("bloqueia quando estoque atômico está esgotado (409 SUPPLIER_OUT_OF_STOCK)", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi
        .fn()
        .mockResolvedValue({ reserved: false, remainingQuantity: 0 }),
    };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort
    );

    await expect(
      service.createSupplierOrder(
        "user-active",
        order.id,
        order.items[0].id,
        { sendViaWhatsapp: true, recipientSummary: VALID_RECIPIENT },
        null
      )
    ).rejects.toMatchObject({ status: 409, code: "SUPPLIER_OUT_OF_STOCK" });
  });

  it("exige comprovante quando checkbox do WhatsApp não está marcado", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      { reserveVariantStock: vi.fn() }
    );

    await expect(
      service.createSupplierOrder(
        "user-active",
        order.id,
        order.items[0].id,
        {
          sendViaWhatsapp: false,
          paymentReceiptUrls: [],
          recipientSummary: VALID_RECIPIENT,
        },
        null
      )
    ).rejects.toThrow();
  });

  it("gera QR Code PIX baseado na marca, reserva estoque com comprovante e permite anexar etiqueta depois", async () => {
    const repo = new InMemorySalesRepository();
    repo.userProfiles.set("user-active", {
      id: "user-active",
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });
    repo.linkableProducts.set("DROPSHIPPING:sup-prod-1:sup-var-1", {
      sourceType: "DROPSHIPPING",
      internalProductId: null,
      productVariantId: null,
      supplierProductId: "sup-prod-1",
      supplierVariantId: "sup-var-1",
      supplierName: "Fabricante TermoSul",
      brand: "TermoSul",
      sku: "TSL-GAR-500-PT",
      title: "Garrafa Térmica 500ml",
      imageUrl: null,
      unitCost: 22.5,
      extraCost: 0,
    });
    const order = await createOrderWithDropItem(repo, "user-active");
    const stockPort: SupplierStockReservationPort = {
      reserveVariantStock: vi
        .fn()
        .mockResolvedValue({ reserved: true, remainingQuantity: 8 }),
    };
    const hook = { onSupplierOrderCreated: vi.fn().mockResolvedValue(undefined) };
    const service = new SupplierOrderService(
      repo,
      new SalesAuditService(repo),
      stockPort,
      hook
    );

    const preview = await service.getPixPreview(
      "user-active",
      order.id,
      order.items[0].id
    );
    expect(preview.brand).toBe("TermoSul");
    expect(preview.pixKey).toBe("pix@termosul.com.br");
    expect(preview.pixAmount).toBe(45);
    expect(preview.pixPayload).toContain("pix@termosul.com.br");
    expect(preview.qrCodeDataUrl.startsWith("data:image/png;base64,")).toBe(
      true
    );

    const created = await service.createSupplierOrder(
      "user-active",
      order.id,
      order.items[0].id,
      {
        sendViaWhatsapp: false,
        paymentReceiptUrls: ["/uploads/supplier-orders/user-active/comp.pdf"],
        shippingLabelUrl: null,
      },
      "192.168.0.1"
    );

    expect(created.brand).toBe("TermoSul");
    expect(created.pixKey).toBe("pix@termosul.com.br");
    expect(created.paymentReceiptUrls).toEqual([
      "/uploads/supplier-orders/user-active/comp.pdf",
    ]);
    expect(created.shippingLabelUrl).toBeNull();
    expect(created.recipientSummary).toBeNull();
    expect(created.copyableSummary).toContain("Conforme etiqueta de despacho");
    expect(hook.onSupplierOrderCreated).toHaveBeenCalledTimes(1);

    // Envia etiqueta de despacho posteriormente
    const updated = await service.updateSupplierOrderDocuments(
      "user-active",
      created.id,
      {
        shippingLabelUrl: "/uploads/supplier-orders/user-active/etiqueta.pdf",
      },
      "192.168.0.1"
    );
    expect(updated.shippingLabelUrl).toBe(
      "/uploads/supplier-orders/user-active/etiqueta.pdf"
    );
  });

  it("valida magic bytes de PDF e imagem e rejeita arquivos inválidos", () => {
    const pdfBuffer = Buffer.from("%PDF-1.4\n%...");
    expect(validateSupplierDocumentBuffer(pdfBuffer, "application/pdf")).toBe(
      "application/pdf"
    );

    const badBuffer = Buffer.from("not-a-valid-file");
    expect(() =>
      validateSupplierDocumentBuffer(badBuffer, "application/pdf")
    ).toThrow();
  });
});
