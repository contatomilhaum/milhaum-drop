import { generateOpaqueToken, sha256Hex } from "@/lib/crypto/passwords";
import type { AuthRepository, SessionRecord, UserRecord } from "./types";

export const SESSION_COOKIE_NAME = "milhaum_session";
export const SESSION_TTL_DAYS = 30;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
export const SESSION_TTL_SECONDS = SESSION_TTL_DAYS * 24 * 60 * 60;
const SLIDING_REFRESH_INTERVAL_MS = 60 * 60 * 1000;

export class SessionService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async createSession(params: {
    userId: string;
    ipAnonymized: string | null;
    userAgent: string | null;
  }): Promise<{ rawToken: string; session: SessionRecord }> {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const now = this.nowProvider();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    const session = await this.repo.createSession({
      userId: params.userId,
      tokenHash,
      expiresAt,
      lastSeenAt: now,
      ipAnonymized: params.ipAnonymized,
      userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
    });

    return { rawToken, session };
  }

  async validateAndRefreshSession(
    rawToken: string | undefined | null
  ): Promise<{ session: SessionRecord; user: UserRecord; refreshed: boolean } | null> {
    if (!rawToken) {
      return null;
    }

    const tokenHash = sha256Hex(rawToken);
    const found = await this.repo.findSessionWithUserByTokenHash(tokenHash);
    if (!found) {
      return null;
    }

    const now = this.nowProvider();
    if (found.session.expiresAt <= now) {
      await this.repo.deleteSessionByTokenHash(tokenHash);
      return null;
    }

    const msSinceLastSeen = now.getTime() - found.session.lastSeenAt.getTime();
    let refreshed = false;
    let updatedSession = found.session;

    if (msSinceLastSeen >= SLIDING_REFRESH_INTERVAL_MS) {
      const nextExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);
      await this.repo.touchSession(found.session.id, nextExpiresAt, now);
      updatedSession = {
        ...found.session,
        expiresAt: nextExpiresAt,
        lastSeenAt: now,
      };
      refreshed = true;
    }

    return {
      session: updatedSession,
      user: found.user,
      refreshed,
    };
  }

  async revokeSession(rawToken: string | undefined | null): Promise<string | null> {
    if (!rawToken) {
      return null;
    }
    const tokenHash = sha256Hex(rawToken);
    const found = await this.repo.findSessionWithUserByTokenHash(tokenHash);
    await this.repo.deleteSessionByTokenHash(tokenHash);
    return found?.user.id ?? null;
  }
}
