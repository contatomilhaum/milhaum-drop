import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptMarketplaceToken } from "@/lib/crypto/tokens";
import { resetEnvCacheForTests } from "@/lib/env";
import { MarketplaceAuditService } from "@/modules/marketplaces/audit.service";
import { MarketplaceOAuthService } from "@/modules/marketplaces/oauth.service";
import type {
  MarketplaceChannel,
  MarketplaceOAuthAdapter,
  MarketplaceSyncHook,
} from "@/modules/marketplaces/types";
import { InMemoryMarketplaceRepository } from "../helpers/in-memory-marketplace-repository";

function createFakeAdapter(
  channel: MarketplaceChannel,
  sellerId = "seller-100",
  storeName = "Loja Teste"
): MarketplaceOAuthAdapter {
  return {
    channel,
    isConfigured: () => true,
    buildAuthorizationUrl: ({ state, redirectUri }) =>
      `https://oauth.fake/${channel}?state=${state}&redirect_uri=${encodeURIComponent(redirectUri)}`,
    exchangeCode: async () => ({
      accessToken: `acc-${sellerId}`,
      refreshToken: `ref-${sellerId}`,
      expiresInSeconds: 3600,
      externalSellerId: sellerId,
      storeName,
    }),
    refreshAccessToken: async () => ({
      accessToken: `acc-new-${sellerId}`,
      refreshToken: `ref-new-${sellerId}`,
      expiresInSeconds: 3600,
    }),
    fetchSellerProfile: async () => ({
      externalSellerId: sellerId,
      storeName,
    }),
  };
}

