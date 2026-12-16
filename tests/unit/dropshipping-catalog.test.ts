import { describe, expect, it } from "vitest";
import { DropshippingAuditService } from "@/modules/dropshipping/audit.service";
import { DropshippingCatalogService } from "@/modules/dropshipping/catalog.service";
import type { UpsertSupplierProductInput } from "@/modules/dropshipping/types";
import { InMemoryDropshippingRepository } from "../helpers/in-memory-dropshipping-repository";

function makeSampleCatalogItem(
  idx: number,
  overrides: Partial<UpsertSupplierProductInput> = {}
): UpsertSupplierProductInput {
  const num = String(idx).padStart(3, "0");
  return {
    supplierName: "Fabricante Alfa",
    supplierSku: `FAB-${num}`,
    title: `Produto Catálogo ${num}`,
    description: `Descrição completa do item ${num}`,
    mainImageUrl: `https://blob.vercel-storage.com/dropshipping/catalog/p-${num}.webp`,
    imageUrls: [
      `https://blob.vercel-storage.com/dropshipping/catalog/p-${num}.webp`,
    ],
    baseCostPrice: 25 + idx,
    brand: "Marca Alfa",
    ncm: "39241000",
    weightKg: 0.4,
    heightCm: 10,
    widthCm: 15,
    lengthCm: 20,
    hasVariants: idx === 1,
    variationAttributes:
      idx === 1 ? [{ name: "Cor", values: ["Preto", "Branco"] }] : [],
    stockQuantity: idx === 1 ? 12 : 10,
    trackQuantity: true,
    active: true,
    variants:
      idx === 1
        ? [
            {
              variantName: "Preto",
              variantSku: `FAB-${num}-PRT`,
              attributes: { Cor: "Preto" },
              costPrice: 26,
              trackQuantity: true,
              quantity: 12,
              availabilityStatus: "IN_STOCK",
            },
            {
              variantName: "Branco",
              variantSku: `FAB-${num}-BRC`,
              attributes: { Cor: "Branco" },
              costPrice: 26,
              trackQuantity: true,
              quantity: 0,
              availabilityStatus: "OUT_OF_STOCK",
            },
          ]
        : [],
    ...overrides,
  };
}

describe("DropshippingCatalogService — Catálogo, Meus Anúncios, paginação e variações (RF-01 a RF-06)", () => {
  it("lista catálogo com busca por título ou SKU de variação e exibe Esgotado para saldo 0", async () => {
    const repo = new InMemoryDropshippingRepository();
    await repo.upsertCatalogProducts([
      makeSampleCatalogItem(1),
      makeSampleCatalogItem(2, { title: "Luminária LED Mesa" }),
    ]);

    const service = new DropshippingCatalogService(
      repo,
      new DropshippingAuditService(repo),
      { autoSeed: false }
    );

    const byVarSku = await service.listCatalog("user-1", {
      q: "FAB-001-BRC",
      page: 1,
      pageSize: 10,
    });
    expect(byVarSku.items).toHaveLength(1);
    const prod = byVarSku.items[0];
    expect(prod.variants).toHaveLength(2);
    expect(prod.variants[0].stockDisplay).toBe("12");
    expect(prod.variants[0].inStock).toBe(true);
    expect(prod.variants[1].stockDisplay).toBe("Esgotado");
    expect(prod.variants[1].inStock).toBe(false);
    expect(prod.isSavedInMyListings).toBe(false);
  });

  it("isola Meus Anúncios por usuário, pagina em 10/página e ajusta página ao remover último item da página 2", async () => {
    const repo = new InMemoryDropshippingRepository();
    const seeds = Array.from({ length: 11 }, (_, i) =>
      makeSampleCatalogItem(i + 1)
    );
    await repo.upsertCatalogProducts(seeds);

    const service = new DropshippingCatalogService(
      repo,
      new DropshippingAuditService(repo),
      { autoSeed: false }
    );

    const catalog = await service.listCatalog("user-1", {
      page: 1,
      pageSize: 25,
    });
    for (const item of catalog.items) {
      await service.addToMyListings("user-1", { supplierProductId: item.id }, null);
    }

    // Outro usuário não vê itens do user-1
    const otherUser = await service.listMyListings("user-2", { page: 1 });
    expect(otherUser.total).toBe(0);
    expect(otherUser.totalAllSaved).toBe(0);

    const page1 = await service.listMyListings("user-1", { page: 1 });
    expect(page1.items).toHaveLength(10);
    expect(page1.total).toBe(11);
    expect(page1.totalPages).toBe(2);

    const page2 = await service.listMyListings("user-1", { page: 2 });
    expect(page2.items).toHaveLength(1);
    const lastItemOnPage2 = page2.items[0];

    await service.removeFromMyListings("user-1", lastItemOnPage2.id, null);

    // Ao pedir página 2 após remover o único item restante da página 2, retorna página 1 ajustada
    const adjusted = await service.listMyListings("user-1", { page: 2 });
    expect(adjusted.page).toBe(1);
    expect(adjusted.total).toBe(10);
    expect(adjusted.items).toHaveLength(10);
  });

  it("retorna detalhes completos do produto ativo com galeria única consolidada e rejeita IDs inválidos ou inativos", async () => {
    const repo = new InMemoryDropshippingRepository();
    await repo.upsertCatalogProducts([
      makeSampleCatalogItem(1, {
        mainImageUrl: "/uploads/dropshipping/samples/tsl-gar-1.png",
        imageUrls: [
          "/uploads/dropshipping/samples/tsl-gar-1.png",
          "/uploads/dropshipping/samples/tsl-gar-2.png",
          "/uploads/dropshipping/samples/tsl-gar-3.png",
        ],
      }),
      makeSampleCatalogItem(2, { active: false }),
    ]);

    const service = new DropshippingCatalogService(
      repo,
      new DropshippingAuditService(repo),
      { autoSeed: false }
    );

    const activeProd = Array.from(repo.products.values()).find(
      (p) => p.supplierSku === "FAB-001"
    )!;
    const inactiveProd = Array.from(repo.products.values()).find(
      (p) => p.supplierSku === "FAB-002"
    )!;

    await service.addToMyListings("user-1", { supplierProductId: activeProd.id }, null);

    const detail = await service.getProductDetail("user-1", activeProd.id);
    expect(detail.title).toBe(activeProd.title);
    expect(detail.description).toContain("Descrição completa");
    expect(detail.imageUrls).toEqual([
      "/uploads/dropshipping/samples/tsl-gar-1.png",
      "/uploads/dropshipping/samples/tsl-gar-2.png",
      "/uploads/dropshipping/samples/tsl-gar-3.png",
    ]);
    expect(detail.isSavedInMyListings).toBe(true);
    expect(detail.variants).toHaveLength(2);
    expect("imageUrl" in detail.variants[0]).toBe(false);

    // Outro usuário vê o produto, mas com isSavedInMyListings = false
    const otherDetail = await service.getProductDetail("user-2", activeProd.id);
    expect(otherDetail.isSavedInMyListings).toBe(false);

    await expect(
      service.getProductDetail("user-1", inactiveProd.id)
    ).rejects.toThrow(/não encontrado/i);

    await expect(
      service.getProductDetail("user-1", "id-invalido")
    ).rejects.toThrow(/inválido/i);
  });
});
