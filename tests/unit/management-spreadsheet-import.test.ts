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

describe("ProductImportService — template com sku_pai, pré-validação, anti-formula injection e UPSERT/SKIP (RF-03, 3c)", () => {
  it("gera modelos válidos .xlsx e .csv incluindo exemplo de variação (sku_pai) e realiza round-trip no preview", async () => {
    const { importService } = createTestImportContext();

    const xlsxTpl = await importService.generateTemplate("xlsx");
    expect(xlsxTpl.buffer.byteLength).toBeGreaterThan(500);

    const previewXlsx = await importService.previewImport(
      "user-1",
      "modelo.xlsx",
      xlsxTpl.buffer
    );
    expect(previewXlsx.totalRows).toBe(2);
    expect(previewXlsx.invalidRowsCount).toBe(0);
    expect(previewXlsx.validRows[1].rowType).toBe("VARIANT");
    expect(previewXlsx.validRows[1].parentSku).toBe("CAM-001");

    const csvTpl = await importService.generateTemplate("csv");
    const previewCsv = await importService.previewImport(
      "user-1",
      "modelo.csv",
      csvTpl.buffer
    );
    expect(previewCsv.totalRows).toBe(2);
    expect(previewCsv.invalidRowsCount).toBe(0);
  });

  it("identifica linhas inválidas, neutraliza formula injection e importa linhas filhas via sku_pai", async () => {
    const { productService, importService } = createTestImportContext();

    await productService.createProduct(
      "user-1",
      { internalSku: "EXIST-01", title: "Produto Antigo", costPrice: 10 },
      null
    );

    const csv = [
      "sku_pai;sku_interno;titulo;variacao_atributos;preco_custo;custo_extra;marca;ncm",
      ";EXIST-01;=CMD('calc');;22.50;1.50;Marca Nova;61091000",
      ";NOVO-01;Camiseta Algodão;;35.00;0;Marca B;61091000",
      "NOVO-01;NOVO-01-PRT;Preta M;Cor=Preto|Tamanho=M;38.00;0;;",
      "INEXISTENTE;VAR-ERR;Órfã;Cor=Azul;10.00;0;;",
      ";ERR-01;Custo Negativo;;-5.00;0;;",
    ].join("\n");

    const preview = await importService.previewImport(
      "user-1",
      "produtos.csv",
      Buffer.from(csv, "utf8")
    );

    expect(preview.totalRows).toBe(5);
    expect(preview.validRowsCount).toBe(3);
    expect(preview.existingSkusCount).toBe(1);
    expect(preview.newSkusCount).toBe(2);
    expect(preview.invalidRowsCount).toBe(2);
    expect(preview.errors.map((e) => e.rowNumber)).toEqual([5, 6]);
    expect(preview.validRows[0].title.startsWith("=")).toBe(false);

    const confirmed = await importService.confirmImport(
      "user-1",
      { duplicatePolicy: "UPSERT", rows: preview.validRows },
      null
    );
    expect(confirmed).toEqual({ createdCount: 2, updatedCount: 1, skippedCount: 0 });

    const list = await productService.listProducts("user-1", {
      q: "NOVO-01",
      page: 1,
      pageSize: 10,
    });
    expect(list.items[0].variants).toHaveLength(1);
    expect(list.items[0].variants[0].variantSku).toBe("NOVO-01-PRT");
    expect(list.items[0].variants[0].attributes).toEqual({
      Cor: "Preto",
      Tamanho: "M",
    });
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

    const upserted = await importService.confirmImport(
      "user-1",
      { duplicatePolicy: "UPSERT", rows: preview.validRows },
      null
    );
    expect(upserted).toEqual({ createdCount: 0, updatedCount: 2, skippedCount: 0 });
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
