import { describe, expect, it } from "vitest";
import type { EmailMessage, EmailSender } from "@/lib/email/resend";
import { AuditService } from "@/modules/auth/audit.service";
import { PasswordResetService } from "@/modules/auth/password-reset.service";
import { RateLimitService } from "@/modules/auth/rate-limit.service";
import { hashPassword, verifyPassword } from "@/lib/crypto/passwords";
import { InMemoryAuthRepository } from "../helpers/in-memory-auth-repository";

class FakeEmailSender implements EmailSender {
  sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

describe("Recuperação de senha, limites e regra Google-only (RF-04)", () => {
  it("envia link válido por 30 min, consome uso único e rejeita reutilização", async () => {
    let now = new Date("2026-12-14T12:00:00Z");
    const repo = new InMemoryAuthRepository();
    const emailSender = new FakeEmailSender();
    const service = new PasswordResetService(
      repo,
      new RateLimitService(repo, () => now),
      emailSender,
      new AuditService(repo),
      () => now
    );

    const user = await repo.createUser({
      name: "Arthur",
      email: "arthur@milhaum.com",
      passwordHash: await hashPassword("SenhaAntiga123"),
    });

    await service.requestReset({ email: "arthur@milhaum.com" }, "10.0.0.0");
    expect(emailSender.sent).toHaveLength(1);
    const linkMatch = emailSender.sent[0].text.match(/token=([^\s]+)/);
    const token = decodeURIComponent(linkMatch?.[1] ?? "");
    expect(token.length).toBeGreaterThan(10);

    // Conclui redefinição dentro de 30 min
    now = new Date("2026-12-14T12:15:00Z");
    await service.confirmReset({ token, newPassword: "NovaSenha123" }, "10.0.0.0");

    const updatedUser = await repo.findUserById(user.id);
    expect(await verifyPassword("NovaSenha123", updatedUser!.passwordHash!)).toBe(
      true
    );

    // Reutilização do mesmo token deve falhar (410)
    await expect(
      service.confirmReset({ token, newPassword: "OutraSenha123" }, "10.0.0.0")
    ).rejects.toMatchObject({ status: 410, code: "TOKEN_INVALID_OR_EXPIRED" });
  });

  it("respeita cooldown de 60s e teto de 3 envios em 60 minutos", async () => {
    let now = new Date("2026-12-14T12:00:00Z");
    const repo = new InMemoryAuthRepository();
    const service = new PasswordResetService(
      repo,
      new RateLimitService(repo, () => now),
      new FakeEmailSender(),
      new AuditService(repo),
      () => now
    );

    await service.requestReset({ email: "qualquer@milhaum.com" }, null);

    // 20s depois: bloqueado pelo cooldown de 60s
    now = new Date("2026-12-14T12:00:20Z");
    await expect(
      service.requestReset({ email: "qualquer@milhaum.com" }, null)
    ).rejects.toMatchObject({ status: 429, code: "PASSWORD_RESET_COOLDOWN" });

    // 2ª e 3ª solicitações espaçadas
    now = new Date("2026-12-14T12:02:00Z");
    await service.requestReset({ email: "qualquer@milhaum.com" }, null);
    now = new Date("2026-12-14T12:04:00Z");
    await service.requestReset({ email: "qualquer@milhaum.com" }, null);

    // 4ª solicitação na mesma janela de 60 min falha
    now = new Date("2026-12-14T12:06:00Z");
    await expect(
      service.requestReset({ email: "qualquer@milhaum.com" }, null)
    ).rejects.toMatchObject({
      status: 429,
      code: "PASSWORD_RESET_QUOTA_EXCEEDED",
    });
  });

  it("não cria token nem senha local para conta exclusiva do Google e envia orientação", async () => {
    const repo = new InMemoryAuthRepository();
    const emailSender = new FakeEmailSender();
    const service = new PasswordResetService(
      repo,
      new RateLimitService(repo),
      emailSender,
      new AuditService(repo)
    );

    const googleUser = await repo.createUser({
      name: "Arthur Google",
      email: "google-only@milhaum.com",
      passwordHash: null,
      googleSub: "sub-google-999",
    });

    const response = await service.requestReset(
      { email: "google-only@milhaum.com" },
      null
    );

    expect(response.message).toContain("Se o e-mail estiver cadastrado");
    expect(repo.passwordResetTokens).toHaveLength(0);
    expect(emailSender.sent).toHaveLength(1);
    expect(emailSender.sent[0].text).toContain("Continuar com Google");
    expect((await repo.findUserById(googleUser.id))?.passwordHash).toBeNull();
  });
});
