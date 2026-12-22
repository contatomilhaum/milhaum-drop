import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/http/error-response";
import { AnalyticsService } from "@/modules/analytics/analytics.service";
import { InMemoryAnalyticsRepository } from "../helpers/in-memory-analytics-repository";

vi.mock("@/lib/auth/require-session", () => ({
  requireApiSession: vi.fn(),
}));

import { requireApiSession } from "@/lib/auth/require-session";
import { GET as getOverviewRoute } from "@/app/api/analytics/overview/route";
import { GET as getExportRoute } from "@/app/api/analytics/product-performance/export/route";

describe("Integração Analítico: isolamento por usuário, filtros, exportação e HTTP 401", () => {
  it("retorna HTTP 401 quando sessão não está autenticada", async () => {
    vi.mocked(requireApiSession).mockRejectedValueOnce(
      new AppError({
        status: 401,
        code: "UNAUTHENTICATED",
        message: "Autenticação necessária.",
      })
    );

    const req = new NextRequest("http://localhost/api/analytics/overview?period=7d");
    const res = await getOverviewRoute(req);
    expect(res.status).toBe(401);
  });

  it("isola dados estritamente por userId, suporta MANUAL/OWN/DROPSHIPPING e audita exportações", async () => {
    const repo = new InMemoryAnalyticsRepository();
    const service = new AnalyticsService(repo);
    const now = new Date("2026-12-22T15:00:00.000Z");

    repo.connections.push({
      userId: "user-a",
      id: "conn-a",
      marketplace: "MERCADO_LIVRE",
      storeName: "Loja A",
      customLabel: null,
      displayLabel: "Mercado Livre · Loja A",
    });

    repo.orders.push(
      {
        id: "ord-a-ml",
        userId: "user-a",
        originType: "MARKETPLACE",
        connectionId: "conn-a",
        marketplace: "MERCADO_LIVRE",
        catalogListingId: "lst-1",
        externalListingId: "MLB-1",
        status: "PAID",
        orderCreatedAt: new Date("2026-12-20T15:00:00.000Z"),
        grossTotal: 200,
        marketplaceNetAmount: 160,
        netProfit: 50,
        items: [
          {
            id: "it-1",
            sourceType: "OWN",
            internalProductId: "own-1",
            supplierProductId: null,
            externalListingId: "MLB-1",
            externalSku: "INT-01",
            title: "Camiseta Interna",
            imageUrl: null,
            quantity: 2,
            unitPrice: 100,
            totalPrice: 200,
            unitCostSnapshot: 45,
            extraCostSnapshot: 0,
            itemNetAmount: 160,
            itemTaxAmount: 20,
            itemProfit: 50,
          },
        ],
      },
      {
        id: "ord-a-manual",
        userId: "user-a",
        originType: "MANUAL",
        connectionId: null,
        marketplace: null,
        catalogListingId: "lst-2",
        externalListingId: null,
        status: "PAID",
        orderCreatedAt: new Date("2026-12-21T15:00:00.000Z"),
        grossTotal: 150,
        marketplaceNetAmount: 150,
        netProfit: 60,
        items: [
          {
            id: "it-2",
            sourceType: "DROPSHIPPING",
            internalProductId: null,
            supplierProductId: "drop-1",
            externalListingId: null,
            externalSku: "DRP-01",
            title: "=Fone Drop",
            imageUrl: null,
            quantity: 1,
            unitPrice: 150,
            totalPrice: 150,
            unitCostSnapshot: 75,
            extraCostSnapshot: 0,
            itemNetAmount: 150,
            itemTaxAmount: 15,
            itemProfit: 60,
          },
        ],
      },
      {
        id: "ord-b-secret",
        userId: "user-b",
        originType: "MARKETPLACE",
        connectionId: "conn-b",
        marketplace: "SHOPEE",
        catalogListingId: "lst-b",
        externalListingId: "SHP-99",
        status: "PAID",
        orderCreatedAt: new Date("2026-12-21T15:00:00.000Z"),
        grossTotal: 9999,
        marketplaceNetAmount: 9000,
        netProfit: 5000,
        items: [
          {
            id: "it-b",
            sourceType: "OWN",
            internalProductId: "own-b",
            supplierProductId: null,
            externalListingId: "SHP-99",
            externalSku: "SEC-99",
            title: "Segredo do Usuário B",
            imageUrl: null,
            quantity: 10,
            unitPrice: 999.9,
            totalPrice: 9999,
            unitCostSnapshot: 100,
            extraCostSnapshot: 0,
            itemNetAmount: 9000,
            itemTaxAmount: 0,
            itemProfit: 5000,
          },
        ],
      }
    );

    const overviewAll = await service.getOverview("user-a", { period: "7d" }, now);
    expect(overviewAll.kpis.grossRevenue).toBe(350);
    expect(overviewAll.kpis.ordersCount).toBe(2);

    const overviewManual = await service.getOverview(
      "user-a",
      { period: "7d", channel: "MANUAL" },
      now
    );
    expect(overviewManual.kpis.grossRevenue).toBe(150);
    expect(overviewManual.kpis.ordersCount).toBe(1);

    const productsDrop = await service.getProductPerformance(
      "user-a",
      { period: "7d", origin: "DROPSHIPPING" },
      now
    );
    expect(productsDrop.rows).toHaveLength(1);
    expect(productsDrop.rows[0].sku).toBe("DRP-01");

    const csvExport = await service.exportProductPerformance(
      "user-a",
      { period: "7d", format: "csv", origin: "ALL" },
      "127.0.0.0",
      now
    );
    expect(csvExport.rowCount).toBe(2);
    expect(csvExport.buffer.toString("utf8")).toContain("'=Fone Drop");
    expect(csvExport.buffer.toString("utf8")).not.toContain("Segredo do Usuário B");

    const xlsxExport = await service.exportProductPerformance(
      "user-a",
      { period: "7d", format: "xlsx", origin: "OWN" },
      "127.0.0.0",
      now
    );
    expect(xlsxExport.rowCount).toBe(1);
    expect(xlsxExport.contentType).toContain("spreadsheetml");

    expect(repo.auditLogs).toHaveLength(2);
    expect(repo.auditLogs[0]).toMatchObject({
      userId: "user-a",
      eventType: "PRODUCT_PERFORMANCE_EXPORTED",
      ipAnonymized: "127.0.0.0",
      metadata: expect.objectContaining({ format: "csv", rowCount: 2 }),
    });
    expect(repo.auditLogs[1]).toMatchObject({
      userId: "user-a",
      eventType: "PRODUCT_PERFORMANCE_EXPORTED",
      metadata: expect.objectContaining({ format: "xlsx", rowCount: 1, origin: "OWN" }),
    });
  });

  it("mantém download funcionando mesmo se a gravação de auditoria falhar e valida headers da rota export", async () => {
    const repo = new InMemoryAnalyticsRepository();
    repo.createAuditLog = async () => {
      throw new Error("audit table unavailable");
    };
    const service = new AnalyticsService(repo);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await service.exportProductPerformance(
      "user-a",
      { period: "30d", format: "csv", origin: "ALL" },
      "127.0.0.0",
      new Date("2026-12-22T15:00:00.000Z")
    );
    expect(result.format).toBe("csv");
    expect(result.buffer.byteLength).toBeGreaterThan(0);
    expect(consoleSpy).toHaveBeenCalledOnce();
    consoleSpy.mockRestore();

    // Garante que a rota sem sessão retorna 401 padronizado
    vi.mocked(requireApiSession).mockRejectedValueOnce(
      new AppError({
        status: 401,
        code: "UNAUTHENTICATED",
        message: "Autenticação necessária.",
      })
    );
    const unauthRes = await getExportRoute(
      new NextRequest("http://localhost/api/analytics/product-performance/export?format=xlsx")
    );
    expect(unauthRes.status).toBe(401);
  });
});
