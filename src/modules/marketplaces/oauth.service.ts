import { createHash, randomBytes } from "node:crypto";
import {
  encryptMarketplaceToken,
  hashOAuthState,
} from "@/lib/crypto/tokens";
import { AppError } from "@/lib/http/error-response";
import type { AccessTier } from "@/modules/auth/types";
import { isMarketplaceEnabled } from "./adapters/registry";
import { MarketplaceAuditService } from "./audit.service";
import {
  channelDisplayLabel,
  parseChannelSlug,
  toPublicMarketplaceConnectionDto,
  type MarketplaceChannel,
  type MarketplaceOAuthAdapter,
  type MarketplaceRepository,
  type MarketplaceSyncHook,
  type PublicMarketplaceConnectionDto,
} from "./types";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function assertActiveTier(accessTier: AccessTier): void {
  if (accessTier !== "ACTIVE") {
    throw new AppError({
      status: 403,
      code: "SUBSCRIPTION_REQUIRED",
      message:
        "Sua conta está em modo demonstração. Ative uma assinatura para conectar ou reconectar lojas de marketplaces.",
    });
  }
}

function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export class MarketplaceOAuthService {
  constructor(
    private readonly repo: MarketplaceRepository,
    private readonly adapters: Partial<
      Record<MarketplaceChannel, MarketplaceOAuthAdapter>
    >,
    private readonly audit: MarketplaceAuditService,
    private readonly syncHook?: MarketplaceSyncHook
  ) {}

  async startConnect(params: {
    user: { id: string; accessTier: AccessTier };
    channelSlug: string;
    redirectUri: string;
    reconnectConnectionId?: string;
    ipAnonymized: string | null;
  }): Promise<{ authorizeUrl: string }> {
    const channel = parseChannelSlug(params.channelSlug);
    if (!channel) {
      throw new AppError({
        status: 400,
        code: "INVALID_CHANNEL",
        message: "Marketplace inválido.",
      });
    }

    assertActiveTier(params.user.accessTier);

    if (!isMarketplaceEnabled(channel)) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_DISABLED",
        message: `${channelDisplayLabel(channel)} ainda não está habilitado neste ambiente.`,
      });
    }

    const adapter = this.adapters[channel];
    if (!adapter || !adapter.isConfigured()) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: `As credenciais do ${channelDisplayLabel(channel)} ainda não foram configuradas.`,
      });
    }

    if (params.reconnectConnectionId) {
      const target = await this.repo.findConnectionById(
        params.reconnectConnectionId
      );
      if (
        !target ||
        target.userId !== params.user.id ||
        target.marketplace !== channel
      ) {
        throw new AppError({
          status: 404,
          code: "CONNECTION_NOT_FOUND",
          message: "Conexão para reconexão não encontrada.",
        });
      }
    }

    const rawState = randomBytes(32).toString("base64url");
    const stateHash = hashOAuthState(rawState);
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS);

    await this.repo.createOAuthState({
      stateHash,
      userId: params.user.id,
      marketplace: channel,
      codeVerifier: channel === "MERCADO_LIVRE" ? codeVerifier : null,
      reconnectConnectionId: params.reconnectConnectionId ?? null,
      expiresAt,
    });

    await this.audit.log({
      userId: params.user.id,
      connectionId: params.reconnectConnectionId ?? null,
      marketplace: channel,
      eventType: "OAUTH_STARTED",
      ipAnonymized: params.ipAnonymized,
    });

    const authorizeUrl = adapter.buildAuthorizationUrl({
      state: rawState,
      codeChallenge: channel === "MERCADO_LIVRE" ? codeChallenge : undefined,
      redirectUri: params.redirectUri,
    });

    return { authorizeUrl };
  }

  async handleCallback(params: {
    user: { id: string; accessTier: AccessTier };
    channelSlug: string;
    code: string;
    state: string;
    redirectUri: string;
    shopId?: string | null;
    ipAnonymized: string | null;
  }): Promise<{
    connection: PublicMarketplaceConnectionDto;
    isReconnect: boolean;
  }> {
    const channel = parseChannelSlug(params.channelSlug);
    if (!channel) {
      throw new AppError({
        status: 400,
        code: "INVALID_CHANNEL",
        message: "Marketplace inválido.",
      });
    }

    assertActiveTier(params.user.accessTier);

    const adapter = this.adapters[channel];
    if (!adapter || !adapter.isConfigured()) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: `Credenciais do ${channelDisplayLabel(channel)} não configuradas.`,
      });
    }

    const stateHash = hashOAuthState(params.state);
    const consumedState = await this.repo.consumeOAuthState({
      stateHash,
      marketplace: channel,
      now: new Date(),
    });

    if (!consumedState || consumedState.userId !== params.user.id) {
      throw new AppError({
        status: 400,
        code: "INVALID_OAUTH_STATE",
        message:
          "Solicitação OAuth expirada ou inválida. Inicie a conexão novamente.",
      });
    }

    const tokenSet = await adapter.exchangeCode({
      code: params.code,
      codeVerifier: consumedState.codeVerifier,
      redirectUri: params.redirectUri,
      shopId: params.shopId,
    });

    const profile = await adapter.fetchSellerProfile({
      accessToken: tokenSet.accessToken,
      externalSellerId: tokenSet.externalSellerId ?? params.shopId ?? null,
    });

    // RN-06: bloqueia se a mesma loja estiver vinculada (não desconectada) a outro usuário
    const existingActive = await this.repo.findActiveConnectionBySeller(
      channel,
      profile.externalSellerId
    );
    if (existingActive && existingActive.userId !== params.user.id) {
      await this.audit.log({
        userId: params.user.id,
        marketplace: channel,
        eventType: "CONFLICT_BLOCKED",
        ipAnonymized: params.ipAnonymized,
        metadata: { externalSellerId: profile.externalSellerId },
      });

      throw new AppError({
        status: 409,
        code: "STORE_ALREADY_CONNECTED",
        message:
          "Esta loja já está conectada em outra conta do milhaum. Desconecte-a da conta anterior ou contate o suporte.",
      });
    }

    const now = Date.now();
    const { connection, isReconnect } = await this.repo.upsertUserConnection({
      userId: params.user.id,
      marketplace: channel,
      externalSellerId: profile.externalSellerId,
      storeName: profile.storeName,
      accessTokenEncrypted: encryptMarketplaceToken(tokenSet.accessToken),
      refreshTokenEncrypted: tokenSet.refreshToken
        ? encryptMarketplaceToken(tokenSet.refreshToken)
        : null,
      tokenExpiresAt: new Date(now + tokenSet.expiresInSeconds * 1000),
      refreshExpiresAt: tokenSet.refreshExpiresInSeconds
        ? new Date(now + tokenSet.refreshExpiresInSeconds * 1000)
        : null,
    });

    await this.audit.log({
      userId: params.user.id,
      connectionId: connection.id,
      marketplace: channel,
      eventType: isReconnect ? "RECONNECTED" : "CONNECTED",
      ipAnonymized: params.ipAnonymized,
    });

    const publicDto = toPublicMarketplaceConnectionDto(connection);
    if (this.syncHook) {
      await this.syncHook.onConnectionActivated({
        connection: publicDto,
        isReconnect,
      });
    }

    return { connection: publicDto, isReconnect };
  }
}
