import { describe, expect, it } from "vitest";
import { AdminService } from "@/modules/admin/admin.service";
import type { AdminUserEntity } from "@/modules/admin/types";
import { InMemoryAdminRepository } from "../helpers/in-memory-admin-repository";

function makeUser(overrides: Partial<AdminUserEntity> = {}): AdminUserEntity {
  const now = new Date("2026-12-20T12:00:00.000Z");
  return {
    id: overrides.id ?? "11111111-1111-4111-8111-111111111111",
    name: overrides.name ?? "Usuário Teste",
    email: overrides.email ?? "teste@exemplo.com",
    passwordHash: "secret-scrypt-hash",
    googleSub: null,
    accessTier: "DEMO",
    role: "USER",
    cpf: "12345678901",
    phone: "11987654321",
    birthDate: new Date("1992-05-14T00:00:00.000Z"),
    addressZip: "01001000",
    addressStreet: "Praça da Sé",
    addressNumber: "100",
    addressComplement: "Sala 2",
    addressNeighborhood: "Sé",
    addressCity: "São Paulo",
    addressState: "SP",
    profileCompleted: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const ADMIN_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ADMIN_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const USER_C_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("AdminService", () => {
  it("calcula contadores de overview corretamente", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(
      makeUser({ id: ADMIN_A_ID, role: "ADMIN", accessTier: "ACTIVE" }),
      makeUser({ id: USER_C_ID, role: "USER", accessTier: "DEMO" })
    );
    const service = new AdminService(repo);
    await expect(service.getOverview()).resolves.toEqual({
      totalUsers: 2,
      activeTierUsers: 1,
      demoTierUsers: 1,
      adminUsers: 1,
    });
  });

  it("lista usuários com filtros combinados sem expor PII nem hash", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(
      makeUser({
        id: ADMIN_A_ID,
        name: "Ana Admin",
        email: "ana@milhaum.com",
        role: "ADMIN",
        accessTier: "ACTIVE",
      }),
      makeUser({
        id: USER_C_ID,
        name: "Carlos Vendedor",
        email: "carlos@loja.com",
        role: "USER",
        accessTier: "DEMO",
      })
    );
    const service = new AdminService(repo);

    const page = await service.listUsers({
      q: "CARLOS",
      accessTier: "DEMO",
      role: "USER",
      page: "1",
      pageSize: "20",
    });

    expect(page.total).toBe(1);
    expect(page.items[0].email).toBe("carlos@loja.com");
    expect("cpf" in page.items[0]).toBe(false);
    expect("phone" in page.items[0]).toBe(false);
    expect("passwordHash" in page.items[0]).toBe(false);

    const empty = await service.listUsers({
      q: "inexistente-xyz",
      accessTier: "ACTIVE",
      role: "ADMIN",
    });
    expect(empty.total).toBe(0);
    expect(empty.items).toEqual([]);
  });

  it("retorna detalhe com PII mascarada e contagens de vínculos", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(makeUser({ id: USER_C_ID }));
    repo.countsByUserId.set(USER_C_ID, {
      marketplaceConnections: 2,
      catalogListings: 4,
      supplierOrders: 1,
    });
    const service = new AdminService(repo);

    const detail = await service.getUserDetail(USER_C_ID);
    expect(detail.counts).toEqual({
      marketplaceConnections: 2,
      catalogListings: 4,
      supplierOrders: 1,
    });
    expect(detail.piiMasked.cpf).toBe("***.***.***-01");
    expect(detail.piiMasked.phone).toBe("(**) *****-4321");
    expect(JSON.stringify(detail)).not.toContain("12345678901");
    expect(JSON.stringify(detail)).not.toContain("secret-scrypt-hash");
  });

  it("revela PII somente na ação explícita gravando auditoria sem valores brutos", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(makeUser({ id: USER_C_ID }));
    const service = new AdminService(repo);

    const revealed = await service.revealUserPii({
      actorUserId: ADMIN_A_ID,
      rawUserId: USER_C_ID,
      ipAnonymized: "127.0.0.x",
    });

    expect(revealed.cpf).toBe("12345678901");
    expect(revealed.phone).toBe("11987654321");
    expect(revealed.address.street).toBe("Praça da Sé");

    expect(repo.auditLogs).toHaveLength(1);
    const log = repo.auditLogs[0];
    expect(log.eventType).toBe("ADMIN_USER_PII_REVEALED");
    expect(JSON.stringify(log)).not.toContain("12345678901");
    expect(JSON.stringify(log)).not.toContain("Praça da Sé");
  });

  it("promove DEMO para ACTIVE com justificativa e evita auditoria duplicada", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(makeUser({ id: USER_C_ID, accessTier: "DEMO" }));
    const service = new AdminService(repo);

    const res = await service.updateAccessTier({
      actorUserId: ADMIN_A_ID,
      rawUserId: USER_C_ID,
      rawInput: { accessTier: "ACTIVE", reason: "Pagamento confirmado" },
      ipAnonymized: "127.0.0.x",
    });

    expect(res.changed).toBe(true);
    expect(res.previousAccessTier).toBe("DEMO");
    expect(res.accessTier).toBe("ACTIVE");
    expect(repo.auditLogs).toHaveLength(1);
    expect(repo.auditLogs[0].metadata).toEqual({
      previousTier: "DEMO",
      nextTier: "ACTIVE",
      reason: "Pagamento confirmado",
    });

    const idempotent = await service.updateAccessTier({
      actorUserId: ADMIN_A_ID,
      rawUserId: USER_C_ID,
      rawInput: { accessTier: "ACTIVE" },
      ipAnonymized: "127.0.0.x",
    });
    expect(idempotent.changed).toBe(false);
    expect(repo.auditLogs).toHaveLength(1);
  });

  it("permite promover/rebaixar outro usuário e bloqueia auto-rebaixamento e último ADMIN", async () => {
    const repo = new InMemoryAdminRepository();
    repo.users.push(
      makeUser({ id: ADMIN_A_ID, role: "ADMIN" }),
      makeUser({ id: ADMIN_B_ID, role: "USER" })
    );
    const service = new AdminService(repo);

    await expect(
      service.updateRole({
        actorUserId: ADMIN_A_ID,
        rawUserId: ADMIN_A_ID,
        rawInput: { role: "USER" },
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({
      status: 409,
      code: "SELF_DEMOTION_NOT_ALLOWED",
    });

    const promoted = await service.updateRole({
      actorUserId: ADMIN_A_ID,
      rawUserId: ADMIN_B_ID,
      rawInput: { role: "ADMIN", reason: "Novo operador" },
      ipAnonymized: null,
    });
    expect(promoted.changed).toBe(true);
    expect(promoted.role).toBe("ADMIN");

    const demoted = await service.updateRole({
      actorUserId: ADMIN_A_ID,
      rawUserId: ADMIN_B_ID,
      rawInput: { role: "USER" },
      ipAnonymized: null,
    });
    expect(demoted.changed).toBe(true);
    expect(demoted.role).toBe("USER");

    await expect(
      repo.updateUserRoleAndAudit({
        actorUserId: ADMIN_B_ID,
        targetUserId: ADMIN_A_ID,
        role: "USER",
        reason: null,
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({
      status: 409,
      code: "LAST_ADMIN_PROTECTED",
    });
  });
});
