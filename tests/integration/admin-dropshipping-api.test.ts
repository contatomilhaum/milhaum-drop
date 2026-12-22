import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/http/error-response";
import { AdminDropshippingImportService } from "@/modules/admin/dropshipping-import.service";
import { AdminDropshippingService } from "@/modules/admin/dropshipping.service";
import { AdminSupplierPixService } from "@/modules/admin/supplier-pix.service";
import { InMemoryAdminDropshippingRepository } from "../helpers/in-memory-admin-dropshipping-repository";

const mockRequireAdmin = vi.fn();
let repo: InMemoryAdminDropshippingRepository;
let dropshippingService: AdminDropshippingService;
let dropshippingImportService: AdminDropshippingImportService;
let supplierPixService: AdminSupplierPixService;

vi.mock("@/lib/auth/require-admin", () => ({
  requireAdminApiSession: (...args: unknown[]) => mockRequireAdmin(...args),
}));

vi.mock("@/modules/admin", async () => {
  const actual = await vi.importActual<typeof import("@/modules/admin")>(
    "@/modules/admin"
  );
  return {
    ...actual,
    createAdminModule: () => ({
      dropshippingService,
      dropshippingImportService,
      supplierPixService,
    }),
  };
});

import {
  GET as listProducts,
  POST as createProduct,
} from "@/app/api/admin/dropshipping/products/route";
import {
  DELETE as deleteProduct,
  GET as getProduct,
} from "@/app/api/admin/dropshipping/products/[id]/route";
import {
  GET as listSuppliers,
  POST as createSupplier,
} from "@/app/api/admin/dropshipping/suppliers/route";
import { POST as confirmImport } from "@/app/api/admin/dropshipping/import/confirm/route";

describe("Integração API /api/admin/dropshipping/**", () => {
  beforeEach(() => {
    repo = new InMemoryAdminDropshippingRepository();
    dropshippingService = new AdminDropshippingService(repo);
    dropshippingImportService = new AdminDropshippingImportService(repo);
    supplierPixService = new AdminSupplierPixService(repo);
    mockRequireAdmin.mockReset();
  });

  it("retorna 403 quando usuário não é ADMIN", async () => {
    mockRequireAdmin.mockRejectedValueOnce(
      new AppError({
        status: 403,
        code: "FORBIDDEN",
        message: "Acesso restrito a administradores.",
      })
    );
    const res = await listProducts(
      new NextRequest("http://localhost/api/admin/dropshipping/products")
    );
    expect(res.status).toBe(403);
  });

  it("executa CRUD de fornecedores PIX, catálogo, bloqueio 409 de exclusão e importação", async () => {
    mockRequireAdmin.mockResolvedValue({
      user: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", role: "ADMIN" },
      ipAnonymized: "127.0.0.x",
    });

    const supRes = await createSupplier(
      new NextRequest("http://localhost/api/admin/dropshipping/suppliers", {
        method: "POST",
        body: JSON.stringify({
          brandName: "Marca Beta",
          pixKey: "pix@beta.com.br",
          merchantName: "BETA LTDA",
          merchantCity: "SAO PAULO",
        }),
      })
    );
    expect(supRes.status).toBe(201);

    const supList = await listSuppliers(
      new NextRequest("http://localhost/api/admin/dropshipping/suppliers")
    );
    expect((await supList.json()).items).toHaveLength(1);

    const createRes = await createProduct(
      new NextRequest("http://localhost/api/admin/dropshipping/products", {
        method: "POST",
        body: JSON.stringify({
          supplierName: "Marca Beta",
          supplierSku: "BETA-001",
          title: "Produto Beta",
          imageUrls: [],
          baseCostPrice: 30,
          hasVariants: false,
          stockQuantity: 10,
          trackQuantity: true,
          active: true,
          variants: [],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    const detailRes = await getProduct(
      new NextRequest(
        `http://localhost/api/admin/dropshipping/products/${created.id}`
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(detailRes.status).toBe(200);

    // Simula vínculo de favorito e confirma bloqueio 409
    repo.products[0].counts.savedFavorites = 1;
    const blockedDel = await deleteProduct(
      new NextRequest(
        `http://localhost/api/admin/dropshipping/products/${created.id}`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(blockedDel.status).toBe(409);

    const importRes = await confirmImport(
      new NextRequest(
        "http://localhost/api/admin/dropshipping/import/confirm",
        {
          method: "POST",
          body: JSON.stringify({
            parsedProducts: [
              {
                supplierSku: "IMP-900",
                supplierName: "Marca Beta",
                brand: "Marca Beta",
                title: "Importado 900",
                description: null,
                baseCostPrice: 55,
                trackQuantity: true,
                stockQuantity: 8,
                active: true,
                ncm: null,
                weightKg: null,
                heightCm: null,
                widthCm: null,
                lengthCm: null,
                imageUrls: [],
                variants: [],
              },
            ],
          }),
        }
      )
    );
    expect(importRes.status).toBe(200);
    expect((await importRes.json()).createdProducts).toBe(1);
  });
});
