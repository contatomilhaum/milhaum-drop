import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
} from "@/lib/crypto/passwords";
import type { EmailSender } from "@/lib/email/resend";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import { AuditService } from "./audit.service";
import { RateLimitService } from "./rate-limit.service";
import type { AuthRepository } from "./types";
import {
  forgotPasswordSchema,
  normalizeEmail,
  resetPasswordSchema,
} from "./validators";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export class PasswordResetService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly rateLimit: RateLimitService,
    private readonly emailSender: EmailSender,
    private readonly audit: AuditService,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async requestReset(
    rawInput: unknown,
    ipAnonymized: string | null
  ): Promise<{ message: string }> {
    const parsed = forgotPasswordSchema.parse(rawInput);
    const email = normalizeEmail(parsed.email);

    await this.rateLimit.consumePasswordResetQuota(email);

    const user = await this.repo.findUserByEmail(email);
    if (user) {
      const now = this.nowProvider();
      const minuteBucket = Math.floor(now.getTime() / 60_000);

      // Conta exclusiva do Google não cria senha local; envia orientação de acesso via Google.
      if (!user.passwordHash) {
        await this.emailSender.send({
          to: user.email,
          subject: "Como acessar sua conta no milhaum",
          text: "Sua conta no milhaum foi criada com login Google e não utiliza senha local. Acesse a tela de entrada e clique em \"Continuar com Google\".",
          html: "<p>Sua conta no <strong>milhaum</strong> foi criada com login Google e não utiliza senha local.</p><p>Acesse a tela de login e clique em <strong>Continuar com Google</strong>.</p>",
          idempotencyKey: `google-only-reset-${user.id}-${minuteBucket}`,
        });

        await this.audit.log({
          userId: user.id,
          eventType: "PASSWORD_RESET_GOOGLE_ONLY_NOTICE",
          ipAnonymized,
        });
      } else {
        const rawToken = generateOpaqueToken(32);
        const tokenHash = sha256Hex(rawToken);
        const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

        await this.repo.createPasswordResetToken({
          userId: user.id,
          tokenHash,
          expiresAt,
        });

        const appUrl = getEnv().APP_URL.replace(/\/$/, "");
        const resetUrl = `${appUrl}/recuperar-senha?token=${encodeURIComponent(rawToken)}`;

        await this.emailSender.send({
          to: user.email,
          subject: "Redefinição de senha — milhaum",
          text: `Você solicitou a redefinição de sua senha no milhaum. Acesse o link abaixo em até 30 minutos:\n\n${resetUrl}`,
          html: `<p>Você solicitou a redefinição de sua senha no <strong>milhaum</strong>.</p><p><a href="${resetUrl}">Clique aqui para definir uma nova senha</a> (link válido por 30 minutos).</p>`,
          idempotencyKey: `pw-reset-${user.id}-${minuteBucket}`,
        });

        await this.audit.log({
          userId: user.id,
          eventType: "PASSWORD_RESET_REQUESTED",
          ipAnonymized,
        });
      }
    }

    return {
      message:
        "Se o e-mail estiver cadastrado, você receberá instruções em instantes.",
    };
  }

  async confirmReset(
    rawInput: unknown,
    ipAnonymized: string | null
  ): Promise<{ message: string }> {
    const parsed = resetPasswordSchema.parse(rawInput);
    const tokenHash = sha256Hex(parsed.token);
    const tokenRecord = await this.repo.findPasswordResetTokenByHash(tokenHash);
    const now = this.nowProvider();

    if (
      !tokenRecord ||
      tokenRecord.usedAt !== null ||
      tokenRecord.expiresAt <= now
    ) {
      throw new AppError({
        status: 410,
        code: "TOKEN_INVALID_OR_EXPIRED",
        message:
          "Este link de redefinição expirou ou já foi utilizado. Solicite um novo link.",
      });
    }

    const user = await this.repo.findUserById(tokenRecord.userId);
    if (!user || !user.passwordHash) {
      throw new AppError({
        status: 400,
        code: "GOOGLE_ONLY_ACCOUNT",
        message:
          "Esta conta utiliza exclusivamente acesso via Google. Entre clicando em \"Continuar com Google\".",
      });
    }

    const newPasswordHash = await hashPassword(parsed.newPassword);
    const consumed = await this.repo.consumePasswordResetTokenAndUpdatePassword({
      tokenId: tokenRecord.id,
      userId: user.id,
      passwordHash: newPasswordHash,
      usedAt: now,
    });

    if (!consumed) {
      throw new AppError({
        status: 410,
        code: "TOKEN_INVALID_OR_EXPIRED",
        message:
          "Este link de redefinição expirou ou já foi utilizado. Solicite um novo link.",
      });
    }

    await this.repo.deleteAllUserSessions(user.id);
    await this.audit.log({
      userId: user.id,
      eventType: "PASSWORD_RESET_COMPLETED",
      ipAnonymized,
    });

    return {
      message: "Senha redefinida com sucesso. Faça login com sua nova senha.",
    };
  }
}
