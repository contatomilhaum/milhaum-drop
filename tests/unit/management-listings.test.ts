import { describe, expect, it, vi } from "vitest";
import { ManagementAuditService } from "@/modules/management/audit.service";
import {
  ListingService,
  NoopListingPublicationHook,
} from "@/modules/management/listing.service";
import { ProductService } from "@/modules/management/product.service";
import { InMemoryDropshippingRepository } from "../helpers/in-memory-dropshipping-repository";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

function createListingTestContext() {
  const repo = new InMemoryManagementRepository();
  const dropshippingRepo = new InMemoryDropshippingRepository();
  const audit = new ManagementAuditService(repo);
  const hook = new NoopListingPublicationHook();
  const productService = new ProductService(repo, audit);
  const listingService = new ListingService(
    repo,
    audit,
    hook,
    dropshippingRepo
  );
  return { repo, dropshippingRepo, productService, listingService, hook };
}

describe("ListingService — galeria 8 imagens (4b), variações 2a e kit com mesmo produto em variações diferentes", () => {
  it("herda características de embalagem/marca do único produto, suporta até 8 imagens sem herdar imagem do produto (4b)", async () => {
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
        imageUrl: "https://cdn.exemplo.com/produto-tenis.jpg",
      },
      null
    );

    const gallery = [
      "https://cdn.exemplo.com/anuncio-1.jpg",
      "https://cdn.exemplo.com/anuncio-2.jpg",
      "https://cdn.exemplo.com/anuncio-3.jpg",
      "https://cdn.exemplo.com/anuncio-4.jpg",
      "https://cdn.exemplo.com/anuncio-5.jpg",
      "https://cdn.exemplo.com/anuncio-6.jpg",
      "https://cdn.exemplo.com/anuncio-7.jpg",
      "https://cdn.exemplo.com/anuncio-8.jpg",
    ];

    const listing = await listingService.createListing(
      "user-1",
      {
        title: "Tênis Running Promoção",
        salePrice: 199.9,
        stockQuantity: 15,
        imageUrls: gallery,
        ownProducts: [{ productId: prod.id, quantity: 1 }],
        dropshippingProductIds: [],
      },
      null
    );

    expect(listing.isSingleProduct).toBe(true);
    expect(listing.imageUrls).toEqual(gallery);
    expect(listing.imageUrl).toBe(gallery[0]);
    expect(listing.brand).toBe("Nike");
    expect(listing.heightCm).toBe(12);
    expect(listing.totalProductCost).toBe(85);

    // Sem imageUrls informadas no anúncio -> NÃO herda imagem do produto (4b)
    const listingNoImage = await listingService.createListing(
      "user-1",
      {
        title: "Sem Imagem Própria",
        salePrice: 150,
        stockQuantity: 5,
        ownProducts: [{ productId: prod.id, quantity: 1 }],
      },
      null
    );
    expect(listingNoImage.imageUrls).toEqual([]);
    expect(listingNoImage.imageUrl).toBeNull();

    // Rejeita mais que 8 imagens
    await expect(
      listingService.createListing(
        "user-1",
        {
          title: "Excesso Imagens",
          salePrice: 150,
          stockQuantity: 5,
          imageUrls: [...gallery, "https://cdn.exemplo.com/anuncio-9.jpg"],
          ownProducts: [{ productId: prod.id, quantity: 1 }],
        },
        null
      )
    ).rejects.toThrow(/8 imagens/i);
  });

  it("permite anúncio unitário de produto com variações selecionadas e preço/estoque por variação (2a)", async () => {
    const { productService, listingService } = createListingTestContext();

    const prod = await productService.createProduct(
      "user-1",
      {
        internalSku: "CAM-01",
        title: "Camiseta Premium",
        costPrice: 20,
        brand: "Milhaum",
        ncm: "61091000",
        variationAttributes: [{ name: "Cor", values: ["Preta", "Branca", "Azul"] }],
        variants: [
          { variantSku: "CAM-01-P", attributes: { Cor: "Preta" }, costPrice: null, extraCost: null, imageUrl: null },
          { variantSku: "CAM-01-B", attributes: { Cor: "Branca" }, costPrice: 24, extraCost: null, imageUrl: null },
          { variantSku: "CAM-01-A", attributes: { Cor: "Azul" }, costPrice: null, extraCost: null, imageUrl: null },
        ],
      },
      null
    );

    const listing = await listingService.createListing(
      "user-1",
      {
        title: "Camiseta Premium Várias Cores",
        isKit: false,
        ownProducts: [
          { productId: prod.id, productVariantId: prod.variants[0].id, quantity: 1, salePrice: 59.9, stockQuantity: 10 },
          { productId: prod.id, productVariantId: prod.variants[1].id, quantity: 1, salePrice: 64.9, stockQuantity: 5 },
        ],
      },
      null
    );

    expect(listing.isKit).toBe(false);
    expect(listing.isSingleProduct).toBe(true);
    expect(listing.brand).toBe("Milhaum");
    expect(listing.salePrice).toBe(59.9);
    expect(listing.stockQuantity).toBe(15);
    expect(listing.linkedProducts).toHaveLength(2);
    expect(listing.linkedProducts[1].salePrice).toBe(64.9);
  });

  it("permite montar Kit com o MESMO produto em 3 variações diferentes somando os custos e liberando atributos do kit", async () => {
    const { productService, listingService } = createListingTestContext();

    const prod = await productService.createProduct(
      "user-1",
      {
        internalSku: "CAM-KIT",
        title: "Camiseta Básica",
        costPrice: 18,
        extraCost: 2,
        brand: "Marca Única",
        ncm: "61091000",
        variationAttributes: [{ name: "Cor", values: ["Preta", "Branca", "Azul"] }],
        variants: [
          { variantSku: "CAM-KIT-P", attributes: { Cor: "Preta" }, costPrice: null, extraCost: null, imageUrl: null },
          { variantSku: "CAM-KIT-B", attributes: { Cor: "Branca" }, costPrice: 20, extraCost: 2, imageUrl: null },
          { variantSku: "CAM-KIT-A", attributes: { Cor: "Azul" }, costPrice: null, extraCost: null, imageUrl: null },
        ],
      },
      null
    );

    const kit = await listingService.createListing(
      "user-1",
      {
        title: "Kit 3 Camisetas (Preta + Branca + Azul)",
        isKit: true,
        salePrice: 149.9,
        stockQuantity: 12,
        ownProducts: [
          { productId: prod.id, productVariantId: prod.variants[0].id, quantity: 1 },
          { productId: prod.id, productVariantId: prod.variants[1].id, quantity: 1 },
          { productId: prod.id, productVariantId: prod.variants[2].id, quantity: 1 },
        ],
        brand: "Marca Kit 3",
        ncm: "61091000",
        weightKg: 0.75,
        heightCm: 10,
        widthCm: 25,
        lengthCm: 35,
      },
      null
    );

    expect(kit.isKit).toBe(true);
    expect(kit.isSingleProduct).toBe(false);
    expect(kit.linkedProducts).toHaveLength(3);
    // (18+2) + (20+2) + (18+2) = 62
    expect(kit.totalProductCost).toBe(62);
    expect(kit.brand).toBe("Marca Kit 3");
    expect(kit.heightCm).toBe(10);
  });

  it("cria anúncio como NOT_CONNECTED e dispara hook ao marcar CONNECTED", async () => {
    const { repo, productService } = createListingTestContext();
    const audit = new ManagementAuditService(repo);
    const hook = { onListingReadyForIntegration: vi.fn(async () => undefined) };
    const listingService = new ListingService(repo, audit, hook);

    const prod = await productService.createProduct(
      "user-1",
      { internalSku: "S1", title: "Item S1", costPrice: 10 },
      null
    );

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

    expect(created.status).toBe("NOT_CONNECTED");

    const connected = await listingService.setConnectionStatus(
      created.id,
      "user-1",
      { status: "CONNECTED" },
      null
    );

    expect(connected.status).toBe("CONNECTED");
    expect(hook.onListingReadyForIntegration).toHaveBeenCalledTimes(1);
  });

  it("habilita seleção de Dropshipping com herança completa 3a (1 produto) e kit misto (OWN + DROPSHIPPING)", async () => {
    const { dropshippingRepo, productService, listingService } =
      createListingTestContext();

    await dropshippingRepo.upsertCatalogProducts([
      {
        supplierName: "Fábrica Sul",
        supplierSku: "DROP-100",
        title: "Mochila Executiva Impermeável",
        description: "Mochila com compartimento notebook 15.6 polegadas.",
        mainImageUrl:
          "https://blob.vercel-storage.com/dropshipping/catalog/mochila.webp",
        imageUrls: [
          "https://blob.vercel-storage.com/dropshipping/catalog/mochila.webp",
        ],
        baseCostPrice: 68,
        brand: "SulTech",
        ncm: "42029200",
        weightKg: 0.9,
        heightCm: 45,
        widthCm: 32,
        lengthCm: 16,
        hasVariants: true,
        variationAttributes: [{ name: "Cor", values: ["Preta", "Cinza"] }],
        stockQuantity: 20,
        trackQuantity: true,
        active: true,
        variants: [
          {
            variantName: "Preta",
            variantSku: "DROP-100-PRT",
            attributes: { Cor: "Preta" },
            costPrice: 68,
            trackQuantity: true,
            quantity: 12,
            availabilityStatus: "IN_STOCK",
            imageUrl: null,
          },
          {
            variantName: "Cinza",
            variantSku: "DROP-100-CNZ",
            attributes: { Cor: "Cinza" },
            costPrice: 72,
            trackQuantity: true,
            quantity: 8,
            availabilityStatus: "IN_STOCK",
            imageUrl: null,
          },
        ],
      },
    ]);

    const dropProd = Array.from(dropshippingRepo.products.values())[0];

    // Anúncio unitário somente de Dropshipping herda marca, NCM, peso, dimensões e descrição (3a), mantendo galeria própria
    const singleDropListing = await listingService.createListing(
      "user-1",
      {
        title: "Mochila Executiva Impermeável",
        imageUrls: [
          "https://blob.vercel-storage.com/products/u1/capa-custom.webp",
        ],
        isKit: false,
        dropshippingProducts: [
          {
            productId: dropProd.id,
            supplierVariantId: dropProd.variants[0].id,
            quantity: 1,
            salePrice: 149.9,
            stockQuantity: 10,
          },
          {
            productId: dropProd.id,
            supplierVariantId: dropProd.variants[1].id,
            quantity: 1,
            salePrice: 159.9,
            stockQuantity: 6,
          },
        ],
      },
      null
    );

    expect(singleDropListing.isSingleProduct).toBe(true);
    expect(singleDropListing.dropshippingProductIds).toEqual([dropProd.id]);
    expect(singleDropListing.ownProductIds).toEqual([]);
    expect(singleDropListing.brand).toBe("SulTech");
    expect(singleDropListing.ncm).toBe("42029200");
    expect(singleDropListing.heightCm).toBe(45);
    expect(singleDropListing.description).toContain("notebook 15.6");
    expect(singleDropListing.salePrice).toBe(149.9);
    expect(singleDropListing.stockQuantity).toBe(16);
    expect(singleDropListing.linkedProducts).toHaveLength(2);
    expect(singleDropListing.linkedProducts[0].sourceType).toBe("DROPSHIPPING");

    // Kit misto: produto próprio + produto de dropshipping
    const ownProd = await productService.createProduct(
      "user-1",
      { internalSku: "CABO-01", title: "Cabo USB-C", costPrice: 12, extraCost: 1 },
      null
    );

    const mixedKit = await listingService.createListing(
      "user-1",
      {
        title: "Kit Mochila + Cabo USB-C",
        isKit: true,
        salePrice: 189.9,
        stockQuantity: 5,
        ownProducts: [{ productId: ownProd.id, quantity: 1 }],
        dropshippingProducts: [
          {
            productId: dropProd.id,
            supplierVariantId: dropProd.variants[0].id,
            quantity: 1,
          },
        ],
        brand: "Kit Milhaum",
      },
      null
    );

    expect(mixedKit.isKit).toBe(true);
    expect(mixedKit.isSingleProduct).toBe(false);
    // (12 + 1) + 68 = 81
    expect(mixedKit.totalProductCost).toBe(81);
    expect(mixedKit.ownProductIds).toEqual([ownProd.id]);
    expect(mixedKit.dropshippingProductIds).toEqual([dropProd.id]);
  });
});
