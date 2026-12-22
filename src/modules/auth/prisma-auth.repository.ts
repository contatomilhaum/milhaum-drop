import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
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
} from "./types";

function mapPrismaError(err: unknown): never {
  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002"
  ) {
    const targets = Array.isArray(err.meta?.target)
      ? err.meta.target.join(",")
      : String(err.meta?.target ?? "");

    if (targets.includes("cpf")) {
      throw new AppError({
        status: 409,
        code: "CPF_ALREADY_EXISTS",
        field: "cpf",
        message: "Este CPF já está vinculado a outra conta.",
      });
    }
    if (targets.includes("email")) {
      throw new AppError({
        status: 409,
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
        message:
          "Já existe uma conta com este e-mail. Faça login ou recupere sua senha.",
      });
    }
    throw new AppError({
      status: 409,
      code: "UNIQUE_CONFLICT",
      message: "Já existe um registro com esses dados.",
    });
  }
  throw err;
}

export class PrismaAuthRepository implements AuthRepository {
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrisma();
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findUserByGoogleSub(googleSub: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { googleSub } });
  }

  async findUserByCpf(cpf: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { cpf } });
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash?: string | null;
    googleSub?: string | null;
    accessTier?: AccessTier;
    role?: UserRole;
  }): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash ?? null,
          googleSub: input.googleSub ?? null,
          accessTier: input.accessTier ?? "DEMO",
          role: input.role ?? "USER",
        },
      });
    } catch (err) {
      mapPrismaError(err);
    }
  }

  async linkGoogleSub(userId: string, googleSub: string): Promise<UserRecord> {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { googleSub },
      });
    } catch (err) {
      mapPrismaError(err);
    }
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  async updateUserProfile(
    userId: string,
    data: UpdateProfilePersistenceInput
  ): Promise<UserRecord> {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data,
      });
    } catch (err) {
      mapPrismaError(err);
    }
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    lastSeenAt: Date;
    ipAnonymized: string | null;
    userAgent: string | null;
  }): Promise<SessionRecord> {
    return this.prisma.session.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        lastSeenAt: input.lastSeenAt,
        ipAnonymized: input.ipAnonymized,
        userAgent: input.userAgent,
      },
    });
  }

  async findSessionWithUserByTokenHash(
    tokenHash: string
  ): Promise<{ session: SessionRecord; user: UserRecord } | null> {
    const record = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!record) {
      return null;
    }
    const { user, ...session } = record;
    return { session, user };
  }

  async touchSession(
    sessionId: string,
    expiresAt: Date,
    lastSeenAt: Date
  ): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { expiresAt, lastSeenAt },
    });
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  async deleteAllUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }

  async createPasswordResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetTokenRecord> {
    return this.prisma.passwordResetToken.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findPasswordResetTokenByHash(
    tokenHash: string
  ): Promise<PasswordResetTokenRecord | null> {
    return this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  }

  async consumePasswordResetTokenAndUpdatePassword(input: {
    tokenId: string;
    userId: string;
    passwordHash: string;
    usedAt: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.passwordResetToken.updateMany({
        where: {
          id: input.tokenId,
          usedAt: null,
          expiresAt: { gt: input.usedAt },
        },
        data: { usedAt: input.usedAt },
      });

      if (updated.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: input.userId },
        data: { passwordHash: input.passwordHash },
      });
      return true;
    });
  }

  async getRateLimitBucket(key: string): Promise<RateLimitBucketRecord | null> {
    return this.prisma.rateLimitBucket.findUnique({ where: { key } });
  }

  async upsertRateLimitBucket(
    bucket: Omit<RateLimitBucketRecord, "updatedAt">
  ): Promise<void> {
    await this.prisma.rateLimitBucket.upsert({
      where: { key: bucket.key },
      create: bucket,
      update: {
        attempts: bucket.attempts,
        windowStartedAt: bucket.windowStartedAt,
        blockedUntil: bucket.blockedUntil,
      },
    });
  }

  async deleteRateLimitBucket(key: string): Promise<void> {
    await this.prisma.rateLimitBucket.deleteMany({ where: { key } });
  }

  async getPasswordResetQuota(
    emailHash: string
  ): Promise<PasswordResetQuotaRecord | null> {
    return this.prisma.passwordResetQuota.findUnique({ where: { emailHash } });
  }

  async upsertPasswordResetQuota(
    quota: PasswordResetQuotaRecord
  ): Promise<void> {
    await this.prisma.passwordResetQuota.upsert({
      where: { emailHash: quota.emailHash },
      create: quota,
      update: {
        requestCount: quota.requestCount,
        windowStartedAt: quota.windowStartedAt,
        lastSentAt: quota.lastSentAt,
      },
    });
  }

  async createAuditLog(input: AuditLogInput): Promise<void> {
    await this.prisma.authAuditLog.create({
      data: {
        userId: input.userId ?? null,
        eventType: input.eventType,
        ipAnonymized: input.ipAnonymized ?? null,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
