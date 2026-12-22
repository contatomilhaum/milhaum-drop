import type { AdminUserEntity, AdminUserMaskedPiiDto } from "./types";

export function maskCpf(cpf: string | null | undefined): string | null {
  if (!cpf) return null;
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return "***.***.***-**";
  return `***.***.***-${digits.slice(9, 11)}`;
}

export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return "(**) *****-****";
  const last4 = digits.slice(-4);
  if (digits.length <= 10) {
    return `(**) ****-${last4}`;
  }
  return `(**) *****-${last4}`;
}

export function maskBirthDate(
  birthDate: Date | string | null | undefined
): string | null {
  if (!birthDate) return null;
  const iso =
    birthDate instanceof Date ? birthDate.toISOString() : String(birthDate);
  const yearMatch = /^(\d{4})/.exec(iso);
  if (!yearMatch) return "**/**/****";
  return `**/**/${yearMatch[1]}`;
}

export function maskAddress(input: {
  addressZip: string | null;
  addressStreet: string | null;
  addressCity: string | null;
  addressState: string | null;
}): string | null {
  const hasAny = Boolean(
    input.addressZip ||
      input.addressStreet ||
      input.addressCity ||
      input.addressState
  );
  if (!hasAny) return null;

  const city = input.addressCity?.trim();
  const state = input.addressState?.trim().toUpperCase();
  const location =
    city && state ? `${city} - ${state}` : city || state || "Endereço cadastrado";

  if (input.addressZip) {
    return `${location} (CEP *****-***)`;
  }
  return location;
}

export function toMaskedPiiDto(
  user: Pick<
    AdminUserEntity,
    | "cpf"
    | "phone"
    | "birthDate"
    | "addressZip"
    | "addressStreet"
    | "addressCity"
    | "addressState"
  >
): AdminUserMaskedPiiDto {
  return {
    cpf: maskCpf(user.cpf),
    phone: maskPhone(user.phone),
    birthDate: maskBirthDate(user.birthDate),
    address: maskAddress({
      addressZip: user.addressZip,
      addressStreet: user.addressStreet,
      addressCity: user.addressCity,
      addressState: user.addressState,
    }),
  };
}
