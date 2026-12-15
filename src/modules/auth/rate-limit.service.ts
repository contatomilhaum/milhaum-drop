import { sha256Hex } from "@/lib/crypto/passwords";
import { AppError } from "@/lib/http/error-response";
import type { AuthRepository } from "./types";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_BLOCK_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

const RESET_WINDOW_MS = 60 * 60 * 1000;
const RESET_COOLDOWN_MS = 60 * 1000;
const RESET_MAX_REQUESTS = 3;

export class RateLimitService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  private buildLoginKeys(emailNormalized: string, ipAnonymized: string | null): string[] {
    const keys = [`login:email:${sha256Hex(emailNormalized)}`];
    if (ipAnonymized) {
      keys.push(`login:ip:${ipAnonymized}`);
    }
    return keys;
  }

  async assertLoginAllowed(
    emailNormalized: string,
    ipAnonymized: string | null
  ): Promise<void> {
    const now = this.nowProvider();
    const keys = this.buildLoginKeys(emailNormalized, ipAnonymized);

    for (const key of keys) {
      const bucket = await this.repo.getRateLimitBucket(key);
      if (bucket?.blockedUntil && bucket.blockedUntil > now) {
        const retryAfterSeconds = Math.ceil(
          (bucket.blockedUntil.getTime() - now.getTime()) / 1000
        );
        throw new AppError({
          status: 429,
          code: "RATE_LIMITED",
          message: `Muitas tentativas inválidas. Aguarde ${Math.ceil(retryAfterSeconds / 60)} minuto(s) para tentar novamente.`,
          retryAfterSeconds,
        });
      }
    }
  }

  /**
   * Registra falha de login e retorna true caso o bloqueio de 15 minutos tenha acabado de ser ativado.
   */
  async recordLoginFailure(
    emailNormalized: string,
    ipAnonymized: string | null
  ): Promise<{ blockedNow: boolean; retryAfterSeconds?: number }> {
    const now = this.nowProvider();
    const keys = this.buildLoginKeys(emailNormalized, ipAnonymized);
    let blockedNow = false;
    let maxRetrySeconds = 0;

    for (const key of keys) {
      const existing = await this.repo.getRateLimitBucket(key);
      const windowExpired =
        !existing ||
        now.getTime() - existing.windowStartedAt.getTime() > LOGIN_WINDOW_MS;

      const attempts = windowExpired ? 1 : existing.attempts + 1;
      const windowStartedAt = windowExpired ? now : existing.windowStartedAt;
      const shouldBlock = attempts > LOGIN_MAX_FAILURES;
      const blockedUntil = shouldBlock
        ? new Date(now.getTime() + LOGIN_BLOCK_MS)
        : null;

      await this.repo.upsertRateLimitBucket({
        key,
        attempts,
        windowStartedAt,
        blockedUntil,
      });

      if (shouldBlock && blockedUntil) {
        blockedNow = true;
        maxRetrySeconds = Math.max(
          maxRetrySeconds,
          Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000)
        );
      }
    }

    return blockedNow
      ? { blockedNow: true, retryAfterSeconds: maxRetrySeconds }
      : { blockedNow: false };
  }

  async resetLoginFailures(
    emailNormalized: string,
    ipAnonymized: string | null
  ): Promise<void> {
    const keys = this.buildLoginKeys(emailNormalized, ipAnonymized);
    for (const key of keys) {
      await this.repo.deleteRateLimitBucket(key);
    }
  }

  async consumePasswordResetQuota(emailNormalized: string): Promise<void> {
    const now = this.nowProvider();
    const emailHash = sha256Hex(emailNormalized);
    const existing = await this.repo.getPasswordResetQuota(emailHash);

    if (existing) {
      const msSinceLast = now.getTime() - existing.lastSentAt.getTime();
      if (msSinceLast < RESET_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil(
          (RESET_COOLDOWN_MS - msSinceLast) / 1000
        );
        throw new AppError({
          status: 429,
          code: "PASSWORD_RESET_COOLDOWN",
          message: `Aguarde ${retryAfterSeconds} segundo(s) antes de solicitar um novo e-mail.`,
          retryAfterSeconds,
        });
      }

      const withinWindow =
        now.getTime() - existing.windowStartedAt.getTime() < RESET_WINDOW_MS;

      if (withinWindow && existing.requestCount >= RESET_MAX_REQUESTS) {
        const retryAfterSeconds = Math.ceil(
          (existing.windowStartedAt.getTime() + RESET_WINDOW_MS - now.getTime()) /
            1000
        );
        throw new AppError({
          status: 429,
          code: "PASSWORD_RESET_QUOTA_EXCEEDED",
          message:
            "Limite de 3 solicitações de redefinição de senha em 60 minutos atingido. Tente novamente mais tarde.",
          retryAfterSeconds,
        });
      }

      await this.repo.upsertPasswordResetQuota({
        emailHash,
        requestCount: withinWindow ? existing.requestCount + 1 : 1,
        windowStartedAt: withinWindow ? existing.windowStartedAt : now,
        lastSentAt: now,
      });
      return;
    }

    await this.repo.upsertPasswordResetQuota({
      emailHash,
      requestCount: 1,
      windowStartedAt: now,
      lastSentAt: now,
    });
  }
}
