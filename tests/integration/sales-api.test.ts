import { describe, expect, it } from "vitest";
import { toErrorResponse } from "@/lib/http/error-response";
import { SalesAuditService } from "@/modules/sales/audit.service";
import { SalesService } from "@/modules/sales/sales.service";
import { SupplierOrderService } from "@/modules/sales/supplier-order.service";
import { InMemorySalesRepository } from "../helpers/in-memory-sales-repository";

describe("Integração Vendas: Venda Manual -> Listagem/Custos -> Curva ABC -> Despacho Dropshipping", () => {
  it("executa jornada completa ponta a ponta sem vendas simuladas", async () => {
    const repo = new InMemorySalesRepository();
    const audit = new SalesAuditService(repo);
    const salesService = new SalesService(repo, audit);
    const supplierOrderService = new SupplierOrderService(repo, audit, {
      async reserveVariantStock() {
        return { reserved: true, remainingQuantity: 10 };
      },
    });

    const userId = "user-journey";
    repo.userProfiles.set(userId, {
      id: userId,
      accessTier: "ACTIVE",
      profileCompleted: true,
      cpf: "12345678909",
    });

    // 1. Estado inicial sem vendas simuladas
    const emptyList = await salesService.listOrders(userId, { period: "30d" });
    expect(emptyList.items).toHaveLength(0);

    // 2. Configura alíquota global 10%
    await salesService.updateTaxSettings(
      userId,
      { defaultTaxRatePct: 10, connectionOverrides: [] },
      null
    );

    // 3. Anúncio não conectado com produto de dropshipping
    repo.listings.set("lst-1", {
      id: "lst-1",
      userId,
      title: "Kit Fone Drop",
      status: "NOT_CONNECTED",
      isKit: false,
      deletedAt: null,
      items: [
        {
          sourceType: "DROPSHIPPING",
          internalProductId: null,
          productVariantId: null,
          dropshippingProductId: "drop-1",
          supplierVariantId: "drop-var-1",
          quantity: 1,
          salePrice: 150,
          title: "Fone Bluetooth Sport",
          sku: "NRT-FONE-PT",
          imageUrl: null,
          unitCost: 50,
          extraCost: 0,
        },
      ],
    });

    // 4. Efetua venda manual informando somente o valor recebido (R$ 150,00)
    const manualOrder = await salesService.createManualSaleFromListing(
      userId,
      "lst-1",
      { grossSaleAmount: 150 },
      null
    );
    expect(manualOrder.taxAmount).toBe(15);
    expect(manualOrder.netProfit).toBe(85);

    // 5. Lança custo eventual em /vendas
    const withEventual = await salesService.addEventualCost(
      userId,
      manualOrder.id,
      { amount: 5, description: "Caixa reforçada" },
      null
    );
    expect(withEventual.netProfit).toBe(80);

    // 6. Confere Curva ABC
    const abc = await salesService.getAbcCurve(userId, { period: "30d" });
    expect(abc.totalRevenue).toBe(150);
    expect(abc.totalGrossProfit).toBe(80);
    expect(abc.rows[0].curve).toBe("A");

    // 7. Aciona pedido ao fabricante em /vendas (com envio via WhatsApp liberando sem upload)
    const supplierOrder = await supplierOrderService.createSupplierOrder(
      userId,
      manualOrder.id,
      manualOrder.items[0].id,
      {
        sendViaWhatsapp: true,
        recipientSummary: {
          recipientName: "Maria Oliveira",
          zipCode: "04538132",
          street: "Av. Brigadeiro Faria Lima",
          number: "1500",
          neighborhood: "Itaim Bibi",
          city: "São Paulo",
          state: "SP",
        },
      },
      null
    );
    expect(supplierOrder.status).toBe("CREATED");
    expect(supplierOrder.sendViaWhatsapp).toBe(true);
    expect(supplierOrder.copyableSummary).toContain("Maria Oliveira");
  });

  it("serializa erros de domínio corretamente com toErrorResponse", async () => {
    const repo = new InMemorySalesRepository();
    const salesService = new SalesService(repo, new SalesAuditService(repo));

    try {
      await salesService.createManualSaleFromListing(
        "user-1",
        "not-found-id",
        { grossSaleAmount: 100 },
        null
      );
      expect.unreachable();
    } catch (err) {
      const res = toErrorResponse(err);
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("LISTING_NOT_FOUND");
    }
  });
});
