import { createHmac } from "node:crypto";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import { fetchWithMarketplaceResilience } from "../http-resilience";
import {
  MarketplaceTokenRevokedError,
  type MarketplaceOAuthAdapter,
  type MarketplaceTokenSet,
} from "../types";

const SHOPEE_HOST = "https://partner.shopeemobile.com";

interface ShopeeTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expire_in?: number;
  error?: string;
  message?: string;
}

interface ShopeeShopInfoResponse {
  shop_name?: string;
  error?: string;
  message?: string;
}

function signShopee(partnerKey: string, baseString: string): string {
  return createHmac("sha256", partnerKey).update(baseString).digest("hex");
}

export class ShopeeOAuthAdapter implements MarketplaceOAuthAdapter {
  readonly channel = "SHOPEE" as const;

  isConfigured(): boolean {
    const env = getEnv();
    return Boolean(env.SHOPEE_PARTNER_ID && env.SHOPEE_PARTNER_KEY);
  }

  private getCredentials(): { partnerId: number; partnerKey: string } {
    const env = getEnv();
    if (!env.SHOPEE_PARTNER_ID || !env.SHOPEE_PARTNER_KEY) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: "Credenciais da Shopee não configuradas neste ambiente.",
      });
    }
    const partnerId = Number(env.SHOPEE_PARTNER_ID);
    if (!Number.isInteger(partnerId) || partnerId <= 0) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: "SHOPEE_PARTNER_ID inválido.",
      });
    }
    return { partnerId, partnerKey: env.SHOPEE_PARTNER_KEY };
  }

  buildAuthorizationUrl(params: {
    state: string;
    redirectUri: string;
  }): string {
    const { partnerId, partnerKey } = this.getCredentials();
    const path = "/api/v2/shop/auth_partner";
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = signShopee(partnerKey, `${partnerId}${path}${timestamp}`);

    const redirectWithState = new URL(params.redirectUri);
    redirectWithState.searchParams.set("state", params.state);

    const url = new URL(`${SHOPEE_HOST}${path}`);
    url.searchParams.set("partner_id", String(partnerId));
    url.searchParams.set("timestamp", String(timestamp));
    url.searchParams.set("sign", sign);
    url.searchParams.set("redirect", redirectWithState.toString());
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier?: string | null;
    redirectUri: string;
    shopId?: string | null;
  }): Promise<MarketplaceTokenSet> {
    if (!params.shopId) {
      throw new AppError({
        status: 400,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Parâmetro shop_id ausente no retorno da Shopee.",
      });
    }

    const { partnerId, partnerKey } = this.getCredentials();
    const path = "/api/v2/auth/token/get";
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = signShopee(partnerKey, `${partnerId}${path}${timestamp}`);

    const url = new URL(`${SHOPEE_HOST}${path}`);
    url.searchParams.set("partner_id", String(partnerId));
    url.searchParams.set("timestamp", String(timestamp));
    url.searchParams.set("sign", sign);

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: params.code,
        shop_id: Number(params.shopId),
        partner_id: partnerId,
      }),
    });

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Não foi possível concluir a autorização com a Shopee.",
      });
    }

    const data = (await res.json()) as ShopeeTokenResponse;
    if (data.error || !data.access_token || !data.expire_in) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Resposta de token inválida recebida da Shopee.",
      });
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresInSeconds: data.expire_in,
      externalSellerId: params.shopId,
    };
  }

  async refreshAccessToken(params: {
    refreshToken: string;
    externalSellerId: string;
  }): Promise<MarketplaceTokenSet> {
    const { partnerId, partnerKey } = this.getCredentials();
    const path = "/api/v2/auth/access_token/get";
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = signShopee(partnerKey, `${partnerId}${path}${timestamp}`);

    const url = new URL(`${SHOPEE_HOST}${path}`);
    url.searchParams.set("partner_id", String(partnerId));
    url.searchParams.set("timestamp", String(timestamp));
    url.searchParams.set("sign", sign);

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        refresh_token: params.refreshToken,
        partner_id: partnerId,
        shop_id: Number(params.externalSellerId),
      }),
    });

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new MarketplaceTokenRevokedError(
        "Autorização da Shopee expirada ou revogada."
      );
    }

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_REFRESH_ERROR",
        message: "Falha temporária ao renovar token da Shopee.",
      });
    }

    const data = (await res.json()) as ShopeeTokenResponse;
    if (data.error || !data.access_token || !data.expire_in) {
      throw new MarketplaceTokenRevokedError(
        "Token de renovação da Shopee recusado ou expirado."
      );
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? params.refreshToken,
      expiresInSeconds: data.expire_in,
    };
  }

  async fetchSellerProfile(params: {
    accessToken: string;
    externalSellerId?: string | null;
  }): Promise<{ externalSellerId: string; storeName: string }> {
    const shopId = params.externalSellerId;
    if (!shopId) {
      throw new AppError({
        status: 400,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "shop_id ausente para consultar perfil da loja Shopee.",
      });
    }

    const { partnerId, partnerKey } = this.getCredentials();
    const path = "/api/v2/shop/get_shop_info";
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = signShopee(
      partnerKey,
      `${partnerId}${path}${timestamp}${params.accessToken}${shopId}`
    );

    const url = new URL(`${SHOPEE_HOST}${path}`);
    url.searchParams.set("partner_id", String(partnerId));
    url.searchParams.set("timestamp", String(timestamp));
    url.searchParams.set("access_token", params.accessToken);
    url.searchParams.set("shop_id", shopId);
    url.searchParams.set("sign", sign);

    const res = await fetchWithMarketplaceResilience(url.toString(), {
      method: "GET",
    });

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Não foi possível obter os dados da loja na Shopee.",
      });
    }

    const data = (await res.json()) as ShopeeShopInfoResponse;
    if (data.error || !data.shop_name) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Dados da loja Shopee retornaram incompletos.",
      });
    }

    return {
      externalSellerId: shopId,
      storeName: data.shop_name,
    };
  }
}
