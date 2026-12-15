import { hashPassword, verifyPassword } from "@/lib/crypto/passwords";
import { AppError } from "@/lib/http/error-response";
import { AuditService } from "./audit.service";
import { toPublicUserDto } from "./profile.service";
import { RateLimitService } from "./rate-limit.service";
import { SessionService } from "./session.service";
import type { AuthRepository, PublicUserDto } from "./types";
import { loginSchema, normalizeEmail, registerSchema } from "./validators";

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly sessionService: SessionService,
    private readonly rateLimit: RateLimitService,
    private readonly audit: AuditService
  ) {}

  async register(
    rawInput: unknown,
    context: { ipAnonymized: string | null; userAgent: string | null }
  ): Promise<{ user: PublicUserDto; rawSessionToken: string }> {
    const parsed = registerSchema.parse(rawInput);
    const email = normalizeEmail(parsed.email);

    const existing = await this.repo.findUserByEmail(email);
    if (existing) {
      throw new AppError({
        status: 409,
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
        message:
          "Já existe uma conta com este e-mail. Faça login ou recupere sua senha.",
      });
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await this.repo.createUser({
      name: parsed.name.trim(),
      email,
      passwordHash,
      accessTier: "DEMO",
    });

    const { rawToken } = await this.sessionService.createSession({
      userId: user.id,
      ipAnonymized: context.ipAnonymized,
      userAgent: context.userAgent,
    });

    await this.audit.log({
      userId: user.id,
      eventType: "REGISTER_SUCCESS",
      ipAnonymized: context.ipAnonymized,
    });

    return {
      user: toPublicUserDto(user),
      rawSessionToken: rawToken,
    };
  }

  async login(
    rawInput: unknown,
    context: { ipAnonymized: string | null; userAgent: string | null }
  ): Promise<{ user: PublicUserDto; rawSessionToken: string }> {
    const parsed = loginSchema.parse(rawInput);
    const email = normalizeEmail(parsed.email);

    await this.rateLimit.assertLoginAllowed(email, context.ipAnonymized);

    const user = await this.repo.findUserByEmail(email);

    // Contas Google-only (passwordHash === null) não aceitam senha local.
    if (!user || !user.passwordHash) {
      const rateResult = await this.rateLimit.recordLoginFailure(
        email,
        context.ipAnonymized
      );
      await this.audit.log({
        userId: user?.id ?? null,
        eventType: rateResult.blockedNow ? "LOGIN_BLOCKED" : "LOGIN_FAILED",
        ipAnonymized: context.ipAnonymized,
      });

      if (rateResult.blockedNow) {
        throw new AppError({
          status: 429,
          code: "RATE_LIMITED",
          message:
            "Muitas tentativas inválidas. Sua conta foi temporariamente bloqueada por 15 minutos.",
          retryAfterSeconds: rateResult.retryAfterSeconds,
        });
      }

      throw new AppError({
        status: 401,
        code: "INVALID_CREDENTIALS",
        message: "E-mail ou senha inválidos.",
      });
    }

    const passwordMatches = await verifyPassword(
      parsed.password,
      user.passwordHash
    );
    if (!passwordMatches) {
      const rateResult = await this.rateLimit.recordLoginFailure(
        email,
        context.ipAnonymized
      );
      await this.audit.log({
        userId: user.id,
        eventType: rateResult.blockedNow ? "LOGIN_BLOCKED" : "LOGIN_FAILED",
        ipAnonymized: context.ipAnonymized,
      });

      if (rateResult.blockedNow) {
        throw new AppError({
          status: 429,
          code: "RATE_LIMITED",
          message:
            "Muitas tentativas inválidas. Sua conta foi temporariamente bloqueada por 15 minutos.",
          retryAfterSeconds: rateResult.retryAfterSeconds,
        });
      }

      throw new AppError({
        status: 401,
        code: "INVALID_CREDENTIALS",
        message: "E-mail ou senha inválidos.",
      });
    }

    await this.rateLimit.resetLoginFailures(email, context.ipAnonymized);

    const { rawToken } = await this.sessionService.createSession({
      userId: user.id,
      ipAnonymized: context.ipAnonymized,
      userAgent: context.userAgent,
    });

    await this.audit.log({
      userId: user.id,
      eventType: "LOGIN_SUCCESS",
      ipAnonymized: context.ipAnonymized,
    });

    return {
      user: toPublicUserDto(user),
      rawSessionToken: rawToken,
    };
  }

  async logout(
    rawSessionToken: string | undefined | null,
    ipAnonymized: string | null
  ): Promise<void> {
    const userId = await this.sessionService.revokeSession(rawSessionToken);
    if (userId) {
      await this.audit.log({
        userId,
        eventType: "LOGOUT",
        ipAnonymized,
      });
    }
  }
}
