import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/crypto/passwords";
import { anonymizeIp } from "@/lib/db/prisma";
import { AuditService } from "@/modules/auth/audit.service";
import { AuthService } from "@/modules/auth/auth.service";
import { RateLimitService } from "@/modules/auth/rate-limit.service";
import { SessionService } from "@/modules/auth/session.service";
import { InMemoryAuthRepository } from "../helpers/in-memory-auth-repository";

describe("Autenticação, sessão deslizante 30 dias e força bruta (RF-01, RF-03, RF-07)", () => {
  it("deriva e verifica senha com scrypt e anonimiza IP para LGPD", async () => {
    const hash = await hashPassword("SenhaSegura123");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(await verifyPassword("SenhaSegura123", hash)).toBe(true);
    expect(await verifyPassword("SenhaErrada", hash)).toBe(false);
    expect(anonymizeIp("189.45.12.99")).toBe("189.45.12.0");
  });

  it("cria conta em modo DEMO, renova sessão deslizante de 30 dias e revoga no logout", async () => {
    let now = new Date("2026-12-01T10:00:00Z");
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const sessionService = new SessionService(repo, () => now);
    const rateLimit = new RateLimitService(repo, () => now);
    const authService = new AuthService(repo, sessionService, rateLimit, audit);

    const registered = await authService.register(
      {
        name: "Arthur",
        email: "arthur@milhaum.com",
        password: "minhasenha8",
      },
      { ipAnonymized: "10.0.0.0", userAgent: "vitest" }
    );

    expect(registered.user.accessTier).toBe("DEMO");
    expect(registered.user.temCpf).toBe(false);

    // Avança 10 dias: sessão é validada e renovada por +30 dias a partir do uso
    now = new Date("2026-12-11T10:00:00Z");
    const refreshed = await sessionService.validateAndRefreshSession(
      registered.rawSessionToken
    );
    expect(refreshed?.refreshed).toBe(true);
    expect(refreshed?.session.expiresAt.toISOString()).toBe(
      "2027-01-10T10:00:00.000Z"
    );

    await authService.logout(registered.rawSessionToken, "10.0.0.0");
    const afterLogout = await sessionService.validateAndRefreshSession(
      registered.rawSessionToken
    );
    expect(afterLogout).toBeNull();
  });

  it("bloqueia após mais de 5 tentativas inválidas em 15 minutos e rejeita senha em conta Google-only", async () => {
    const now = new Date("2026-12-14T12:00:00Z");
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const sessionService = new SessionService(repo, () => now);
    const rateLimit = new RateLimitService(repo, () => now);
    const authService = new AuthService(repo, sessionService, rateLimit, audit);

    await authService.register(
      { name: "Arthur", email: "arthur@milhaum.com", password: "SenhaCorreta1" },
      { ipAnonymized: "177.10.20.0", userAgent: "vitest" }
    );

    for (let i = 0; i < 5; i++) {
      await expect(
        authService.login(
          { email: "arthur@milhaum.com", password: "errada" },
          { ipAnonymized: "177.10.20.0", userAgent: "vitest" }
        )
      ).rejects.toMatchObject({ status: 401 });
    }

    // 6ª falha ativa bloqueio 429
    await expect(
      authService.login(
        { email: "arthur@milhaum.com", password: "errada" },
        { ipAnonymized: "177.10.20.0", userAgent: "vitest" }
      )
    ).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });

    // Conta criada apenas via Google (passwordHash === null) também falha login por senha
    await repo.createUser({
      name: "Google User",
      email: "google@milhaum.com",
      passwordHash: null,
      googleSub: "sub-123",
    });
    await expect(
      authService.login(
        { email: "google@milhaum.com", password: "qualquersenha" },
        { ipAnonymized: "177.10.21.0", userAgent: "vitest" }
      )
    ).rejects.toMatchObject({ status: 401 });
  });
});
