import { describe, expect, it } from "vitest";
import { AdminDropshippingImportService } from "@/modules/admin/dropshipping-import.service";
import { InMemoryAdminDropshippingRepository } from "../helpers/in-memory-admin-dropshipping-repository";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("AdminDropshippingImportService", () => {
  it("gera modelos .xlsx e .csv válidos", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingImportService(repo);

    const csv = await service.generateTemplate("csv");
    expect(csv.filename).toBe("modelo-dropshipping.csv");
    expect(csv.buffer.toString("utf8")).toContain("sku_fornecedor");

    const xlsx = await service.generateTemplate("xlsx");
    expect(xlsx.filename).toBe("modelo-dropshipping.xlsx");
    expect(xlsx.buffer.byteLength).toBeGreaterThan(500);
  });

  it("faz preview classificando CREATE, UPDATE e ERROR, neutraliza fórmula e confirma upsert", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingImportService(repo);

    const csvLines = [
      "sku_fornecedor;sku_pai;fornecedor;marca;titulo;descricao;variacao_atributos;preco_custo;controlar_estoque;estoque;disponibilidade;ativo;ncm;peso_kg;altura_cm;largura_cm;comprimento_cm;imagens_urls",
      "DRP-IMP-1;;Alpha;Alpha;=SUM(1+1);; ;49,90;SIM;12;;SIM;96170010;0,5;20;10;10;",
      "DRP-IMP-1-AZ;DRP-IMP-1;Alpha;Alpha;Azul;;Cor=Azul;49,90;SIM;5;IN_STOCK;SIM;;;;;;",
      "DRP-ERR-1;NAO-EXISTE;Alpha;Alpha;Órfã;;Cor=Verde;10,00;SIM;1;IN_STOCK;SIM;;;;;;",
    ].join("\r\n");

    const preview = await service.previewImport({
      buffer: Buffer.from(csvLines, "utf8"),
      fileName: "produtos.csv",
    });

    expect(preview.summary.createCount).toBe(2);
    expect(preview.summary.errorCount).toBe(1);
    expect(preview.parsedProducts[0].title).not.toMatch(/^=/);

    const result = await service.confirmImport({
      actorUserId: ADMIN_ID,
      rawInput: { parsedProducts: preview.parsedProducts },
      ipAnonymized: "127.0.0.x",
    });

    expect(result).toEqual({
      createdProducts: 1,
      updatedProducts: 0,
      createdVariants: 1,
      updatedVariants: 0,
    });

    const previewSecond = await service.previewImport({
      buffer: Buffer.from(csvLines, "utf8"),
      fileName: "produtos.csv",
    });
    expect(previewSecond.summary.updateCount).toBe(2);
  });
});
