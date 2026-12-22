import { AppError } from "@/lib/http/error-response";
import { toMaskedPiiDto } from "./masking";
import {
  adminUpdateAccessTierSchema,
  adminUpdateRoleSchema,
  adminUserIdParamSchema,
  adminUsersListQuerySchema,
  type AdminOverviewDto,
  type AdminRepository,
  type AdminUserDetailDto,
  type AdminUserEntity,
  type AdminUserListItemDto,
  type AdminUserPiiRevealDto,
  type AdminUserRoleUpdateResultDto,
  type AdminUserTierUpdateResultDto,
  type AdminUsersPageDto,
} from "./types";

function toAdminUserListItemDto(user: AdminUserEntity): AdminUserListItemDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    accessTier: user.accessTier,
    role: user.role,
    profileCompleted: user.profileCompleted,
    temCpf: Boolean(user.cpf && user.cpf.length === 11),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export class AdminService {
  constructor(private readonly repo: AdminRepository) {}

  async getOverview(): Promise<AdminOverviewDto> {
    return this.repo.getOverviewCounts();
  }

  async listUsers(rawQuery: unknown): Promise<AdminUsersPageDto> {
    const parsed = adminUsersListQuerySchema.parse(rawQuery);
    const { items, total } = await this.repo.listUsers(parsed);
    const totalPages = Math.max(1, Math.ceil(total / parsed.pageSize));

    return {
      items: items.map(toAdminUserListItemDto),
      total,
      page: parsed.page,
      pageSize: parsed.pageSize,
      totalPages,
    };
  }

  async getUserDetail(rawUserId: string): Promise<AdminUserDetailDto> {
    const userId = adminUserIdParamSchema.parse(rawUserId);
    const record = await this.repo.findUserDetailById(userId);
    if (!record) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }

    return {
      ...toAdminUserListItemDto(record.user),
      hasPassword: Boolean(record.user.passwordHash),
      hasGoogle: Boolean(record.user.googleSub),
      counts: record.counts,
      piiMasked: toMaskedPiiDto(record.user),
    };
  }

  async revealUserPii(params: {
    actorUserId: string;
    rawUserId: string;
    ipAnonymized: string | null;
  }): Promise<AdminUserPiiRevealDto> {
    const targetUserId = adminUserIdParamSchema.parse(params.rawUserId);
    const user = await this.repo.revealUserPiiAndAudit({
      actorUserId: params.actorUserId,
      targetUserId,
      ipAnonymized: params.ipAnonymized,
    });
    if (!user) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }

    return {
      userId: user.id,
      revealedAt: new Date().toISOString(),
      cpf: user.cpf,
      phone: user.phone,
      birthDate: user.birthDate
        ? user.birthDate.toISOString().slice(0, 10)
        : null,
      address: {
        zip: user.addressZip,
        street: user.addressStreet,
        number: user.addressNumber,
        complement: user.addressComplement,
        neighborhood: user.addressNeighborhood,
        city: user.addressCity,
        state: user.addressState,
      },
    };
  }

  async updateAccessTier(params: {
    actorUserId: string;
    rawUserId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminUserTierUpdateResultDto> {
    const targetUserId = adminUserIdParamSchema.parse(params.rawUserId);
    const parsed = adminUpdateAccessTierSchema.parse(params.rawInput);

    const result = await this.repo.updateUserAccessTierAndAudit({
      actorUserId: params.actorUserId,
      targetUserId,
      accessTier: parsed.accessTier,
      reason: parsed.reason,
      ipAnonymized: params.ipAnonymized,
    });

    if (!result) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }

    return {
      id: result.user.id,
      accessTier: result.user.accessTier,
      previousAccessTier: result.previousAccessTier,
      changed: result.changed,
      updatedAt: result.user.updatedAt.toISOString(),
    };
  }

  async updateRole(params: {
    actorUserId: string;
    rawUserId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminUserRoleUpdateResultDto> {
    const targetUserId = adminUserIdParamSchema.parse(params.rawUserId);
    const parsed = adminUpdateRoleSchema.parse(params.rawInput);

    if (params.actorUserId === targetUserId && parsed.role === "USER") {
      throw new AppError({
        status: 409,
        code: "SELF_DEMOTION_NOT_ALLOWED",
        message: "Você não pode remover o próprio papel de administrador.",
      });
    }

    const result = await this.repo.updateUserRoleAndAudit({
      actorUserId: params.actorUserId,
      targetUserId,
      role: parsed.role,
      reason: parsed.reason,
      ipAnonymized: params.ipAnonymized,
    });

    if (!result) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }

    return {
      id: result.user.id,
      role: result.user.role,
      previousRole: result.previousRole,
      changed: result.changed,
      updatedAt: result.user.updatedAt.toISOString(),
    };
  }

  async logAccessDenied(params: {
    actorUserId: string | null;
    route: string;
    ipAnonymized: string | null;
  }): Promise<void> {
    try {
      await this.repo.createAuditLog({
        actorUserId: params.actorUserId,
        targetUserId: null,
        eventType: "ADMIN_ACCESS_DENIED",
        ipAnonymized: params.ipAnonymized,
        metadata: { route: params.route },
      });
    } catch {
      // Não impede o bloqueio de acesso caso a gravação de auditoria falhe
    }
  }
}
