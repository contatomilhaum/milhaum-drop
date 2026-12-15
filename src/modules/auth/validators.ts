import { z } from "zod";
import type { UserRecord } from "./types";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidCpf(rawCpf: string): boolean {
  const cpf = normalizeDigits(rawCpf);
  if (cpf.length !== 11) {
    return false;
  }
  if (/^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(cpf[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(cpf[9])) {
    return false;
  }

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(cpf[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(cpf[10]);
}

export function isValidZip(rawZip: string): boolean {
  return normalizeDigits(rawZip).length === 8;
}

export function isValidPhone(rawPhone: string): boolean {
  const digits = normalizeDigits(rawPhone);
  return digits.length >= 10 && digits.length <= 13;
}

export function parseBirthDate(rawDate: string, now = new Date()): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = rawDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (year < 1900) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (date >= todayUtc) {
    return null;
  }

  return date;
}

export function getMissingProfileFields(
  user: Pick<
    UserRecord,
    | "cpf"
    | "phone"
    | "birthDate"
    | "addressZip"
    | "addressStreet"
    | "addressNumber"
    | "addressNeighborhood"
    | "addressCity"
    | "addressState"
  >
): string[] {
  const checks: Array<[string, unknown]> = [
    ["cpf", user.cpf],
    ["phone", user.phone],
    ["birthDate", user.birthDate],
    ["addressZip", user.addressZip],
    ["addressStreet", user.addressStreet],
    ["addressNumber", user.addressNumber],
    ["addressNeighborhood", user.addressNeighborhood],
    ["addressCity", user.addressCity],
    ["addressState", user.addressState],
  ];
  return checks
    .filter(([, value]) => {
      if (value === null || value === undefined) return true;
      if (typeof value === "string") return value.trim().length === 0;
      return false;
    })
    .map(([field]) => field);
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo.")
    .max(150, "Nome muito longo."),
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z
    .string()
    .min(8, "A senha deve ter no mínimo 8 caracteres.")
    .max(128, "A senha pode ter no máximo 128 caracteres."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Token inválido."),
  newPassword: z
    .string()
    .min(8, "A nova senha deve ter no mínimo 8 caracteres.")
    .max(128, "A senha pode ter no máximo 128 caracteres."),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo.")
    .max(150, "Nome muito longo."),
  cpf: z
    .string()
    .trim()
    .refine(isValidCpf, "Informe um CPF válido com 11 dígitos."),
  phone: z
    .string()
    .trim()
    .refine(isValidPhone, "Informe um telefone válido com DDD."),
  birthDate: z
    .string()
    .trim()
    .refine(
      (value) => parseBirthDate(value) !== null,
      "Informe uma data de nascimento válida."
    ),
  address: z.object({
    zip: z
      .string()
      .trim()
      .refine(isValidZip, "Informe um CEP válido com 8 dígitos."),
    street: z.string().trim().min(2, "Informe o logradouro.").max(200),
    number: z.string().trim().min(1, "Informe o número.").max(30),
    complement: z.string().trim().max(100).optional().nullable(),
    neighborhood: z.string().trim().min(2, "Informe o bairro.").max(120),
    city: z.string().trim().min(2, "Informe a cidade.").max(120),
    state: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/, "Informe a UF com 2 letras."),
  }),
});
