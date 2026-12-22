import { describe, expect, it } from "vitest";
import {
  normalizeEmailArg,
  promoteUserToAdmin,
} from "../../scripts/promote-admin.mjs";

function makeFakePrisma(
  initialUsers: Array<{ id: string; email: string; role: "USER" | "ADMIN" }>
) {
  const users = initialUsers.map((u) => ({ ...u }));
  const auditLogs: Array<Record<string, unknown>> = [];

  const tx = {
    user: {
      findUnique: async ({ where }: { where: { email: string } }) =>
        users.find((u) => u.email === where.email) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { role: "USER" | "ADMIN" };
      }) => {
        const user = users.find((u) => u.id === where.id);
        if (!user) throw new Error("not found");
        user.role = data.role;
        return user;
      },
    },
    adminAuditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        auditLogs.push(data);
        return data;
      },
    },
  };

  return {
    users,
    auditLogs,
    prisma: {
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    },
  };
}

describe("CLI scripts/promote-admin.mjs", () => {
  it("normaliza e valida argumento de e-mail", () => {
    expect(normalizeEmailArg("  ADMIN@Milhaum.com ")).toBe("admin@milhaum.com");
    expect(normalizeEmailArg("")).toBeNull();
    expect(normalizeEmailArg("nao-e-email")).toBeNull();
    expect(normalizeEmailArg(undefined)).toBeNull();
  });

  it("falha com exitCode 1 para e-mail inválido ou inexistente sem alterar o banco", async () => {
    const fake = makeFakePrisma([]);
    const invalid = await promoteUserToAdmin(fake.prisma, "invalido");
    expect(invalid.ok).toBe(false);
    expect(invalid.exitCode).toBe(1);

    const missing = await promoteUserToAdmin(
      fake.prisma,
      "naoexiste@exemplo.com"
    );
    expect(missing.ok).toBe(false);
    expect(missing.exitCode).toBe(1);
    expect(fake.auditLogs).toHaveLength(0);
  });

  it("promove usuário USER para ADMIN gravando auditoria e é idempotente na reexecução", async () => {
    const fake = makeFakePrisma([
      { id: "u-1", email: "operador@milhaum.com", role: "USER" },
    ]);

    const first = await promoteUserToAdmin(
      fake.prisma,
      "  Operador@Milhaum.com  "
    );
    expect(first.ok).toBe(true);
    expect(first.exitCode).toBe(0);
    expect(fake.users[0].role).toBe("ADMIN");
    expect(fake.auditLogs).toHaveLength(1);
    expect(fake.auditLogs[0]).toMatchObject({
      actorUserId: null,
      targetUserId: "u-1",
      eventType: "ADMIN_ROLE_PROMOTED_CLI",
      metadata: {
        previousRole: "USER",
        nextRole: "ADMIN",
        source: "cli",
      },
    });

    const second = await promoteUserToAdmin(
      fake.prisma,
      "operador@milhaum.com"
    );
    expect(second.ok).toBe(true);
    expect(second.exitCode).toBe(0);
    expect(second.changed).toBe(false);
    expect(fake.auditLogs).toHaveLength(1);
  });
});
