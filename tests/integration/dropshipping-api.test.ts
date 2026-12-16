import { describe, expect, it } from "vitest";
import { toErrorResponse } from "@/lib/http/error-response";
import { DropshippingAuditService } from "@/modules/dropshipping/audit.service";
import { DropshippingCatalogService } from "@/modules/dropshipping/catalog.service";
import { ManagementAuditService } from "@/modules/management/audit.service";
import {
  ListingService,
  NoopListingPublicationHook,
} from "@/modules/management/listing.service";
import { InMemoryDropshippingRepository } from "../helpers/in-memory-dropshipping-repository";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

describe("Integração Dropshipping <-> Gerenciamento Anúncios e remoção segura (RN-01, RN-03, RN-06)", () => {
  it("adiciona item em Meus Anúncios, cria Anúncio via dropshippingProducts e preserva Anúncio ao remover de Meus Anúncios", async () => {
    const dropRepo = new InMemoryDropshippingRepository();
    const mgmtRepo = new InMemoryManagementRepository();

    await dropRepo.upsertCatalogProducts([
      {
        supplierName: "Fornecedor Norte",
        supplierSku: "NRT-01",
        title: "Fone Bluetooth Sport",
        description: "Fone resistente à água IPX5.",
        mainImageUrl:
          "https://blob.vercel-storage.com/dropshipping/catalog/fone.webp",
        imageUrls: [
          "https://blob.vercel-storage.com/dropshipping/catalog/fone.webp",
        ],
        baseCostPrice: 39.5,
        brand: "NorteAudio",
        ncm: "85183000",
        weightKg: 0.15,
        heightCm: 5,
        widthCm: 10,
        lengthCm: 12,
        hasVariants: false,
        variationAttributes: [],
        stockQuantity: 40,
        trackQuantity: true,
        active: true,
        variants: [],
      },
    ]);

    const dropService = new DropshippingCatalogService(
      dropRepo,
      new DropshippingAuditService(dropRepo),
      { autoSeed: false }
    );
    const listingService = new ListingService(
      mgmtRepo,
      new ManagementAuditService(mgmtRepo),
      new NoopListingPublicationHook(),
      dropRepo
    );

    const catalog = await dropService.listCatalog("user-1", {
      page: 1,
      pageSize: 10,
    });
    const product = catalog.items[0];

    await dropService.addToMyListings(
      "user-1",
      { supplierProductId: product.id },
      "192.168.0.10"
    );

    const detailSaved = await dropService.getProductDetail("user-1", product.id);
    expect(detailSaved.isSavedInMyListings).toBe(true);
    expect(detailSaved.imageUrls).toEqual([
      "https://blob.vercel-storage.com/dropshipping/catalog/fone.webp",
    ]);

    const createdListing = await listingService.createListing(
      "user-1",
      {
        title: product.title,
        salePrice: 99.9,
        stockQuantity: 25,
        dropshippingProducts: [{ productId: product.id, quantity: 1 }],
      },
      null
    );

    expect(createdListing.dropshippingProductIds).toEqual([product.id]);
    expect(createdListing.totalProductCost).toBe(39.5);
    expect(createdListing.status).toBe("NOT_CONNECTED");

    // Remove de Meus Favoritos
    await dropService.removeFromMyListings("user-1", product.id, null);

    const detailAfterRemove = await dropService.getProductDetail(
      "user-1",
      product.id
    );
    expect(detailAfterRemove.isSavedInMyListings).toBe(false);

    // O anúncio em Gerenciamento > Anúncios permanece intacto (RN-06)
    const listings = await listingService.listListings("user-1", {
      page: 1,
      pageSize: 10,
    });
    expect(listings.items).toHaveLength(1);
    expect(listings.items[0].dropshippingProductIds).toEqual([product.id]);

    // Tentar remover de novo ou outro usuário remover retorna 404
    try {
      await dropService.removeFromMyListings("user-1", product.id, null);
      expect.fail("Deveria retornar 404");
    } catch (err) {
      expect(toErrorResponse(err).status).toBe(404);
    }
  });
});
