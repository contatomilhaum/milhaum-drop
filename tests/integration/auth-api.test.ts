import { describe, expect, it } from "vitest";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { AuditService } from "@/modules/auth/audit.service";
import { AuthService } from "@/modules/auth/auth.service";
import { ProfileService } from "@/modules/auth/profile.service";
import { RateLimitService } from "@/modules/auth/rate-limit.service";
import { SessionService } from "@/modules/auth/session.service";
import { InMemoryAuthRepository } from "../helpers/in-memory-auth-repository";

describe("Contrato HTTP, sanitização de erros e fluxo integrado (RF-01 a RF-09)", () => {
  it("não vaza stack traces ou dados sensíveis em respostas de erro", async () => {
    const responseUnexpected = toErrorResponse(
      new Error("SELECT * FROM users WHERE password_hash='segredo'")
    );
    const bodyUnexpected = await responseUnexpected.json();
    expect(responseUnexpected.status).toBe(500);
    expect(JSON.stringify(bodyUnexpected)).not.toContain("password_hash");
    expect(JSON.stringify(bodyUnexpected)).not.toContain("SELECT");

    const responseDomain = toErrorResponse(
      new AppError({
        status: 409,
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
        message: "E-mail duplicado.",
      })
    );
    const bodyDomain = await responseDomain.json();
    expect(responseDomain.status).toBe(409);
    expect(bodyDomain.error).toEqual({
      code: "EMAIL_ALREADY_EXISTS",
      field: "email",
      message: "E-mail duplicado.",
    });
  });

  it("executa jornada completa: cadastro DEMO -> trava perfil -> conclusão -> logout", async () => {
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const sessionService = new SessionService(repo);
    const rateLimit = new RateLimitService(repo);
    const authService = new AuthService(repo, sessionService, rateLimit, audit);
    const profileService = new ProfileService(repo, audit);

    // 1. Cadastro
    const reg = await authService.register(
      { name: "Arthur", email: "arthur@loja.com", password: "SenhaForte123" },
      { ipAnonymized: "192.168.0.0", userAgent: "PWA" }
    );
    expect(reg.user.accessTier).toBe("DEMO");

    // 2. Tentativa de cadastro duplicado
    await expect(
      authService.register(
        { name: "Arthur", email: "arthur@loja.com", password: "SenhaForte123" },
        { ipAnonymized: "192.168.0.0", userAgent: "PWA" }
      )
    ).rejects.toMatchObject({ status: 409, code: "EMAIL_ALREADY_EXISTS" });

    // 3. Consulta de completude
    const compBefore = await profileService.getCompleteness(reg.user.id);
    expect(compBefore.temCpf).toBe(false);
    expect(compBefore.profileCompleted).toBe(false);

    // 4. Conclusão via modal CompletarPerfil
    await profileService.updateProfile(
      reg.user.id,
      {
        name: "Arthur",
        cpf: "52998224725",
        phone: "11999998888",
        birthDate: "1993-05-10",
        address: {
          zip: "01310100",
          street: "Av. Paulista",
          number: "1000",
          neighborhood: "Bela Vista",
          city: "São Paulo",
          state: "SP",
        },
      },
      "192.168.0.0"
    );

    const compAfter = await profileService.getCompleteness(reg.user.id);
    expect(compAfter.temCpf).toBe(true);
    expect(compAfter.profileCompleted).toBe(true);

    // 5. Logout invalida sessão
    await authService.logout(reg.rawSessionToken, "192.168.0.0");
    expect(
      await sessionService.validateAndRefreshSession(reg.rawSessionToken)
    ).toBeNull();
  });
});
