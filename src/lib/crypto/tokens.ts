import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { getMarketplaceEncryptionKey } from "@/lib/env";

const TOKEN_FORMAT_VERSION = "v1";
const AES_ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

/**
 * Converte chave configurada (64 hex chars ou 32 bytes em base64) para Buffer de 32 bytes.
 */
export function parseEncryptionKey(rawKey: string): Buffer {
  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  const base64Decoded = Buffer.from(trimmed, "base64");
  if (base64Decoded.length === 32) {
    return base64Decoded;
  }

  throw new Error(
    "MARKETPLACE_ENCRYPTION_KEY inválida: forneça 64 caracteres hexadecimais ou base64 de 32 bytes."
  );
}

/**
 * Cifra tokens OAuth em repouso usando AES-256-GCM no formato versionado `v1:<iv>:<tag>:<cipher>`.
 */
export function encryptMarketplaceToken(
  plainText: string,
  keyOverride?: string
): string {
  if (!plainText) {
    throw new Error("Token OAuth vazio não pode ser cifrado.");
  }

  const key = parseEncryptionKey(keyOverride ?? getMarketplaceEncryptionKey());
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    TOKEN_FORMAT_VERSION,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

/**
 * Decifra token armazenado no formato `v1:<iv>:<tag>:<cipher>` validando tag de autenticidade.
 */
export function decryptMarketplaceToken(
  payload: string,
  keyOverride?: string
): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== TOKEN_FORMAT_VERSION) {
    throw new Error("Formato de token cifrado inválido.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const key = parseEncryptionKey(keyOverride ?? getMarketplaceEncryptionKey());
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");

  const decipher = createDecipheriv(AES_ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Gera hash SHA-256 hexadecimal do `state` OAuth para persistência segura e lookup rápido.
 */
export function hashOAuthState(rawState: string): string {
  return createHash("sha256").update(rawState).digest("hex");
}
