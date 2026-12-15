import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_BYTES = 16;

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(SCRYPT_SALT_BYTES).toString("hex");
  const derivedKey = (await scryptAsync(
    plainPassword,
    salt,
    SCRYPT_KEY_LENGTH
  )) as Buffer;
  return `scrypt:${salt}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) {
    return false;
  }

  const expectedBuffer = Buffer.from(hashHex, "hex");
  const derivedKey = (await scryptAsync(
    plainPassword,
    salt,
    expectedBuffer.length
  )) as Buffer;

  if (derivedKey.length !== expectedBuffer.length) {
    return false;
  }
  return timingSafeEqual(derivedKey, expectedBuffer);
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
