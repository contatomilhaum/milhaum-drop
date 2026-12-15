import { describe, expect, it, vi } from "vitest";
import { encryptMarketplaceToken } from "@/lib/crypto/tokens";
import { MarketplaceAuditService } from "@/modules/marketplaces/audit.service";
import { MarketplaceConnectionService } from "@/modules/marketplaces/connection.service";
import { MarketplaceTokenManager } from "@/modules/marketplaces/token-manager.service";
import {
  MarketplaceTokenRevokedError,
  type MarketplaceOAuthAdapter,
} from "@/modules/marketplaces/types";
import { InMemoryMarketplaceRepository } from "../helpers/in-memory-marketplace-repository";

describe("Renovação automática de tokens (single-flight), REAUTH_REQUIRED e desconexão (RF-04, RF-05)", () => {
  it("deduplica chamadas concorrentes (single-flight) ao renovar token próximo do vencimento", async () => {
    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);

    const { connection } = await repo.upsertUserConnection({
      userId: "u1",
      marketplace: "MERCADO_LIVRE",
      externalSellerId: "ml-50",
      storeName: "Loja 50",
      accessTokenEncrypted: encryptMarketplaceToken("old-acc"),
      refreshTokenEncrypted: encryptMarketplaceToken("old-ref"),
      tokenExpiresAt: new Date(Date.now() + 60_000), // dentro da janela de 5 min
      refreshExpiresAt: null,
    });

    const refreshSpy = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return {
        accessToken: "new-acc",
        refreshToken: "new-ref",
        expiresInSeconds: 7200,
      };
    });

    const adapter: MarketplaceOAuthAdapter = {
      channel: "MERCADO_LIVRE",
      isConfigured: () => true,
      buildAuthorizationUrl: () => "",
      exchangeCode: async () => ({
        accessToken: "",
        refreshToken: null,
        expiresInSeconds: 0,
      }),
      refreshAccessToken: refreshSpy,
      fetchSellerProfile: async () => ({
        externalSellerId: "ml-50",
        storeName: "Loja 50",
      }),
    };

    const manager = new MarketplaceTokenManager(
      repo,
      { MERCADO_LIVRE: adapter },
      audit
    );

    const [t1, t2] = await Promise.all([
      manager.getValidAccessToken(connection.id, "u1"),
      manager.getValidAccessToken(connection.id, "u1"),
    ]);

    expect(t1).toBe("new-acc");
    expect(t2).toBe("new-acc");
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it("transita para REAUTH_REQUIRED quando refresh token for revogado", async () => {
    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);

    const { connection } = await repo.upsertUserConnection({
      userId: "u1",
      marketplace: "SHOPEE",
      externalSellerId: "sp-99",
      storeName: "Loja 99",
      accessTokenEncrypted: encryptMarketplaceToken("old-acc"),
      refreshTokenEncrypted: encryptMarketplaceToken("revoked-ref"),
      tokenExpiresAt: new Date(Date.now() - 10_000),
      refreshExpiresAt: null,
    });

    const adapter: MarketplaceOAuthAdapter = {
      channel: "SHOPEE",
      isConfigured: () => true,
      buildAuthorizationUrl: () => "",
      exchangeCode: async () => ({
        accessToken: "",
        refreshToken: null,
        expiresInSeconds: 0,
      }),
      refreshAccessToken: async () => {
        throw new MarketplaceTokenRevokedError("Token revogado pelo vendedor");
      },
      fetchSellerProfile: async () => ({
        externalSellerId: "sp-99",
        storeName: "Loja 99",
      }),
    };

    const manager = new MarketplaceTokenManager(
      repo,
      { SHOPEE: adapter },
      audit
    );

    await expect(
      manager.getValidAccessToken(connection.id, "u1")
    ).rejects.toMatchObject({ status: 409, code: "MARKETPLACE_REAUTH_REQUIRED" });

    const updated = await repo.findConnectionById(connection.id);
    expect(updated?.status).toBe("REAUTH_REQUIRED");
    expect(updated?.lastError).toBeTruthy();
  });

  it("desconecta loja apagando tokens e preservando metadados históricos", async () => {
    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);
    const service = new MarketplaceConnectionService(repo, audit, []);

    const { connection } = await repo.upsertUserConnection({
      userId: "u1",
      marketplace: "TIKTOK_SHOP",
      externalSellerId: "tt-10",
      storeName: "Loja TT",
      accessTokenEncrypted: encryptMarketplaceToken("tt-acc"),
      refreshTokenEncrypted: encryptMarketplaceToken("tt-ref"),
      tokenExpiresAt: new Date(Date.now() + 3600_000),
      refreshExpiresAt: null,
    });

    const disconnected = await service.disconnect(
      connection.id,
      "u1",
      { confirm: true },
      "10.0.0.0"
    );

    expect(disconnected.status).toBe("DISCONNECTED");
    expect(disconnected.storeName).toBe("Loja TT");
    const raw = await repo.findConnectionById(connection.id);
    expect(raw?.accessTokenEncrypted).toBeNull();
    expect(raw?.refreshTokenEncrypted).toBeNull();
    expect(raw?.tokenExpiresAt).toBeNull();

    // Outro usuário não consegue desconectar nem editar apelido (404)
    await expect(
      service.updateLabel(connection.id, "u2", { customLabel: "Invasão" }, null)
    ).rejects.toMatchObject({ status: 404, code: "CONNECTION_NOT_FOUND" });
  });
});
