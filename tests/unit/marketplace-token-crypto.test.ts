import { afterEach, describe, expect, it } from "vitest";
import {
  decryptMarketplaceToken,
  encryptMarketplaceToken,
  hashOAuthState,
  parseEncryptionKey,
} from "@/lib/crypto/tokens";
import { getMarketplaceEncryptionKey, resetEnvCacheForTests } from "@/lib/env";

const TEST_KEY_HEX =
  "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";

describe("Criptografia AES-256-GCM de tokens OAuth e state hash (RF-02, RNF Segurança)", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalKey = process.env.MARKETPLACE_ENCRYPTION_KEY;

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
    if (originalKey === undefined) {
      delete process.env.MARKETPLACE_ENCRYPTION_KEY;
    } else {
      process.env.MARKETPLACE_ENCRYPTION_KEY = originalKey;
    }
    resetEnvCacheForTests();
  });

  it("cifra e decifra tokens OAuth mantendo sigilo e IV aleatório", () => {
    const token = "APP_USR-secret-access-token-123456";
    const c1 = encryptMarketplaceToken(token, TEST_KEY_HEX);
    const c2 = encryptMarketplaceToken(token, TEST_KEY_HEX);

    expect(c1).toMatch(/^v1:/);
    expect(c1).not.toContain(token);
    expect(c1).not.toBe(c2);
    expect(decryptMarketplaceToken(c1, TEST_KEY_HEX)).toBe(token);
    expect(decryptMarketplaceToken(c2, TEST_KEY_HEX)).toBe(token);
  });

  it("rejeita payload adulterado, formato inválido ou chave malformada", () => {
    const encrypted = encryptMarketplaceToken("token-sensivel", TEST_KEY_HEX);
    const parts = encrypted.split(":");
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3].slice(0, -2)}AA`;

    expect(() => decryptMarketplaceToken(tampered, TEST_KEY_HEX)).toThrow();
    expect(() => decryptMarketplaceToken("v0:abc", TEST_KEY_HEX)).toThrow();
    expect(() => parseEncryptionKey("chave-curta")).toThrow();
  });

  it("exige MARKETPLACE_ENCRYPTION_KEY em produção (falha fechada)", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.MARKETPLACE_ENCRYPTION_KEY;
    resetEnvCacheForTests();

    expect(() => getMarketplaceEncryptionKey()).toThrow(
      /MARKETPLACE_ENCRYPTION_KEY obrigatória em produção/
    );
  });

  it("gera hash SHA-256 determinístico para state OAuth", () => {
    const h1 = hashOAuthState("state-aleatorio-1");
    const h2 = hashOAuthState("state-aleatorio-1");
    const h3 = hashOAuthState("state-aleatorio-2");

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
