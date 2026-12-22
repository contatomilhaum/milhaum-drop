import { z } from "zod";
import type { AccessTier, UserRole } from "@/modules/auth/types";

export type AdminAuditEventType =
  | "ADMIN_ACCESS_DENIED"
  | "ADMIN_USER_TIER_CHANGED"
  | "ADMIN_USER_ROLE_CHANGED"
  | "ADMIN_USER_PII_REVEALED"
  | "ADMIN_ROLE_PROMOTED_CLI";

export interface AdminOverviewDto {
  totalUsers: number;
  activeTierUsers: number;
  demoTierUsers: number;
  adminUsers: number;
}

export interface AdminUserListItemDto {
  id: string;
  name: string;
  email: string;
  accessTier: AccessTier;
  role: UserRole;
  profileCompleted: boolean;
  temCpf: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUsersPageDto {
  items: AdminUserListItemDto[];
  total: number;
  page: number;
  pageSize: 10 | 20 | 50;
  totalPages: number;
}

export interface AdminUserMaskedPiiDto {
  cpf: string | null;
  phone: string | null;
  birthDate: string | null;
  address: string | null;
}

export interface AdminUserDetailDto extends AdminUserListItemDto {
  hasPassword: boolean;
  hasGoogle: boolean;
  counts: {
    marketplaceConnections: number;
    catalogListings: number;
    supplierOrders: number;
  };
  piiMasked: AdminUserMaskedPiiDto;
}

export interface AdminUserPiiRevealDto {
  userId: string;
  revealedAt: string;
  cpf: string | null;
  phone: string | null;
  birthDate: string | null;
  address: {
    zip: string | null;
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
  };
}

export interface AdminUserTierUpdateResultDto {
  id: string;
  accessTier: AccessTier;
  previousAccessTier: AccessTier;
  changed: boolean;
  updatedAt: string;
}

export interface AdminUserRoleUpdateResultDto {
  id: string;
  role: UserRole;
  previousRole: UserRole;
  changed: boolean;
  updatedAt: string;
}

export interface AdminUserEntity {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  googleSub: string | null;
  accessTier: AccessTier;
  role: UserRole;
  cpf: string | null;
  phone: string | null;
  birthDate: Date | null;
  addressZip: string | null;
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressNeighborhood: string | null;
  addressCity: string | null;
  addressState: string | null;
  profileCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminUserDetailRecord {
  user: AdminUserEntity;
  counts: {
    marketplaceConnections: number;
    catalogListings: number;
    supplierOrders: number;
  };
}

export interface AdminAuditLogInput {
  actorUserId?: string | null;
  targetUserId?: string | null;
  eventType: AdminAuditEventType;
  ipAnonymized?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AdminUsersListQuery {
  q: string;
  accessTier: "ALL" | AccessTier;
  role: "ALL" | UserRole;
  page: number;
  pageSize: 10 | 20 | 50;
}

export interface AdminRepository {
  getOverviewCounts(): Promise<AdminOverviewDto>;
  listUsers(query: AdminUsersListQuery): Promise<{
    items: AdminUserEntity[];
    total: number;
  }>;
  findUserDetailById(userId: string): Promise<AdminUserDetailRecord | null>;
  revealUserPiiAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    ipAnonymized: string | null;
  }): Promise<AdminUserEntity | null>;
  updateUserAccessTierAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    accessTier: AccessTier;
    reason: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    user: AdminUserEntity;
    previousAccessTier: AccessTier;
    changed: boolean;
  } | null>;
  updateUserRoleAndAudit(params: {
    actorUserId: string;
    targetUserId: string;
    role: UserRole;
    reason: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    user: AdminUserEntity;
    previousRole: UserRole;
    changed: boolean;
  } | null>;
  createAuditLog(entry: AdminAuditLogInput): Promise<void>;
}

export const adminUserIdParamSchema = z
  .string({ required_error: "Identificador de usuário obrigatório." })
  .uuid("Identificador de usuário inválido.");

export const adminUsersListQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : ""))
    .refine((v) => v.length <= 120, {
      message: "A busca deve ter no máximo 120 caracteres.",
    }),
  accessTier: z.enum(["ALL", "DEMO", "ACTIVE"]).default("ALL"),
  role: z.enum(["ALL", "USER", "ADMIN"]).default("ALL"),
  page: z.coerce.number().int().min(1, "Página inválida.").default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((v): v is 10 | 20 | 50 => v === 10 || v === 20 || v === 50, {
      message: "O tamanho da página deve ser 10, 20 ou 50.",
    })
    .default(20),
});

const optionalReasonSchema = z
  .string()
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null) return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((v) => v === null || v.length <= 300, {
    message: "A justificativa deve ter no máximo 300 caracteres.",
  });

export const adminUpdateAccessTierSchema = z.object({
  accessTier: z.enum(["DEMO", "ACTIVE"], {
    required_error: "Informe o nível de acesso.",
    invalid_type_error: "Nível de acesso inválido.",
  }),
  reason: optionalReasonSchema,
});

export const adminUpdateRoleSchema = z.object({
  role: z.enum(["USER", "ADMIN"], {
    required_error: "Informe o papel do usuário.",
    invalid_type_error: "Papel inválido.",
  }),
  reason: optionalReasonSchema,
});
