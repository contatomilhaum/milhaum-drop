import { describe, expect, it } from "vitest";
import { ManagementAuditService } from "@/modules/management/audit.service";
import { ProductImportService } from "@/modules/management/product-import.service";
import { ProductService } from "@/modules/management/product.service";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

function createTestImportContext() {
  const repo = new InMemoryManagementRepository();
  const audit = new ManagementAuditService(repo);
  const productService = new ProductService(repo, audit);
  const importService = new ProductImportService(repo, audit);
  return { repo, productService, importService };
}

describe("ProductImportService — template, pré-validação, anti-formula injection e UPSERT/SKIP (RF-03, 4a)", () => {
  it("gera modelos válidos .xlsx e .csv e realiza round-trip no preview", async () => {
    const { importService } = createTestImportContext();

    const xlsxTpl = await importService.generateTemplate("xlsx");
    expect(xlsxTpl.buffer.byteLength).toBeGreaterThan(500);

    const previewXlsx = await importService.previewImport(
      "user-1",
      "modelo.xlsx",
      xlsxTpl.buffer
    );
    expect(previewXlsx.totalRows).toBeGreaterThanOrEqual(1);
    expect(previewXlsx.invalidRowsCount).toBe(0);

    const csvTpl = await importService.generateTemplate("csv");
    const previewCsv = await importService.previewImport(
      "user-1",
      "modelo.csv",
      csvTpl.buffer
    );
    expect(previewCsv.totalRows).toBeGreaterThanOrEqual(1);
    expect(previewCsv.invalidRowsCount).toBe(0);
  });

  it("identifica linhas inválidas, neutraliza formula injection e diferencia novos SKUs de existentes", async () => {
    const { productService, importService } = createTestImportContext();

    await productService.createProduct(
      "user-1",
      { internalSku: "EXIST-01", title: "Produto Antigo", costPrice: 10 },
      null
    );

    const csv = [
      "sku_interno;titulo;preco_custo;custo_extra;marca;ncm",
      "EXIST-01;=CMD('calc');22.50;1.50;Marca Nova;61091000",
      "NOVO-01;Produto Novo;35.00;0;Marca B;61091000",
      "ERR-01;Custo Negativo;-5.00;0;;",
      ";SKU Vazio;10.00;0;;",
    ].join("\n");

    const preview = await importService.previewImport(
      "user-1",
      "produtos.csv",
      Buffer.from(csv, "utf8")
    );

    expect(preview.totalRows).toBe(4);
    expect(preview.validRowsCount).toBe(2);
    expect(preview.existingSkusCount).toBe(1);
    expect(preview.newSkusCount).toBe(1);
    expect(preview.invalidRowsCount).toBe(2);
    expect(preview.errors.map((e) => e.rowNumber)).toEqual([4, 5]);
    // Formula prefix '=' neutralizado
    expect(preview.validRows[0].title.startsWith("=")).toBe(false);
  });

  it("aplica escolha explícita UPSERT vs SKIP na confirmação", async () => {
    const { productService, importService } = createTestImportContext();

    await productService.createProduct(
      "user-1",
      { internalSku: "SKU-A", title: "Título Original", costPrice: 15, brand: "Original" },
      null
    );

    const csv = [
      "sku_interno,titulo,preco_custo,custo_extra,marca",
      "SKU-A,Título Atualizado,28.90,2.10,NovaMarca",
      "SKU-B,Novo Item,19.00,0,MarcaB",
    ].join("\n");

    const preview = await importService.previewImport(
      "user-1",
      "lote.csv",
      Buffer.from(csv, "utf8")
    );

    const skipped = await importService.confirmImport(
      "user-1",
      { duplicatePolicy: "SKIP", rows: preview.validRows },
      null
    );
    expect(skipped).toEqual({ createdCount: 1, updatedCount: 0, skippedCount: 1 });

    const listAfterSkip = await productService.listProducts("user-1", { q: "SKU-A", page: 1, pageSize: 10 });
    expect(listAfterSkip.items[0].title).toBe("Título Original");
    expect(listAfterSkip.items[0].costPrice).toBe(15);

    const upserted = await importService.confirmImport(
      "user-1",
      { duplicatePolicy: "UPSERT", rows: preview.validRows },
      null
    );
    expect(upserted).toEqual({ createdCount: 0, updatedCount: 2, skippedCount: 0 });

    const listAfterUpsert = await productService.listProducts("user-1", { q: "SKU-A", page: 1, pageSize: 10 });
    expect(listAfterUpsert.items[0].title).toBe("Título Atualizado");
    expect(listAfterUpsert.items[0].costPrice).toBe(28.9);
    expect(listAfterUpsert.items[0].brand).toBe("NovaMarca");
  });

  it("rejeita arquivo acima de 5 MB ou extensão não suportada", async () => {
    const { importService } = createTestImportContext();

    await expect(
      importService.previewImport("user-1", "dados.json", Buffer.from("{}"))
    ).rejects.toThrow(/\.xlsx ou \.csv/i);

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1, 0x61);
    await expect(
      importService.previewImport("user-1", "grande.csv", oversized)
    ).rejects.toThrow(/5 MB/i);
  });
});
