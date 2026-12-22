import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/http/error-response";
import { AdminSupplierOrdersService } from "@/modules/admin/supplier-orders.service";
import { InMemoryAdminSupplierOrdersRepository } from "../helpers/in-memory-admin-supplier-orders-repository";

const mockRequireAdmin = vi.fn();
let repo: InMemoryAdminSupplierOrdersRepository;
let supplierOrdersService: AdminSupplierOrdersService;

vi.mock("@/lib/auth/require-admin", () => ({
  requireAdminApiSession: (...args: unknown[]) => mockRequireAdmin(...args),
}));

vi.mock("@/modules/admin", async () => {
  const actual = await vi.importActual<typeof import("@/modules/admin")>(
    "@/modules/admin"
  );
  return {
    ...actual,
    createAdminModule: () => ({ supplierOrdersService }),
  };
});

import { GET as listOrders } from "@/app/api/admin/supplier-orders/route";
import { GET as getOrder } from "@/app/api/admin/supplier-orders/[id]/route";
import { PATCH as updateStatus } from "@/app/api/admin/supplier-orders/[id]/status/route";

const ORD_ID = "11111111-1111-4111-8111-111111111111";
const PROD_ID = "22222222-2222-4222-8222-222222222222";

describe("Integração API /api/admin/supplier-orders/**", () => {
  beforeEach(() => {
    repo = new InMemoryAdminSupplierOrdersRepository();
    repo.orders.push({
      id: ORD_ID,
      sellerId: "seller-1",
      sellerName: "Ana",
      sellerEmail: "ana@loja.com",
      externalOrderId: "SHP-123",
      supplierProductId: PROD_ID,
      supplierVariantId: null,
      supplierName: "TermoSul",
      brand: "TermoSul",
      productTitle: "Garrafa",
      variantSku: "TS-1",
      quantity: 3,
      unitCostSnapshot: 40,
      pixAmount: 120,
      pixKey: "pix@termosul.com",
      shippingLabelUrl: null,
      paymentReceiptUrls: [],
      sendViaWhatsapp: true,
      copyableSummary: "Resumo SHP-123",
      status: "CREATED",
      createdAt: new Date("2026-12-22T12:00:00.000Z"),
      updatedAt: new Date("2026-12-22T12:00:00.000Z"),
    });
    repo.productStock.set(PROD_ID, { stockQuantity: 5, trackQuantity: true });
    supplierOrdersService = new AdminSupplierOrdersService(repo);
    mockRequireAdmin.mockReset();
  });

  it("retorna 403 para usuário comum", async () => {
    mockRequireAdmin.mockRejectedValueOnce(
      new AppError({
        status: 403,
        code: "FORBIDDEN",
        message: "Acesso restrito a administradores.",
      })
    );
    const res = await listOrders(
      new NextRequest("http://localhost/api/admin/supplier-orders")
    );
    expect(res.status).toBe(403);
  });

  it("executa listagem, detalhe, bloqueio 409 e cancelamento com estorno automático", async () => {
    mockRequireAdmin.mockResolvedValue({
      user: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", role: "ADMIN" },
      ipAnonymized: "127.0.0.x",
    });

    const listRes = await listOrders(
      new NextRequest("http://localhost/api/admin/supplier-orders")
    );
    expect(listRes.status).toBe(200);
    expect((await listRes.json()).counts.created).toBe(1);

    const ctx = { params: Promise.resolve({ id: ORD_ID }) };
    const detailRes = await getOrder(
      new NextRequest(`http://localhost/api/admin/supplier-orders/${ORD_ID}`),
      ctx
    );
    expect(detailRes.status).toBe(200);
    expect((await detailRes.json()).pixKeyMasked).toBe("****.com");

    const invalidRes = await updateStatus(
      new NextRequest(
        `http://localhost/api/admin/supplier-orders/${ORD_ID}/status`,
        { method: "PATCH", body: JSON.stringify({ status: "SENT" }) }
      ),
      ctx
    );
    expect(invalidRes.status).toBe(409);

    const cancelRes = await updateStatus(
      new NextRequest(
        `http://localhost/api/admin/supplier-orders/${ORD_ID}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: "CANCELED",
            reason: "Pedido duplicado",
          }),
        }
      ),
      ctx
    );
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).stockRestored).toBe(3);
    expect(repo.productStock.get(PROD_ID)?.stockQuantity).toBe(8);
  });
});
