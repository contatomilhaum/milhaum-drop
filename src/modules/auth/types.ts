export type AccessTier = "DEMO" | "ACTIVE";

export type UserRole = "USER" | "ADMIN";

export interface UserRecord {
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

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  lastSeenAt: Date;
  ipAnonymized: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface RateLimitBucketRecord {
  key: string;
  attempts: number;
  windowStartedAt: Date;
  blockedUntil: Date | null;
  updatedAt: Date;
}

export interface PasswordResetQuotaRecord {
  emailHash: string;
  requestCount: number;
  windowStartedAt: Date;
  lastSentAt: Date;
}

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  accessTier: AccessTier;
  role: UserRole;
  profileCompleted: boolean;
  temCpf: boolean;
}

export interface ProfileCompletenessDto {
  temCpf: boolean;
  profileCompleted: boolean;
  accessTier: AccessTier;
  missingFields: string[];
}

export interface ProfileDetailDto extends PublicUserDto {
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
  hasPassword: boolean;
  hasGoogle: boolean;
}

export type AuditEventType =
  | "REGISTER_SUCCESS"
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGIN_BLOCKED"
  | "GOOGLE_LOGIN_SUCCESS"
  | "GOOGLE_LINKED"
  | "GOOGLE_AUTH_FAILED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_GOOGLE_ONLY_NOTICE"
  | "PASSWORD_RESET_COMPLETED"
  | "PROFILE_COMPLETED"
  | "PROFILE_UPDATED"
  | "LOGOUT";

export interface AuditLogInput {
  userId?: string | null;
  eventType: AuditEventType;
  ipAnonymized?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface UpdateProfilePersistenceInput {
  name: string;
  cpf: string;
  phone: string;
  birthDate: Date;
  addressZip: string;
  addressStreet: string;
  addressNumber: string;
  addressComplement: string | null;
  addressNeighborhood: string;
  addressCity: string;
  addressState: string;
  profileCompleted: boolean;
}

export interface AuthRepository {
  findUserById(id: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByGoogleSub(googleSub: string): Promise<UserRecord | null>;
  findUserByCpf(cpf: string): Promise<UserRecord | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash?: string | null;
    googleSub?: string | null;
    accessTier?: AccessTier;
    role?: UserRole;
  }): Promise<UserRecord>;
  linkGoogleSub(userId: string, googleSub: string): Promise<UserRecord>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;
  updateUserProfile(
    userId: string,
    data: UpdateProfilePersistenceInput
  ): Promise<UserRecord>;

  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    lastSeenAt: Date;
    ipAnonymized: string | null;
    userAgent: string | null;
  }): Promise<SessionRecord>;
  findSessionWithUserByTokenHash(
    tokenHash: string
  ): Promise<{ session: SessionRecord; user: UserRecord } | null>;
  touchSession(
    sessionId: string,
    expiresAt: Date,
    lastSeenAt: Date
  ): Promise<void>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteAllUserSessions(userId: string): Promise<void>;

  createPasswordResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetTokenRecord>;
  findPasswordResetTokenByHash(
    tokenHash: string
  ): Promise<PasswordResetTokenRecord | null>;
  consumePasswordResetTokenAndUpdatePassword(input: {
    tokenId: string;
    userId: string;
    passwordHash: string;
    usedAt: Date;
  }): Promise<boolean>;

  getRateLimitBucket(key: string): Promise<RateLimitBucketRecord | null>;
  upsertRateLimitBucket(bucket: Omit<RateLimitBucketRecord, "updatedAt">): Promise<void>;
  deleteRateLimitBucket(key: string): Promise<void>;

  getPasswordResetQuota(
    emailHash: string
  ): Promise<PasswordResetQuotaRecord | null>;
  upsertPasswordResetQuota(quota: PasswordResetQuotaRecord): Promise<void>;

  createAuditLog(input: AuditLogInput): Promise<void>;
}
