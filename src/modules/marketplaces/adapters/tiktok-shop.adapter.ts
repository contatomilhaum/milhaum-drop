import { createHmac } from "node:crypto";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import { fetchWithMarketplaceResilience } from "../http-resilience";
import {
  MarketplaceTokenRevokedError,
  type MarketplaceOAuthAdapter,
  type MarketplaceTokenSet,
} from "../types";

interface TikTokTokenEnvelope {
  code?: number;
  message?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    access_token_expire_in?: number;
    refresh_token_expire_in?: number;
    seller_name?: string;
  };
}

interface TikTokShopsEnvelope {
  code?: number;
  message?: string;
  data?: {
    shops?: Array<{
      id?: string;
      name?: string;
    }>;
  };
}

function signTikTokRequest(params: {
  appSecret: string;
  path: string;
  queryParams: Record<string, string>;
}): string {
  const sortedKeys = Object.keys(params.queryParams)
    .filter((k) => k !== "sign" && k !== "access_token")
    .sort();
  const concatenated = sortedKeys
    .map((k) => `${k}${params.queryParams[k]}`)
    .join("");
  const baseString = `${params.appSecret}${params.path}${concatenated}${params.appSecret}`;
  return createHmac("sha256", params.appSecret)
    .update(baseString)
    .digest("hex");
}

export class TikTokShopOAuthAdapter implements MarketplaceOAuthAdapter {
  readonly channel = "TIKTOK_SHOP" as const;

  isConfigured(): boolean {
    const env = getEnv();
    return Boolean(env.TIKTOK_SHOP_APP_KEY && env.TIKTOK_SHOP_APP_SECRET);
  }

  private getCredentials(): { appKey: string; appSecret: string } {
    const env = getEnv();
    if (!env.TIKTOK_SHOP_APP_KEY || !env.TIKTOK_SHOP_APP_SECRET) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: "Credenciais do TikTok Shop não configuradas neste ambiente.",
      });
    }
    return {
      appKey: env.TIKTOK_SHOP_APP_KEY,
      appSecret: env.TIKTOK_SHOP_APP_SECRET,
    };
  }

  buildAuthorizationUrl(params: {
    state: string;
    redirectUri: string;
  }): string {
    const { appKey } = this.getCredentials();
    const url = new URL("https://services.tiktokshop.com/open/authorize");
    url.searchParams.set("app_key", appKey);
    url.searchParams.set("state", params.state);
    url.searchParams.set("redirect_uri", params.redirectUri);
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier?: string | null;
    redirectUri: string;
    shopId?: string | null;
  }): Promise<MarketplaceTokenSet> {
    const { appKey, appSecret } = this.getCredentials();
    const url = new URL("https://auth.tiktok-shops.com/api/v2/token/get");
    url.searchParams.set("app_key", appKey);
    url.searchParams.set("app_secret", appSecret);
    url.searchParams.set("auth_code", params.code);
    url.searchParams.set("grant_type", "authorized_code");

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "GET",
    });

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Não foi possível concluir a autorização com o TikTok Shop.",
      });
    }

    const envelope = (await res.json()) as TikTokTokenEnvelope;
    const tokenData = envelope.data;
    if (
      envelope.code !== 0 ||
      !tokenData?.access_token ||
      !tokenData.access_token_expire_in
    ) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Resposta de token inválida recebida do TikTok Shop.",
      });
    }

    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      expiresInSeconds: tokenData.access_token_expire_in,
      refreshExpiresInSeconds: tokenData.refresh_token_expire_in ?? null,
      storeName: tokenData.seller_name,
    };
  }

  async refreshAccessToken(params: {
    refreshToken: string;
  }): Promise<MarketplaceTokenSet> {
    const { appKey, appSecret } = this.getCredentials();
    const url = new URL("https://auth.tiktok-shops.com/api/v2/token/refresh");
    url.searchParams.set("app_key", appKey);
    url.searchParams.set("app_secret", appSecret);
    url.searchParams.set("refresh_token", params.refreshToken);
    url.searchParams.set("grant_type", "refresh_token");

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "GET",
    });

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new MarketplaceTokenRevokedError(
        "Autorização do TikTok Shop expirada ou revogada."
      );
    }

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_REFRESH_ERROR",
        message: "Falha temporária ao renovar token do TikTok Shop.",
      });
    }

    const envelope = (await res.json()) as TikTokTokenEnvelope;
    const tokenData = envelope.data;
    if (
      envelope.code !== 0 ||
      !tokenData?.access_token ||
      !tokenData.access_token_expire_in
    ) {
      throw new MarketplaceTokenRevokedError(
        "Token de renovação do TikTok Shop recusado ou expirado."
      );
    }

    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? params.refreshToken,
      expiresInSeconds: tokenData.access_token_expire_in,
      refreshExpiresInSeconds: tokenData.refresh_token_expire_in ?? null,
    };
  }

  async fetchSellerProfile(params: {
    accessToken: string;
  }): Promise<{ externalSellerId: string; storeName: string }> {
    const { appKey, appSecret } = this.getCredentials();
    const path = "/authorization/202309/shops";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const queryParams = { app_key: appKey, timestamp };
    const sign = signTikTokRequest({ appSecret, path, queryParams });

    const url = new URL(`https://open-api.tiktokglobalshop.com${path}`);
    url.searchParams.set("app_key", appKey);
    url.searchParams.set("timestamp", timestamp);
    url.searchParams.set("sign", sign);

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "GET",
      headers: { "x-tts-access-token": params.accessToken },
    });

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Não foi possível obter os dados da loja no TikTok Shop.",
      });
    }

    const envelope = (await res.json()) as TikTokShopsEnvelope;
    const shop = envelope.data?.shops?.[0];
    if (envelope.code !== 0 || !shop?.id || !shop.name) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Dados da loja no TikTok Shop retornaram incompletos.",
      });
    }

    return {
      externalSellerId: shop.id,
      storeName: shop.name,
    };
  }
}
