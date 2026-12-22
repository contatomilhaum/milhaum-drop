import { AppError } from "@/lib/http/error-response";
import type {
  AdminAuditLogInput,
  AdminOverviewDto,
  AdminRepository,
  AdminUserDetailRecord,
  AdminUserEntity,
  AdminUsersListQuery,
} from "@/modules/admin/types";
import type { AccessTier, UserRole } from "@/modules/auth/types";

export class InMemoryAdminRepository implements AdminRepository {
  users: AdminUserEntity[] = [];
  auditLogs: AdminAuditLogInput[] = [];
  countsByUserId = new Map<
    string,
    {
      marketplaceConnections: number;
      catalogListings: number;
      supplierOrders: number;
    }
  >();

  async getOverviewCounts(): Promise<AdminOverviewDto> {
    return {
      totalUsers: this.users.length,
      activeTierUsers: this.users.filter((u) => u.accessTier === "ACTIVE")
        .length,
      demoTierUsers: this.users.filter((u) => u.accessTier === "DEMO").length,
      adminUsers: this.users.filter((u) => u.role === "ADMIN").length,
    };
  }

  async listUsers(query: AdminUsersListQuery): Promise<{
    items: AdminUserEntity[];
    total: number;
  }> {
    const qLower = query.q.toLowerCase();
    const filtered = this.users
      .filter((u) => {
        if (query.accessTier !== "ALL" && u.accessTier !== query.accessTier) {
          return false;
        }
        if (query.role !== "ALL" && u.role !== query.role) {
          return false;
        }
        if (qLower.length > 0) {
          const matchName = u.name.toLowerCase().includes(qLower);
          const matchEmail = u.email.toLowerCase().includes(qLower);
          if (!matchName && !matchEmail) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
    };
  }

  async findUserDetailById(
    userId: string
  ): Promise<AdminUserDetailRecord | null> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return null;
    const counts = this.countsByUserId.get(userId) ?? {
      marketplaceConnections: 0,
      catalogListings: 0,
      supplierOrders: 0,
    };
    return { user, counts };
  }

  async revealUserPiiAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    ipAnonymized: string | null;
  }): Promise<AdminUserEntity | null> {
    const user = this.users.find((u) => u.id === params.targetUserId);
    if (!user) return null;

    this.auditLogs.push({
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
    });
    return user;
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
    const idx = this.users.findIndex((u) => u.id === params.targetUserId);
    if (idx === -1) return null;
    const existing = this.users[idx];
    const previousAccessTier = existing.accessTier;
    if (previousAccessTier === params.accessTier) {
      return { user: existing, previousAccessTier, changed: false };
    }

    const updated: AdminUserEntity = {
      ...existing,
      accessTier: params.accessTier,
      updatedAt: new Date(),
    };
    this.users[idx] = updated;
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      targetUserId: params.targetUserId,
      eventType: "ADMIN_USER_TIER_CHANGED",
      ipAnonymized: params.ipAnonymized,
      metadata: {
        previousTier: previousAccessTier,
        nextTier: params.accessTier,
        reason: params.reason,
      },
    });

    return { user: updated, previousAccessTier, changed: true };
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
    const idx = this.users.findIndex((u) => u.id === params.targetUserId);
    if (idx === -1) return null;
    const existing = this.users[idx];
    const previousRole = existing.role;
    if (previousRole === params.role) {
      return { user: existing, previousRole, changed: false };
    }

    if (previousRole === "ADMIN" && params.role === "USER") {
      if (params.actorUserId === params.targetUserId) {
        throw new AppError({
          status: 409,
          code: "SELF_DEMOTION_NOT_ALLOWED",
          message: "Você não pode remover o próprio papel de administrador.",
        });
      }
      const adminCount = this.users.filter((u) => u.role === "ADMIN").length;
      if (adminCount <= 1) {
        throw new AppError({
          status: 409,
          code: "LAST_ADMIN_PROTECTED",
          message:
            "A plataforma precisa manter pelo menos um administrador ativo.",
        });
      }
    }

    const updated: AdminUserEntity = {
      ...existing,
      role: params.role,
      updatedAt: new Date(),
    };
    this.users[idx] = updated;
    this.auditLogs.push({
      actorUserId: params.actorUserId,
      targetUserId: params.targetUserId,
      eventType: "ADMIN_USER_ROLE_CHANGED",
      ipAnonymized: params.ipAnonymized,
      metadata: {
        previousRole,
        nextRole: params.role,
        reason: params.reason,
      },
    });

    return { user: updated, previousRole, changed: true };
  }

  async createAuditLog(entry: AdminAuditLogInput): Promise<void> {
    this.auditLogs.push(entry);
  }
}
