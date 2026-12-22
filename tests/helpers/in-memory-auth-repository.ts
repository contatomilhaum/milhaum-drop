import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/http/error-response";
import type {
  AccessTier,
  AuditLogInput,
  AuthRepository,
  PasswordResetQuotaRecord,
  PasswordResetTokenRecord,
  RateLimitBucketRecord,
  SessionRecord,
  UpdateProfilePersistenceInput,
  UserRecord,
  UserRole,
} from "@/modules/auth/types";

export class InMemoryAuthRepository implements AuthRepository {
  users: UserRecord[] = [];
  sessions: SessionRecord[] = [];
  passwordResetTokens: PasswordResetTokenRecord[] = [];
  rateLimitBuckets = new Map<string, RateLimitBucketRecord>();
  passwordResetQuotas = new Map<string, PasswordResetQuotaRecord>();
  auditLogs: AuditLogInput[] = [];

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findUserByGoogleSub(googleSub: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.googleSub === googleSub) ?? null;
  }

  async findUserByCpf(cpf: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.cpf === cpf) ?? null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash?: string | null;
    googleSub?: string | null;
    accessTier?: AccessTier;
    role?: UserRole;
  }): Promise<UserRecord> {
    if (this.users.some((u) => u.email === input.email)) {
      throw new AppError({
        status: 409,
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
        message: "Já existe uma conta com este e-mail.",
      });
    }
    const now = new Date();
    const user: UserRecord = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash ?? null,
      googleSub: input.googleSub ?? null,
      accessTier: input.accessTier ?? "DEMO",
      role: input.role ?? "USER",
      cpf: null,
      phone: null,
      birthDate: null,
      addressZip: null,
      addressStreet: null,
      addressNumber: null,
      addressComplement: null,
      addressNeighborhood: null,
      addressCity: null,
      addressState: null,
      profileCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return user;
  }

  async linkGoogleSub(userId: string, googleSub: string): Promise<UserRecord> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    user.googleSub = googleSub;
    user.updatedAt = new Date();
    return user;
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    user.passwordHash = passwordHash;
    user.updatedAt = new Date();
  }

  async updateUserProfile(
    userId: string,
    data: UpdateProfilePersistenceInput
  ): Promise<UserRecord> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    Object.assign(user, data, { updatedAt: new Date() });
    return user;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    lastSeenAt: Date;
    ipAnonymized: string | null;
    userAgent: string | null;
  }): Promise<SessionRecord> {
    const now = input.lastSeenAt;
    const session: SessionRecord = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      lastSeenAt: now,
      ipAnonymized: input.ipAnonymized,
      userAgent: input.userAgent,
      createdAt: now,
    };
    this.sessions.push(session);
    return session;
  }

  async findSessionWithUserByTokenHash(
    tokenHash: string
  ): Promise<{ session: SessionRecord; user: UserRecord } | null> {
    const session = this.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session) return null;
    const user = this.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return { session, user };
  }

  async touchSession(
    sessionId: string,
    expiresAt: Date,
    lastSeenAt: Date
  ): Promise<void> {
    const session = this.sessions.find((s) => s.id === sessionId);
    if (session) {
      session.expiresAt = expiresAt;
      session.lastSeenAt = lastSeenAt;
    }
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.sessions = this.sessions.filter((s) => s.tokenHash !== tokenHash);
  }

  async deleteAllUserSessions(userId: string): Promise<void> {
    this.sessions = this.sessions.filter((s) => s.userId !== userId);
  }

  async createPasswordResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetTokenRecord> {
    const record: PasswordResetTokenRecord = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.passwordResetTokens.push(record);
    return record;
  }

  async findPasswordResetTokenByHash(
    tokenHash: string
  ): Promise<PasswordResetTokenRecord | null> {
    return (
      this.passwordResetTokens.find((t) => t.tokenHash === tokenHash) ?? null
    );
  }

  async consumePasswordResetTokenAndUpdatePassword(input: {
    tokenId: string;
    userId: string;
    passwordHash: string;
    usedAt: Date;
  }): Promise<boolean> {
    const token = this.passwordResetTokens.find((t) => t.id === input.tokenId);
    if (!token || token.usedAt !== null || token.expiresAt <= input.usedAt) {
      return false;
    }
    token.usedAt = input.usedAt;
    await this.updateUserPassword(input.userId, input.passwordHash);
    return true;
  }

  async getRateLimitBucket(key: string): Promise<RateLimitBucketRecord | null> {
    return this.rateLimitBuckets.get(key) ?? null;
  }

  async upsertRateLimitBucket(
    bucket: Omit<RateLimitBucketRecord, "updatedAt">
  ): Promise<void> {
    this.rateLimitBuckets.set(bucket.key, {
      ...bucket,
      updatedAt: new Date(),
    });
  }

  async deleteRateLimitBucket(key: string): Promise<void> {
    this.rateLimitBuckets.delete(key);
  }

  async getPasswordResetQuota(
    emailHash: string
  ): Promise<PasswordResetQuotaRecord | null> {
    return this.passwordResetQuotas.get(emailHash) ?? null;
  }

  async upsertPasswordResetQuota(
    quota: PasswordResetQuotaRecord
  ): Promise<void> {
    this.passwordResetQuotas.set(quota.emailHash, quota);
  }

  async createAuditLog(input: AuditLogInput): Promise<void> {
    this.auditLogs.push(input);
  }
}
