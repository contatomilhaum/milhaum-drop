import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/http/error-response";
import type {
  AdminAuditLogInput,
  AdminOverviewDto,
  AdminRepository,
  AdminUserDetailRecord,
  AdminUserEntity,
  AdminUsersListQuery,
} from "./types";
import type { AccessTier, UserRole } from "@/modules/auth/types";

const ADMIN_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  googleSub: true,
  accessTier: true,
  role: true,
  cpf: true,
  phone: true,
  birthDate: true,
  addressZip: true,
  addressStreet: true,
  addressNumber: true,
  addressComplement: true,
  addressNeighborhood: true,
  addressCity: true,
  addressState: true,
  profileCompleted: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaAdminRepository implements AdminRepository {
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrisma();
  }

  async getOverviewCounts(): Promise<AdminOverviewDto> {
    const [totalUsers, activeTierUsers, demoTierUsers, adminUsers] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { accessTier: "ACTIVE" } }),
        this.prisma.user.count({ where: { accessTier: "DEMO" } }),
        this.prisma.user.count({ where: { role: "ADMIN" } }),
      ]);

    return {
      totalUsers,
      activeTierUsers,
      demoTierUsers,
      adminUsers,
    };
  }

  async listUsers(query: AdminUsersListQuery): Promise<{
    items: AdminUserEntity[];
    total: number;
  }> {
    const where: Prisma.UserWhereInput = {};

    if (query.accessTier !== "ALL") {
      where.accessTier = query.accessTier;
    }

    if (query.role !== "ALL") {
      where.role = query.role;
    }

    if (query.q.length > 0) {
      where.OR = [
        { name: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ];
    }

    const skip = (query.page - 1) * query.pageSize;

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: ADMIN_USER_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  async findUserDetailById(
    userId: string
  ): Promise<AdminUserDetailRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: ADMIN_USER_SELECT,
    });

    if (!user) return null;

    const [marketplaceConnections, catalogListings, supplierOrders] =
      await Promise.all([
        this.prisma.marketplaceConnection.count({ where: { userId } }),
        this.prisma.catalogListing.count({
          where: { userId, deletedAt: null },
        }),
        this.prisma.supplierOrder.count({ where: { userId } }),
      ]);

    return {
      user,
      counts: {
        marketplaceConnections,
        catalogListings,
        supplierOrders,
      },
    };
  }

  async revealUserPiiAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    ipAnonymized: string | null;
  }): Promise<AdminUserEntity | null> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: params.targetUserId },
        select: ADMIN_USER_SELECT,
      });

      if (!user) return null;

      await tx.adminAuditLog.create({
        data: {
          actorUserId: params.actorUserId,
          targetUserId: params.targetUserId,
          eventType: "ADMIN_USER_PII_REVEALED",
          ipAnonymized: params.ipAnonymized,
          metadata: {
            hasCpf: Boolean(user.cpf),
            hasPhone: Boolean(user.phone),
            hasBirthDate: Boolean(user.birthDate),
            hasAddress: Boolean(
              user.addressZip ||
                user.addressStreet ||
                user.addressCity ||
                user.addressState
            ),
          },
        },
      });

      return user;
    });
  }

  async updateUserAccessTierAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    accessTier: AccessTier;
    reason: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    user: AdminUserEntity;
    previousAccessTier: AccessTier;
    changed: boolean;
  } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: params.targetUserId },
        select: ADMIN_USER_SELECT,
      });

      if (!existing) return null;

      const previousAccessTier = existing.accessTier;
      if (previousAccessTier === params.accessTier) {
        return {
          user: existing,
          previousAccessTier,
          changed: false,
        };
      }

      const updated = await tx.user.update({
        where: { id: params.targetUserId },
        data: { accessTier: params.accessTier },
        select: ADMIN_USER_SELECT,
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: params.actorUserId,
          targetUserId: params.targetUserId,
          eventType: "ADMIN_USER_TIER_CHANGED",
          ipAnonymized: params.ipAnonymized,
          metadata: {
            previousTier: previousAccessTier,
            nextTier: params.accessTier,
            reason: params.reason,
          },
        },
      });

      return {
        user: updated,
        previousAccessTier,
        changed: true,
      };
    });
  }

  async updateUserRoleAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    role: UserRole;
    reason: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    user: AdminUserEntity;
    previousRole: UserRole;
    changed: boolean;
  } | null> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.user.findUnique({
            where: { id: params.targetUserId },
            select: ADMIN_USER_SELECT,
          });

          if (!existing) return null;

          const previousRole = existing.role;
          if (previousRole === params.role) {
            return {
              user: existing,
              previousRole,
              changed: false,
            };
          }

          if (previousRole === "ADMIN" && params.role === "USER") {
            if (params.actorUserId === params.targetUserId) {
              throw new AppError({
                status: 409,
                code: "SELF_DEMOTION_NOT_ALLOWED",
                message: "Você não pode remover o próprio papel de administrador.",
              });
            }

            const adminCount = await tx.user.count({
              where: { role: "ADMIN" },
            });
            if (adminCount <= 1) {
              throw new AppError({
                status: 409,
                code: "LAST_ADMIN_PROTECTED",
                message:
                  "A plataforma precisa manter pelo menos um administrador ativo.",
              });
            }
          }

          const updated = await tx.user.update({
            where: { id: params.targetUserId },
            data: { role: params.role },
            select: ADMIN_USER_SELECT,
          });

          await tx.adminAuditLog.create({
            data: {
              actorUserId: params.actorUserId,
              targetUserId: params.targetUserId,
              eventType: "ADMIN_USER_ROLE_CHANGED",
              ipAnonymized: params.ipAnonymized,
              metadata: {
                previousRole,
                nextRole: params.role,
                reason: params.reason,
              },
            },
          });

          return {
            user: updated,
            previousRole,
            changed: true,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2034"
      ) {
        throw new AppError({
          status: 409,
          code: "LAST_ADMIN_PROTECTED",
          message:
            "Conflito concorrente ao alterar papel administrativo. Atualize a tela e tente novamente.",
        });
      }
      throw err;
    }
  }

  async createAuditLog(entry: AdminAuditLogInput): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: {
        actorUserId: entry.actorUserId ?? null,
        targetUserId: entry.targetUserId ?? null,
        eventType: entry.eventType,
        ipAnonymized: entry.ipAnonymized ?? null,
        metadata: entry.metadata ?? undefined,
      },
    });
  }
}
