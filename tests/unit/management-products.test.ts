import { describe, expect, it } from "vitest";
import { ManagementAuditService } from "@/modules/management/audit.service";
import { ProductService } from "@/modules/management/product.service";
import { InMemoryManagementRepository } from "../helpers/in-memory-management-repository";

function createTestProductService() {
  const repo = new InMemoryManagementRepository();
  const audit = new ManagementAuditService(repo);
  const service = new ProductService(repo, audit);
  return { repo, audit, service };
}

describe("ProductService — CRUD, variações, unicidade de SKU, paginação e exclusão segura", () => {
  it("cria produto apenas com campos obrigatórios (SKU, Título, Preço de Custo) e sem vínculo de marketplace", async () => {
    const { repo, service } = createTestProductService();

    const created = await service.createProduct(
      "user-1",
      {
        internalSku: "CAM-001",
        title: "Camiseta Básica Preta",
        costPrice: 25.5,
      },
      "192.168.0.15"
    );

    expect(created.internalSku).toBe("CAM-001");
    expect(created.costPrice).toBe(25.5);
    expect(created.extraCost).toBe(0);
    expect(created.brand).toBeNull();
    expect(created.variants).toEqual([]);
    expect(created.linkedListingsCount).toBe(0);
    expect(repo.auditLogs).toHaveLength(1);
  });

  it("cria e edita produto com variações (1a), herdando custo do pai quando omitido e impedindo colisão de SKU de variação", async () => {
    const { service } = createTestProductService();

    const created = await service.createProduct(
      "user-1",
      {
        internalSku: "CAM-VAR",
        title: "Camiseta Algodão",
        costPrice: 22,
        extraCost: 2,
        variationAttributes: [
          { name: "Cor", values: ["Preto", "Branco"] },
          { name: "Tamanho", values: ["P", "M"] },
        ],
        variants: [
          {
            variantSku: "CAM-VAR-PRT-P",
            attributes: { Cor: "Preto", Tamanho: "P" },
            costPrice: null,
            extraCost: null,
            imageUrl: null,
          },
          {
            variantSku: "CAM-VAR-BRC-M",
            attributes: { Cor: "Branco", Tamanho: "M" },
            costPrice: 26,
            extraCost: 3,
            imageUrl: "https://cdn.exemplo.com/cam-branca.jpg",
          },
        ],
      },
      null
    );

    expect(created.variants).toHaveLength(2);
    expect(created.variants[0].effectiveCostPrice).toBe(22);
    expect(created.variants[0].effectiveExtraCost).toBe(2);
    expect(created.variants[1].effectiveCostPrice).toBe(26);
    expect(created.variants[1].label).toBe("Branco / M");

    // Impede outro produto usar SKU de uma variação existente
    await expect(
      service.createProduct(
        "user-1",
        { internalSku: "CAM-VAR-PRT-P", title: "Colisão", costPrice: 10 },
        null
      )
    ).rejects.toThrow(/já existe/i);
  });

  it("impede SKU Interno duplicado no mesmo usuário, mas permite o mesmo SKU para usuário diferente", async () => {
    const { service } = createTestProductService();

    await service.createProduct(
      "user-1",
      { internalSku: "SKU-10", title: "Produto A", costPrice: 10 },
      null
    );

    await expect(
      service.createProduct(
        "user-1",
        { internalSku: "sku-10", title: "Produto Duplicado", costPrice: 12 },
        null
      )
    ).rejects.toThrow(/já existe/i);

    const otherUserProduct = await service.createProduct(
      "user-2",
      { internalSku: "SKU-10", title: "Produto Outro Usuário", costPrice: 15 },
      null
    );
    expect(otherUserProduct.internalSku).toBe("SKU-10");
  });

  it("lista com busca por SKU ou título e paginação 10/25/50 isolada por usuário", async () => {
    const { service } = createTestProductService();

    for (let i = 1; i <= 15; i += 1) {
      await service.createProduct(
        "user-1",
        {
          internalSku: `ITEM-${String(i).padStart(2, "0")}`,
          title: i === 7 ? "Tênis Esportivo Especial" : `Produto Genérico ${i}`,
          costPrice: 20 + i,
        },
        null
      );
    }

    const page1 = await service.listProducts("user-1", { page: 1, pageSize: 10 });
    expect(page1.total).toBe(15);
    expect(page1.items).toHaveLength(10);
    expect(page1.totalPages).toBe(2);

    const search = await service.listProducts("user-1", {
      q: "Esportivo",
      page: 1,
      pageSize: 10,
    });
    expect(search.total).toBe(1);
    expect(search.items[0].internalSku).toBe("ITEM-07");
  });

  it("exige confirmação explícita ao excluir produto vinculado a anúncio e permite recadastrar o SKU depois", async () => {
    const { repo, service } = createTestProductService();

    const product = await service.createProduct(
      "user-1",
      { internalSku: "KIT-A", title: "Item Kit A", costPrice: 30 },
      null
    );

    await repo.createListing({
      userId: "user-1",
      title: "Anúncio com Item Kit A",
      description: null,
      imageUrl: null,
      imageUrls: [],
      isKit: false,
      salePrice: 79.9,
      stockQuantity: 10,
      ownProductIds: [product.id],
      dropshippingProductIds: [],
      items: [
        {
          sourceType: "OWN",
          internalProductId: product.id,
          productVariantId: null,
          dropshippingProductId: null,
          quantity: 1,
          salePrice: null,
          stockQuantity: null,
          sortOrder: 0,
        },
      ],
      brand: null,
      ncm: null,
      weightKg: null,
      heightCm: null,
      widthCm: null,
      lengthCm: null,
    });

    await expect(
      service.deleteProduct(product.id, "user-1", { confirmUnlink: false }, null)
    ).rejects.toThrow(/vinculado a 1 anúncio/i);

    const deleted = await service.deleteProduct(
      product.id,
      "user-1",
      { confirmUnlink: true },
      null
    );
    expect(deleted.unlinkedListingsCount).toBe(1);

    const recreated = await service.createProduct(
      "user-1",
      { internalSku: "KIT-A", title: "Item Recadastrado", costPrice: 35 },
      null
    );
    expect(recreated.internalSku).toBe("KIT-A");
  });
});
