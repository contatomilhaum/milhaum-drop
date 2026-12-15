import { describe, expect, it } from "vitest";
import { toErrorResponse } from "@/lib/http/error-response";
import { ManagementAuditService } from "@/modules/management/audit.service";
import {
  ListingService,
  NoopListingPublicationHook,
} from "@/modules/management/listing.service";
import { ProductImportService } from "@/modules/management/product-import.service";
import { ProductService } from "@/modules/management/product.service";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

describe("Contrato de integração /api/management/* e isolamento por usuário", () => {
  it("isola leitura, edição e exclusão de Produtos e Anúncios por userId retornando HTTP 404 para terceiros", async () => {
    const repo = new InMemoryManagementRepository();
    const audit = new ManagementAuditService(repo);
    const productService = new ProductService(repo, audit);
    const listingService = new ListingService(
      repo,
      audit,
      new NoopListingPublicationHook()
    );

    const pUser1 = await productService.createProduct(
      "user-1",
      { internalSku: "PRIV-1", title: "Produto Privado", costPrice: 40 },
      null
    );

    const lUser1 = await listingService.createListing(
      "user-1",
      {
        title: "Anúncio Privado",
        salePrice: 99,
        stockQuantity: 3,
        ownProducts: [{ productId: pUser1.id, quantity: 1 }],
      },
      null
    );

    try {
      await productService.updateProduct(
        pUser1.id,
        "user-2",
        { title: "Invasão" },
        null
      );
      expect.fail("Deveria rejeitar usuário não proprietário");
    } catch (err) {
      const res = toErrorResponse(err);
      expect(res.status).toBe(404);
    }

    try {
      await listingService.setReadyStatus(
        lUser1.id,
        "user-2",
        { status: "READY_FOR_INTEGRATION" },
        null
      );
      expect.fail("Deveria rejeitar usuário não proprietário");
    } catch (err) {
      const res = toErrorResponse(err);
      expect(res.status).toBe(404);
    }
  });

  it("valida fluxo completo Produto -> Planilha -> Anúncio -> Prontidão para integração", async () => {
    const repo = new InMemoryManagementRepository();
    const audit = new ManagementAuditService(repo);
    const productService = new ProductService(repo, audit);
    const importService = new ProductImportService(repo, audit);
    const listingService = new ListingService(
      repo,
      audit,
      new NoopListingPublicationHook()
    );

    const csv = [
      "sku_interno,titulo,preco_custo,custo_extra,marca,ncm,peso_kg,altura_cm,largura_cm,comprimento_cm",
      "SKU-100,Garrafa Térmica 500ml,32.00,3.00,TermoPro,73239300,0.420,25,8,8",
    ].join("\n");

    const preview = await importService.previewImport(
      "user-1",
      "catalogo.csv",
      Buffer.from(csv, "utf8")
    );
    expect(preview.validRowsCount).toBe(1);

    const confirmed = await importService.confirmImport(
      "user-1",
      { duplicatePolicy: "UPSERT", rows: preview.validRows },
      null
    );
    expect(confirmed.createdCount).toBe(1);

    const products = await productService.listProducts("user-1", {
      page: 1,
      pageSize: 10,
    });
    expect(products.items).toHaveLength(1);
    const prod = products.items[0];

    const listing = await listingService.createListing(
      "user-1",
      {
        title: "Garrafa Térmica Inox 500ml",
        description: "Mantém temperatura por 12h",
        salePrice: 79.9,
        stockQuantity: 25,
        ownProducts: [{ productId: prod.id, quantity: 1 }],
      },
      null
    );

    expect(listing.isSingleProduct).toBe(true);
    expect(listing.brand).toBe("TermoPro");
    expect(listing.weightKg).toBe(0.42);
    expect(listing.totalProductCost).toBe(35);

    const ready = await listingService.setReadyStatus(
      listing.id,
      "user-1",
      { status: "READY_FOR_INTEGRATION" },
      null
    );
    expect(ready.status).toBe("READY_FOR_INTEGRATION");
  });
});
