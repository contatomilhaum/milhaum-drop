import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTests } from "@/lib/env";
import { MercadoLivreOAuthAdapter } from "@/modules/marketplaces/adapters/mercado-livre.adapter";
import { ShopeeOAuthAdapter } from "@/modules/marketplaces/adapters/shopee.adapter";
import { TikTokShopOAuthAdapter } from "@/modules/marketplaces/adapters/tiktok-shop.adapter";
import { fetchWithMarketplaceResilience } from "@/modules/marketplaces/http-resilience";
import { MarketplaceTokenRevokedError } from "@/modules/marketplaces/types";

describe("Adaptadores oficiais de marketplaces e resiliência HTTP (RF-01, RF-02, EC-04, EC-05)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.ML_CLIENT_ID;
    delete process.env.ML_CLIENT_SECRET;
    delete process.env.SHOPEE_PARTNER_ID;
    delete process.env.SHOPEE_PARTNER_KEY;
    delete process.env.TIKTOK_SHOP_APP_KEY;
    delete process.env.TIKTOK_SHOP_APP_SECRET;
    resetEnvCacheForTests();
  });

  it("MercadoLivreOAuthAdapter monta URL PKCE, troca token e identifica revogação", async () => {
    process.env.ML_CLIENT_ID = "ml-id-123";
    process.env.ML_CLIENT_SECRET = "ml-secret-123";
    resetEnvCacheForTests();

    const adapter = new MercadoLivreOAuthAdapter();
    const authUrl = new URL(
      adapter.buildAuthorizationUrl({
        state: "st-1",
        codeChallenge: "cc-1",
        redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
      })
    );

    expect(authUrl.origin).toBe("https://auth.mercadolivre.com.br");
    expect(authUrl.searchParams.get("client_id")).toBe("ml-id-123");
    expect(authUrl.searchParams.get("state")).toBe("st-1");
    expect(authUrl.searchParams.get("code_challenge")).toBe("cc-1");
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "ml-acc",
            refresh_token: "ml-ref",
            expires_in: 21600,
            user_id: 987654,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 987654, nickname: "LOJA_ML_ARTHUR" }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const tokens = await adapter.exchangeCode({
      code: "TG-code",
      codeVerifier: "ver-1",
      redirectUri: "http://localhost:3000/api/marketplaces/mercado-livre/callback",
    });
    expect(tokens.accessToken).toBe("ml-acc");
    expect(tokens.refreshToken).toBe("ml-ref");

    const profile = await adapter.fetchSellerProfile({
      accessToken: tokens.accessToken,
    });
    expect(profile).toEqual({
      externalSellerId: "987654",
      storeName: "LOJA_ML_ARTHUR",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })
      )
    );
    await expect(
      adapter.refreshAccessToken({
        refreshToken: "revoked-ref",
        externalSellerId: "987654",
      })
    ).rejects.toBeInstanceOf(MarketplaceTokenRevokedError);
  });

  it("ShopeeOAuthAdapter assina auth_partner e requisições com HMAC-SHA256", async () => {
    process.env.SHOPEE_PARTNER_ID = "20001";
    process.env.SHOPEE_PARTNER_KEY = "shpk-secret";
    resetEnvCacheForTests();

    const adapter = new ShopeeOAuthAdapter();
    const authUrl = new URL(
      adapter.buildAuthorizationUrl({
        state: "st-shopee",
        redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
      })
    );

    const ts = authUrl.searchParams.get("timestamp");
    const expectedSign = createHmac("sha256", "shpk-secret")
      .update(`20001/api/v2/shop/auth_partner${ts}`)
      .digest("hex");

    expect(authUrl.searchParams.get("partner_id")).toBe("20001");
    expect(authUrl.searchParams.get("sign")).toBe(expectedSign);
    expect(authUrl.searchParams.get("redirect")).toContain("state=st-shopee");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: "sp-acc",
              refresh_token: "sp-ref",
              expire_in: 14400,
            }),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ shop_name: "Shopee Principal" }), {
            status: 200,
          })
        )
    );

    const tokens = await adapter.exchangeCode({
      code: "sp-code",
      redirectUri: "http://localhost:3000/api/marketplaces/shopee/callback",
      shopId: "881122",
    });
    expect(tokens.accessToken).toBe("sp-acc");
    expect(tokens.externalSellerId).toBe("881122");

    const profile = await adapter.fetchSellerProfile({
      accessToken: "sp-acc",
      externalSellerId: "881122",
    });
    expect(profile).toEqual({
      externalSellerId: "881122",
      storeName: "Shopee Principal",
    });
  });

  it("TikTokShopOAuthAdapter troca auth_code e busca loja autorizada", async () => {
    process.env.TIKTOK_SHOP_APP_KEY = "tt-key";
    process.env.TIKTOK_SHOP_APP_SECRET = "tt-secret";
    resetEnvCacheForTests();

    const adapter = new TikTokShopOAuthAdapter();
    const authUrl = new URL(
      adapter.buildAuthorizationUrl({
        state: "st-tt",
        redirectUri: "http://localhost:3000/api/marketplaces/tiktok-shop/callback",
      })
    );
    expect(authUrl.searchParams.get("app_key")).toBe("tt-key");
    expect(authUrl.searchParams.get("state")).toBe("st-tt");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 0,
              data: {
                access_token: "tt-acc",
                refresh_token: "tt-ref",
                access_token_expire_in: 86400,
                seller_name: "Loja TikTok",
              },
            }),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 0,
              data: {
                shops: [{ id: "tt-shop-77", name: "Loja TikTok Oficial" }],
              },
            }),
            { status: 200 }
          )
        )
    );

    const tokens = await adapter.exchangeCode({
      code: "tt-auth-code",
      redirectUri: "http://localhost:3000/api/marketplaces/tiktok-shop/callback",
    });
    expect(tokens.accessToken).toBe("tt-acc");

    const profile = await adapter.fetchSellerProfile({ accessToken: "tt-acc" });
    expect(profile).toEqual({
      externalSellerId: "tt-shop-77",
      storeName: "Loja TikTok Oficial",
    });
  });

  it("aplica até 2 retries para HTTP 5xx e respeita Retry-After em HTTP 429", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("err", { status: 502 }))
      .mockResolvedValueOnce(
        new Response("rate", { status: 429, headers: { "Retry-After": "0" } })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200 })
      );

    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchWithMarketplaceResilience(
      "https://api.example.com/test",
      { method: "GET" },
      { retryDelaysMs: [1, 1], timeoutMs: 1000 }
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
