import { AppError } from "@/lib/http/error-response";
import { AuditService } from "./audit.service";
import type {
  AuthRepository,
  ProfileCompletenessDto,
  ProfileDetailDto,
  PublicUserDto,
  UserRecord,
} from "./types";
import {
  getMissingProfileFields,
  normalizeDigits,
  parseBirthDate,
  updateProfileSchema,
} from "./validators";

export function toPublicUserDto(user: UserRecord): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    accessTier: user.accessTier,
    role: user.role,
    profileCompleted: user.profileCompleted,
    temCpf: Boolean(user.cpf && user.cpf.length === 11),
  };
}

export function toProfileDetailDto(user: UserRecord): ProfileDetailDto {
  return {
    ...toPublicUserDto(user),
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
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleSub),
  };
}

export class ProfileService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly audit: AuditService
  ) {}

  async getCompleteness(userId: string): Promise<ProfileCompletenessDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }
    const missingFields = getMissingProfileFields(user);
    return {
      temCpf: Boolean(user.cpf && user.cpf.length === 11),
      profileCompleted: user.profileCompleted && missingFields.length === 0,
      accessTier: user.accessTier,
      missingFields,
    };
  }

  async getProfile(userId: string): Promise<ProfileDetailDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }
    return toProfileDetailDto(user);
  }

  async updateProfile(
    userId: string,
    rawInput: unknown,
    ipAnonymized: string | null
  ): Promise<ProfileDetailDto> {
    const parsed = updateProfileSchema.parse(rawInput);
    const normalizedCpf = normalizeDigits(parsed.cpf);
    const normalizedPhone = normalizeDigits(parsed.phone);
    const normalizedZip = normalizeDigits(parsed.address.zip);
    const birthDate = parseBirthDate(parsed.birthDate);

    if (!birthDate) {
      throw new AppError({
        status: 400,
        code: "INVALID_BIRTH_DATE",
        field: "birthDate",
        message: "Informe uma data de nascimento válida.",
      });
    }

    const currentUser = await this.repo.findUserById(userId);
    if (!currentUser) {
      throw new AppError({
        status: 404,
        code: "USER_NOT_FOUND",
        message: "Usuário não encontrado.",
      });
    }

    const ownerByCpf = await this.repo.findUserByCpf(normalizedCpf);
    if (ownerByCpf && ownerByCpf.id !== userId) {
      throw new AppError({
        status: 409,
        code: "CPF_ALREADY_EXISTS",
        field: "cpf",
        message: "Este CPF já está vinculado a outra conta.",
      });
    }

    const updated = await this.repo.updateUserProfile(userId, {
      name: parsed.name.trim(),
      cpf: normalizedCpf,
      phone: normalizedPhone,
      birthDate,
      addressZip: normalizedZip,
      addressStreet: parsed.address.street.trim(),
      addressNumber: parsed.address.number.trim(),
      addressComplement: parsed.address.complement?.trim() || null,
      addressNeighborhood: parsed.address.neighborhood.trim(),
      addressCity: parsed.address.city.trim(),
      addressState: parsed.address.state.trim().toUpperCase(),
      profileCompleted: true,
    });

    await this.audit.log({
      userId,
      eventType: currentUser.profileCompleted
        ? "PROFILE_UPDATED"
        : "PROFILE_COMPLETED",
      ipAnonymized,
    });

    return toProfileDetailDto(updated);
  }

  /**
   * Trava operacional para recursos que exigem assinatura ativa (RF-09).
   */
  assertActiveSubscription(user: Pick<UserRecord, "accessTier">): void {
    if (user.accessTier !== "ACTIVE") {
      throw new AppError({
        status: 403,
        code: "SUBSCRIPTION_REQUIRED",
        message:
          "Sua conta está em modo demonstração. Ative uma assinatura para conectar lojas, publicar anúncios ou operar pedidos.",
      });
    }
  }
}