describe("Fluxo OAuth de marketplaces, trava DEMO e unicidade global (RF-01, RF-02, RN-03, RN-06)", () => {
  afterEach(() => {
    delete process.env.ENABLE_ML;
    delete process.env.ENABLE_SHOPEE;
    delete process.env.ENABLE_TIKTOK_SHOP;
    resetEnvCacheForTests();
  });

  it("bloqueia usuário em modo demonstração (DEMO) e libera assinatura ativa (ACTIVE)", async () => {
    process.env.ENABLE_ML = "true";
    resetEnvCacheForTests();

    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);
    const syncHookCalls: string[] = [];
    const syncHook: MarketplaceSyncHook = {
      onConnectionActivated: async ({ connection }) => {
        syncHookCalls.push(connection.id);
      },
    };

    const service = new MarketplaceOAuthService(
      repo,
      { MERCADO_LIVRE: createFakeAdapter("MERCADO_LIVRE", "ml-100", "Loja ML") },
      audit,
      syncHook
    );

    await expect(
      service.startConnect({
        user: { id: "u1", accessTier: "DEMO" },
        channelSlug: "mercado-livre",
        redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
        ipAnonymized: "127.0.0.0",
      })
    ).rejects.toMatchObject({ status: 403, code: "SUBSCRIPTION_REQUIRED" });

    const started = await service.startConnect({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "mercado-livre",
      redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
      ipAnonymized: "127.0.0.0",
    });

    const authUrl = new URL(started.authorizeUrl);
    const state = authUrl.searchParams.get("state")!;
    expect(state).toBeTruthy();

    const result = await service.handleCallback({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "mercado-livre",
      code: "code-ok",
      state,
      redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
      ipAnonymized: "127.0.0.0",
    });

    expect(result.connection.status).toBe("ACTIVE");
    expect(result.connection.lastSyncAt).toBeNull();
    expect(result.connection.externalSellerId).toBe("ml-100");
    expect(syncHookCalls).toEqual([result.connection.id]);

    // Tokens cifrados no repositório, jamais em claro
    const stored = await repo.findConnectionById(result.connection.id);
    expect(stored?.accessTokenEncrypted).toMatch(/^v1:/);
    expect(decryptMarketplaceToken(stored!.accessTokenEncrypted!)).toBe("acc-ml-100");

    // Reutilização do mesmo state deve falhar (uso único)
    await expect(
      service.handleCallback({
        user: { id: "u1", accessTier: "ACTIVE" },
        channelSlug: "mercado-livre",
        code: "code-ok",
        state,
        redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
        ipAnonymized: "127.0.0.0",
      })
    ).rejects.toMatchObject({ status: 400, code: "INVALID_OAUTH_STATE" });
  });

  it("rejeita state expirado (> 10 minutos) ou de outro usuário", async () => {
    process.env.ENABLE_SHOPEE = "true";
    resetEnvCacheForTests();

    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);
    const service = new MarketplaceOAuthService(
      repo,
      { SHOPEE: createFakeAdapter("SHOPEE", "sp-1", "Shopee 1") },
      audit
    );

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T16:00:00Z"));
    const { authorizeUrl } = await service.startConnect({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "shopee",
      redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
      ipAnonymized: null,
    });
    const state = new URL(authorizeUrl).searchParams.get("state")!;

    // Outro usuário tentando consumir o state
    await expect(
      service.handleCallback({
        user: { id: "u2", accessTier: "ACTIVE" },
        channelSlug: "shopee",
        code: "c1",
        state,
        redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 400, code: "INVALID_OAUTH_STATE" });

    // State expirado após 10m01s
    vi.setSystemTime(new Date("2026-12-14T16:10:01Z"));
    const { authorizeUrl: url2 } = await service.startConnect({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "shopee",
      redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
      ipAnonymized: null,
    });
    const state2 = new URL(url2).searchParams.get("state")!;
    vi.setSystemTime(new Date("2026-12-14T16:21:00Z"));

    await expect(
      service.handleCallback({
        user: { id: "u1", accessTier: "ACTIVE" },
        channelSlug: "shopee",
        code: "c1",
        state: state2,
        redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 400, code: "INVALID_OAUTH_STATE" });

    vi.useRealTimers();
  });

  it("permite múltiplas contas por canal ao mesmo usuário e bloqueia loja ativa em terceiro (RN-06)", async () => {
    process.env.ENABLE_SHOPEE = "true";
    resetEnvCacheForTests();

    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);
    let currentSeller = "shop-100";
    const dynamicAdapter: MarketplaceOAuthAdapter = {
      ...createFakeAdapter("SHOPEE"),
      exchangeCode: async () => ({
        accessToken: `acc-${currentSeller}`,
        refreshToken: `ref-${currentSeller}`,
        expiresInSeconds: 3600,
        externalSellerId: currentSeller,
        storeName: `Loja ${currentSeller}`,
      }),
      fetchSellerProfile: async () => ({
        externalSellerId: currentSeller,
        storeName: `Loja ${currentSeller}`,
      }),
    };

    const service = new MarketplaceOAuthService(
      repo,
      { SHOPEE: dynamicAdapter },
      audit
    );

    const s1 = new URL(
      (
        await service.startConnect({
          user: { id: "u1", accessTier: "ACTIVE" },
          channelSlug: "shopee",
          redirectUri: "http://localhost/cb",
          ipAnonymized: null,
        })
      ).authorizeUrl
    ).searchParams.get("state")!;
    await service.handleCallback({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "shopee",
      code: "c1",
      state: s1,
      redirectUri: "http://localhost/cb",
      ipAnonymized: null,
    });

    currentSeller = "shop-200";
    const s2 = new URL(
      (
        await service.startConnect({
          user: { id: "u1", accessTier: "ACTIVE" },
          channelSlug: "shopee",
          redirectUri: "http://localhost/cb",
          ipAnonymized: null,
        })
      ).authorizeUrl
    ).searchParams.get("state")!;
    await service.handleCallback({
      user: { id: "u1", accessTier: "ACTIVE" },
      channelSlug: "shopee",
      code: "c2",
      state: s2,
      redirectUri: "http://localhost/cb",
      ipAnonymized: null,
    });

    expect((await repo.listConnectionsByUser("u1")).length).toBe(2);

    // Usuário u2 tenta conectar shop-100 que pertence a u1
    currentSeller = "shop-100";
    const s3 = new URL(
      (
        await service.startConnect({
          user: { id: "u2", accessTier: "ACTIVE" },
          channelSlug: "shopee",
          redirectUri: "http://localhost/cb",
          ipAnonymized: null,
        })
      ).authorizeUrl
    ).searchParams.get("state")!;

    await expect(
      service.handleCallback({
        user: { id: "u2", accessTier: "ACTIVE" },
        channelSlug: "shopee",
        code: "c3",
        state: s3,
        redirectUri: "http://localhost/cb",
        ipAnonymized: null,
      })
    ).rejects.toMatchObject({ status: 409, code: "STORE_ALREADY_CONNECTED" });
  });
});
