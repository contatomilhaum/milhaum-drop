import { describe, expect, it } from "vitest";
import { AdminDropshippingService } from "@/modules/admin/dropshipping.service";
import { InMemoryAdminDropshippingRepository } from "../helpers/in-memory-admin-dropshipping-repository";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("AdminDropshippingService", () => {
  it("cria produto com variações, bloqueia SKU duplicado (case-insensitive) e lista com filtros", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingService(repo);

    const created = await service.createProduct({
      actorUserId: ADMIN_ID,
      ipAnonymized: "127.0.0.x",
      rawInput: {
        supplierName: "Fábrica Alpha",
        supplierSku: "DRP-001",
        title: "Garrafa Térmica",
        description: "Descrição completa",
        imageUrls: ["/uploads/dropshipping/sample.png"],
        baseCostPrice: 45.9,
        brand: "Alpha",
        hasVariants: true,
        stockQuantity: 0,
        trackQuantity: true,
        active: true,
        variants: [
          {
            variantName: "Preto",
            variantSku: "DRP-001-PRT",
            attributes: { Cor: "Preto" },
            costPrice: 45.9,
            trackQuantity: true,
            quantity: 10,
            availabilityStatus: "IN_STOCK",
          },
        ],
      },
    });

    expect(created.variants).toHaveLength(1);
    expect(created.inStock).toBe(true);
    expect(repo.auditLogs).toHaveLength(1);

    await expect(
      service.createProduct({
        actorUserId: ADMIN_ID,
        ipAnonymized: null,
        rawInput: {
          supplierName: "Outra",
          supplierSku: "drp-001",
          title: "Duplicado",
          imageUrls: [],
          baseCostPrice: 10,
          hasVariants: false,
          stockQuantity: 1,
          trackQuantity: true,
          active: true,
          variants: [],
        },
      })
    ).rejects.toMatchObject({ status: 409, code: "SKU_ALREADY_EXISTS" });

    const page = await service.listProducts({
      q: "DRP-001-PRT",
      status: "ACTIVE",
      availability: "IN_STOCK",
    });
    expect(page.total).toBe(1);
  });

  it("preserva IDs de variações na edição e bloqueia remoção de variação com pedido vinculado", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingService(repo);

    const created = await service.createProduct({
      actorUserId: ADMIN_ID,
      ipAnonymized: null,
      rawInput: {
        supplierName: "Alpha",
        supplierSku: "DRP-VAR-1",
        title: "Camiseta",
        imageUrls: [],
        baseCostPrice: 20,
        hasVariants: true,
        stockQuantity: 0,
        trackQuantity: true,
        active: true,
        variants: [
          {
            variantName: "Azul",
            variantSku: "DRP-VAR-1-AZ",
            attributes: { Cor: "Azul" },
            costPrice: 20,
            trackQuantity: true,
            quantity: 5,
            availabilityStatus: "IN_STOCK",
          },
        ],
      },
    });

    const originalVariantId = created.variants[0].id;
    repo.products[0].variants[0].supplierOrdersCount = 2;

    const updated = await service.updateProduct({
      actorUserId: ADMIN_ID,
      rawId: created.id,
      ipAnonymized: null,
      rawInput: {
        supplierName: "Alpha",
        supplierSku: "DRP-VAR-1",
        title: "Camiseta Premium",
        imageUrls: [],
        baseCostPrice: 25,
        hasVariants: true,
        stockQuantity: 0,
        trackQuantity: true,
        active: true,
        variants: [
          {
            id: originalVariantId,
            variantName: "Azul Royal",
            variantSku: "DRP-VAR-1-AZ",
            attributes: { Cor: "Azul" },
            costPrice: 25,
            trackQuantity: true,
            quantity: 8,
            availabilityStatus: "IN_STOCK",
          },
        ],
      },
    });

    expect(updated.variants[0].id).toBe(originalVariantId);
    expect(updated.title).toBe("Camiseta Premium");

    await expect(
      service.updateProduct({
        actorUserId: ADMIN_ID,
        rawId: created.id,
        ipAnonymized: null,
        rawInput: {
          supplierName: "Alpha",
          supplierSku: "DRP-VAR-1",
          title: "Camiseta Premium",
          imageUrls: [],
          baseCostPrice: 25,
          hasVariants: false,
          stockQuantity: 10,
          trackQuantity: true,
          active: true,
          variants: [],
        },
      })
    ).rejects.toMatchObject({ status: 409, code: "VARIANT_HAS_ORDERS" });
  });

  it("bloqueia exclusão física se houver pedido, anúncio ou favorito vinculado e permite quando 0/0/0", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingService(repo);

    const created = await service.createProduct({
      actorUserId: ADMIN_ID,
      ipAnonymized: null,
      rawInput: {
        supplierName: "Alpha",
        supplierSku: "DRP-DEL-1",
        title: "Produto Exclusão",
        imageUrls: [],
        baseCostPrice: 15,
        hasVariants: false,
        stockQuantity: 3,
        trackQuantity: true,
        active: true,
        variants: [],
      },
    });

    repo.products[0].counts = {
      supplierOrders: 0,
      listingItems: 1,
      savedFavorites: 2,
    };

    await expect(
      service.deleteProduct({
        actorUserId: ADMIN_ID,
        rawId: created.id,
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 409, code: "PRODUCT_HAS_LINKS" });

    repo.products[0].counts = {
      supplierOrders: 0,
      listingItems: 0,
      savedFavorites: 0,
    };

    const deleted = await service.deleteProduct({
      actorUserId: ADMIN_ID,
      rawId: created.id,
      ipAnonymized: null,
    });
    expect(deleted.deleted).toBe(true);
    expect(repo.products).toHaveLength(0);
  });

  it("rejeita mais de 8 imagens na galeria unificada", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminDropshippingService(repo);
    const urls = Array.from(
      { length: 9 },
      (_, i) => `/uploads/dropshipping/img-${i}.png`
    );

    await expect(
      service.createProduct({
        actorUserId: ADMIN_ID,
        ipAnonymized: null,
        rawInput: {
          supplierName: "Alpha",
          supplierSku: "DRP-IMG-9",
          title: "Excesso Imagens",
          imageUrls: urls,
          baseCostPrice: 10,
          hasVariants: false,
          stockQuantity: 1,
          trackQuantity: true,
          active: true,
          variants: [],
        },
      })
    ).rejects.toThrow(/8/);
  });
});
