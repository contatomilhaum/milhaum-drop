import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import { fetchWithMarketplaceResilience } from "../http-resilience";
import {
  MarketplaceTokenRevokedError,
  type MarketplaceOAuthAdapter,
  type MarketplaceTokenSet,
} from "../types";

interface MlTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user_id?: number | string;
  error?: string;
  message?: string;
}

interface MlUserResponse {
  id?: number | string;
  nickname?: string;
}

export class MercadoLivreOAuthAdapter implements MarketplaceOAuthAdapter {
  readonly channel = "MERCADO_LIVRE" as const;

  isConfigured(): boolean {
    const env = getEnv();
    return Boolean(env.ML_CLIENT_ID && env.ML_CLIENT_SECRET);
  }

  private getCredentials(): { clientId: string; clientSecret: string } {
    const env = getEnv();
    if (!env.ML_CLIENT_ID || !env.ML_CLIENT_SECRET) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: "Credenciais do Mercado Livre não configuradas neste ambiente.",
      });
    }
    return {
      clientId: env.ML_CLIENT_ID,
      clientSecret: env.ML_CLIENT_SECRET,
    };
  }

  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge?: string;
    redirectUri: string;
  }): string {
    const { clientId } = this.getCredentials();
    const url = new URL("https://auth.mercadolivre.com.br/authorization");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("state", params.state);
    if (params.codeChallenge) {
      url.searchParams.set("code_challenge", params.codeChallenge);
      url.searchParams.set("code_challenge_method", "S256");
    }
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier?: string | null;
    redirectUri: string;
  }): Promise<MarketplaceTokenSet> {
    const { clientId, clientSecret } = this.getCredentials();
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      code: params.code,
      redirect_uri: params.redirectUri,
    });
    if (params.codeVerifier) {
      body.set("code_verifier", params.codeVerifier);
    }

    const res = await fetchWithMarketplaceResilience(
      "https://api.mercadolibre.com/oauth/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      }
    );

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message:
          "Não foi possível concluir a autorização com o Mercado Livre. Tente novamente.",
      });
    }

    const data = (await res.json()) as MlTokenResponse;
    if (!data.access_token || !data.expires_in) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_OAUTH_ERROR",
        message: "Resposta de token inválida recebida do Mercado Livre.",
      });
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresInSeconds: data.expires_in,
      externalSellerId: data.user_id !== undefined ? String(data.user_id) : undefined,
    };
  }

  async refreshAccessToken(params: {
    refreshToken: string;
    externalSellerId: string;
  }): Promise<MarketplaceTokenSet> {
    const { clientId, clientSecret } = this.getCredentials();
    const res = await fetchWithMarketplaceResilience(
      "https://api.mercadolibre.com/oauth/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: params.refreshToken,
        }),
      }
    );

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new MarketplaceTokenRevokedError(
        "Autorização do Mercado Livre expirada ou revogada."
      );
    }

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_REFRESH_ERROR",
        message: "Falha temporária ao renovar token do Mercado Livre.",
      });
    }

    const data = (await res.json()) as MlTokenResponse;
    if (!data.access_token || !data.expires_in) {
      throw new MarketplaceTokenRevokedError(
        "Resposta de renovação inválida do Mercado Livre."
      );
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? params.refreshToken,
      expiresInSeconds: data.expires_in,
    };
  }

  async fetchSellerProfile(params: {
    accessToken: string;
  }): Promise<{ externalSellerId: string; storeName: string }> {
    const res = await fetchWithMarketplaceResilience(
      "https://api.mercadolibre.com/users/me",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${params.accessToken}` },
      }
    );

    if (!res.ok) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Não foi possível obter os dados da loja no Mercado Livre.",
      });
    }

    const data = (await res.json()) as MlUserResponse;
    if (data.id === undefined || !data.nickname) {
      throw new AppError({
        status: 502,
        code: "MARKETPLACE_PROFILE_ERROR",
        message: "Dados da loja do Mercado Livre retornaram incompletos.",
      });
    }

    return {
      externalSellerId: String(data.id),
      storeName: data.nickname,
    };
  }
}
