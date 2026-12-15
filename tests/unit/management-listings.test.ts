import { describe, expect, it, vi } from "vitest";
import { ManagementAuditService } from "@/modules/management/audit.service";
import {
  ListingService,
  NoopListingPublicationHook,
} from "@/modules/management/listing.service";
import { ProductService } from "@/modules/management/product.service";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

function createListingTestContext() {
  const repo = new InMemoryManagementRepository();
  const audit = new ManagementAuditService(repo);
  const hook = new NoopListingPublicationHook();
  const productService = new ProductService(repo, audit);
  const listingService = new ListingService(repo, audit, hook);
  return { repo, productService, listingService, hook };
}

describe("ListingService — 2 etapas, regra de herança 1 vs >1 produtos, custo somado e prontidão (RF-04, RF-05, RF-06)", () => {
  it("herda automaticamente características do único produto vinculado e permite editá-las no anúncio ou no produto", async () => {
    const { productService, listingService } = createListingTestContext();

    const prod = await productService.createProduct(
      "user-1",
      {
        internalSku: "TEN-01",
        title: "Tênis Running",
        costPrice: 80,
        extraCost: 5,
        brand: "Nike",
        ncm: "64041100",
        weightKg: 0.65,
        heightCm: 12,
        widthCm: 22,
        lengthCm: 32,
        imageUrl: "https://cdn.exemplo.com/tenis.jpg",
      },
      null
    );

    const listing = await listingService.createListing(
      "user-1",
      {
        title: "Tênis Running Promoção",
        salePrice: 199.9,
        stockQuantity: 15,
        ownProducts: [{ productId: prod.id, quantity: 1 }],
        dropshippingProductIds: [],
      },
      null
    );

    expect(listing.isSingleProduct).toBe(true);
    expect(listing.inheritedFromProductId).toBe(prod.id);
    expect(listing.brand).toBe("Nike");
    expect(listing.ncm).toBe("64041100");
    expect(listing.weightKg).toBe(0.65);
    expect(listing.totalProductCost).toBe(85);
    expect(listing.dropshippingProductIds).toEqual([]);
    expect(listing.status).toBe("DRAFT");

    // Usuário ajusta marca no anúncio e sincroniza também no produto (2d)
    const updated = await listingService.updateListing(
      listing.id,
      "user-1",
      {
        brand: "Nike Sport",
        syncSingleProductAttributes: true,
      },
      null
    );
    expect(updated.brand).toBe("Nike Sport");

    const refreshedProducts = await productService.listProducts("user-1", {
      q: "TEN-01",
      page: 1,
      pageSize: 10,
    });
    expect(refreshedProducts.items[0].brand).toBe("Nike Sport");
  });

  it("em anúncio com mais de 1 produto (kit), soma custos e usa os campos preenchidos manualmente no anúncio", async () => {
    const { productService, listingService } = createListingTestContext();

    const p1 = await productService.createProduct(
      "user-1",
      { internalSku: "P1", title: "Camiseta", costPrice: 20, extraCost: 2, brand: "Marca 1", ncm: "1111" },
      null
    );
    const p2 = await productService.createProduct(
      "user-1",
      { internalSku: "P2", title: "Boné", costPrice: 12, extraCost: 1, brand: "Marca 2", ncm: "2222" },
      null
    );

    const kit = await listingService.createListing(
      "user-1",
      {
        title: "Kit Verão Camiseta + Boné",
        salePrice: 89.9,
        stockQuantity: 8,
        ownProducts: [
          { productId: p1.id, quantity: 1 },
          { productId: p2.id, quantity: 2 },
        ],
        dropshippingProductIds: [],
        brand: "Marca do Kit",
        ncm: "61091000",
        weightKg: 0.45,
      },
      null
    );

    expect(kit.isSingleProduct).toBe(false);
    expect(kit.inheritedFromProductId).toBeNull();
    expect(kit.ownProductIds).toEqual([p1.id, p2.id]);
    expect(kit.brand).toBe("Marca do Kit");
    // (20 + 2)*1 + (12 + 1)*2 = 22 + 26 = 48
    expect(kit.totalProductCost).toBe(48);
  });

  it("rejeita dropshippingProductIds nesta entrega enquanto módulo 004 não existe e dispara hook ao marcar READY_FOR_INTEGRATION", async () => {
    const { repo, productService } = createListingTestContext();
    const audit = new ManagementAuditService(repo);
    const hook = { onListingReadyForIntegration: vi.fn(async () => undefined) };
    const listingService = new ListingService(repo, audit, hook);

    const prod = await productService.createProduct(
      "user-1",
      { internalSku: "S1", title: "Item S1", costPrice: 10 },
      null
    );

    await expect(
      listingService.createListing(
        "user-1",
        {
          title: "Com Dropshipping",
          salePrice: 50,
          stockQuantity: 1,
          ownProducts: [{ productId: prod.id, quantity: 1 }],
          dropshippingProductIds: ["11111111-1111-4111-8111-111111111111"],
        },
        null
      )
    ).rejects.toThrow(/Dropshipping/i);

    const created = await listingService.createListing(
      "user-1",
      {
        title: "Anúncio Pronto",
        salePrice: 49.9,
        stockQuantity: 5,
        ownProducts: [{ productId: prod.id, quantity: 1 }],
      },
      null
    );

    const ready = await listingService.setReadyStatus(
      created.id,
      "user-1",
      { status: "READY_FOR_INTEGRATION" },
      null
    );

    expect(ready.status).toBe("READY_FOR_INTEGRATION");
    expect(hook.onListingReadyForIntegration).toHaveBeenCalledTimes(1);
  });
});
