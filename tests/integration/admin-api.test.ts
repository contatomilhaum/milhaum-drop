import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/http/error-response";
import { AdminService } from "@/modules/admin/admin.service";
import type { AdminUserEntity } from "@/modules/admin/types";
import { InMemoryAdminRepository } from "../helpers/in-memory-admin-repository";

const mockRequireAdminApiSession = vi.fn();
let currentService: AdminService;

vi.mock("@/lib/auth/require-admin", () => ({
  requireAdminApiSession: (...args: unknown[]) =>
    mockRequireAdminApiSession(...args),
}));

vi.mock("@/modules/admin", async () => {
  const actual = await vi.importActual<typeof import("@/modules/admin")>(
    "@/modules/admin"
  );
  return {
    ...actual,
    createAdminModule: () => ({
      repo: null,
      adminService: currentService,
    }),
  };
});

import { GET as getOverview } from "@/app/api/admin/overview/route";
import { GET as listUsers } from "@/app/api/admin/users/route";
import { GET as getUserDetail } from "@/app/api/admin/users/[id]/route";
import { POST as revealUserPii } from "@/app/api/admin/users/[id]/reveal-pii/route";
import { PATCH as updateAccessTier } from "@/app/api/admin/users/[id]/access-tier/route";
import { PATCH as updateRole } from "@/app/api/admin/users/[id]/role/route";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function makeEntity(overrides: Partial<AdminUserEntity> = {}): AdminUserEntity {
  const now = new Date("2026-12-20T10:00:00.000Z");
  return {
    id: USER_ID,
    name: "Maria Seller",
    email: "maria@loja.com",
    passwordHash: "scrypt-secret",
    googleSub: null,
    accessTier: "DEMO",
    role: "USER",
    cpf: "12345678901",
    phone: "11987654321",
    birthDate: new Date("1992-05-14T00:00:00.000Z"),
    addressZip: "01001000",
    addressStreet: "Praça da Sé",
    addressNumber: "100",
    addressComplement: null,
    addressNeighborhood: "Sé",
    addressCity: "São Paulo",
    addressState: "SP",
    profileCompleted: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Integração API /api/admin/**", () => {
  let repo: InMemoryAdminRepository;

  beforeEach(() => {
    repo = new InMemoryAdminRepository();
    repo.users.push(
      makeEntity({ id: ADMIN_ID, name: "Admin", email: "admin@milhaum.com", role: "ADMIN", accessTier: "ACTIVE" }),
      makeEntity({ id: USER_ID, name: "Maria Seller", email: "maria@loja.com", role: "USER", accessTier: "DEMO" })
    );
    currentService = new AdminService(repo);
    mockRequireAdminApiSession.mockReset();
  });

  it("retorna 401 para visitante não autenticado nos 6 endpoints", async () => {
    mockRequireAdminApiSession.mockRejectedValue(
      new AppError({
        status: 401,
        code: "UNAUTHORIZED",
        message: "Autenticação necessária.",
      })
    );

    const ctx = { params: Promise.resolve({ id: USER_ID }) };
    expect((await getOverview(new NextRequest("http://localhost/api/admin/overview"))).status).toBe(401);
    expect((await listUsers(new NextRequest("http://localhost/api/admin/users"))).status).toBe(401);
    expect((await getUserDetail(new NextRequest(`http://localhost/api/admin/users/${USER_ID}`), ctx)).status).toBe(401);
    expect((await revealUserPii(new NextRequest(`http://localhost/api/admin/users/${USER_ID}/reveal-pii`, { method: "POST" }), ctx)).status).toBe(401);
    expect((await updateAccessTier(new NextRequest(`http://localhost/api/admin/users/${USER_ID}/access-tier`, { method: "PATCH", body: JSON.stringify({ accessTier: "ACTIVE" }) }), ctx)).status).toBe(401);
    expect((await updateRole(new NextRequest(`http://localhost/api/admin/users/${USER_ID}/role`, { method: "PATCH", body: JSON.stringify({ role: "ADMIN" }) }), ctx)).status).toBe(401);
  });

  it("retorna 403 quando usuário autenticado é USER", async () => {
    mockRequireAdminApiSession.mockRejectedValueOnce(
      new AppError({
        status: 403,
        code: "FORBIDDEN",
        message: "Acesso restrito a administradores.",
      })
    );
    const res = await listUsers(new NextRequest("http://localhost/api/admin/users"));
    expect(res.status).toBe(403);
  });

  it("executa fluxo completo de ADMIN: overview, listagem sem PII, detalhe mascarado, reveal auditado, accessTier e role", async () => {
    mockRequireAdminApiSession.mockResolvedValue({
      user: { id: ADMIN_ID, role: "ADMIN" },
      rawToken: "tok",
      refreshed: false,
      ipAnonymized: "127.0.0.x",
    });

    const ovRes = await getOverview(new NextRequest("http://localhost/api/admin/overview"));
    expect(ovRes.status).toBe(200);
    expect(await ovRes.json()).toEqual({
      totalUsers: 2,
      activeTierUsers: 1,
      demoTierUsers: 1,
      adminUsers: 1,
    });

    const listRes = await listUsers(new NextRequest("http://localhost/api/admin/users?q=maria"));
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.total).toBe(1);
    expect(JSON.stringify(listBody)).not.toContain("12345678901");
    expect(JSON.stringify(listBody)).not.toContain("Praça da Sé");

    const ctx = { params: Promise.resolve({ id: USER_ID }) };
    const detailRes = await getUserDetail(new NextRequest(`http://localhost/api/admin/users/${USER_ID}`), ctx);
    expect(detailRes.status).toBe(200);
    const detailBody = await detailRes.json();
    expect(detailBody.piiMasked.cpf).toBe("***.***.***-01");
    expect(JSON.stringify(detailBody)).not.toContain("12345678901");
    expect(JSON.stringify(detailBody)).not.toContain("scrypt-secret");

    const revealRes = await revealUserPii(new NextRequest(`http://localhost/api/admin/users/${USER_ID}/reveal-pii`, { method: "POST" }), ctx);
    expect(revealRes.status).toBe(200);
    const revealBody = await revealRes.json();
    expect(revealBody.cpf).toBe("12345678901");
    expect(repo.auditLogs.some((l) => l.eventType === "ADMIN_USER_PII_REVEALED")).toBe(true);

    const tierRes = await updateAccessTier(
      new NextRequest(`http://localhost/api/admin/users/${USER_ID}/access-tier`, {
        method: "PATCH",
        body: JSON.stringify({ accessTier: "ACTIVE", reason: "Pix confirmado" }),
      }),
      ctx
    );
    expect(tierRes.status).toBe(200);
    expect((await tierRes.json()).accessTier).toBe("ACTIVE");

    const selfCtx = { params: Promise.resolve({ id: ADMIN_ID }) };
    const selfDemoteRes = await updateRole(
      new NextRequest(`http://localhost/api/admin/users/${ADMIN_ID}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: "USER" }),
      }),
      selfCtx
    );
    expect(selfDemoteRes.status).toBe(409);
    expect((await selfDemoteRes.json()).error.code).toBe("SELF_DEMOTION_NOT_ALLOWED");

    const promoteRes = await updateRole(
      new NextRequest(`http://localhost/api/admin/users/${USER_ID}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: "ADMIN", reason: "Promoção" }),
      }),
      ctx
    );
    expect(promoteRes.status).toBe(200);
    expect((await promoteRes.json()).role).toBe("ADMIN");
  });
});
