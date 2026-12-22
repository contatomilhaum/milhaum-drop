import { describe, expect, it } from "vitest";
import {
  buildProductPerformanceCsv,
  buildProductPerformanceXlsx,
  exportProductPerformanceBuffer,
} from "@/modules/analytics/export.service";
import type { ProductPerformanceRowDto } from "@/modules/analytics/types";

function makeRow(overrides?: Partial<ProductPerformanceRowDto>): ProductPerformanceRowDto {
  return {
    productKey: "OWN:1",
    sourceType: "OWN",
    productId: "1",
    sku: "SKU-001",
    title: "=HYPERLINK(\"https://evil.example\")",
    imageUrl: null,
    avgUnitCost: 20,
    avgUnitPrice: 100,
    unitsSold: 2,
    totalRevenue: 200,
    revenueSharePct: 100,
    grossProfit: 60,
    marginPct: 30,
    marginBadge: "GREEN",
    ...overrides,
  };
}

describe("analytics export service", () => {
  it("neutraliza formula injection em CSV com separador ';'", () => {
    const csv = buildProductPerformanceCsv([makeRow()]);
    expect(csv).toContain("Produto;SKU;Origem");
    expect(csv).toContain("\"'=HYPERLINK");
    expect(csv).not.toContain("CPF");
    expect(csv).not.toContain("Endereço");
  });

  it("gera buffer XLSX válido", async () => {
    const buffer = await buildProductPerformanceXlsx([
      makeRow({ title: "Produto Seguro" }),
    ]);
    expect(buffer.byteLength).toBeGreaterThan(100);
    // Assinatura ZIP PK\x03\x04
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });

  it("rejeita exportação acima de 5.000 linhas com HTTP 422", async () => {
    const many = Array.from({ length: 5001 }, (_, i) =>
      makeRow({ productKey: `OWN:${i}`, sku: `SKU-${i}`, title: `Item ${i}` })
    );
    await expect(
      exportProductPerformanceBuffer({ format: "csv", rows: many })
    ).rejects.toMatchObject({ status: 422, code: "EXPORT_LIMIT_EXCEEDED" });
  });

  it("retorna HTTP 504 quando excede timeout controlado", async () => {
    await expect(
      exportProductPerformanceBuffer({
        format: "xlsx",
        rows: [makeRow()],
        timeoutMs: 1,
        __testDelayMs: 50,
      })
    ).rejects.toMatchObject({ status: 504, code: "EXPORT_TIMEOUT" });
  });
});
