import {
  decryptMarketplaceToken,
  encryptMarketplaceToken,
} from "@/lib/crypto/tokens";
import { AppError } from "@/lib/http/error-response";
import { MarketplaceAuditService } from "./audit.service";
import {
  MarketplaceTokenRevokedError,
  toPublicMarketplaceConnectionDto,
  type MarketplaceChannel,
  type MarketplaceConnectionRecord,
  type MarketplaceOAuthAdapter,
  type MarketplaceRepository,
  type PublicMarketplaceConnectionDto,
} from "./types";

const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export class MarketplaceTokenManager {
  private readonly inFlightRefreshes = new Map<string, Promise<string>>();

  constructor(
    private readonly repo: MarketplaceRepository,
    private readonly adapters: Partial<
      Record<MarketplaceChannel, MarketplaceOAuthAdapter>
    >,
    private readonly audit: MarketplaceAuditService
  ) {}

  async getValidAccessToken(
    connectionId: string,
    userId: string,
    options?: { forceRefresh?: boolean; ipAnonymized?: string | null }
  ): Promise<string> {
    const connection = await this.requireOwnedConnection(connectionId, userId);

    if (connection.status === "DISCONNECTED") {
      throw new AppError({
        status: 409,
        code: "CONNECTION_DISCONNECTED",
        message: "Esta loja foi desconectada. Reconecte-a para continuar.",
      });
    }

    if (connection.status === "REAUTH_REQUIRED") {
      throw new AppError({
        status: 409,
        code: "MARKETPLACE_REAUTH_REQUIRED",
        message:
          "A autorização desta loja expirou ou foi revogada. Clique em Reconectar.",
      });
    }

    const expiresAtMs = connection.tokenExpiresAt?.getTime() ?? 0;
    const needsRefresh =
      options?.forceRefresh ||
      !connection.accessTokenEncrypted ||
      expiresAtMs <= Date.now() + REFRESH_MARGIN_MS;

    if (!needsRefresh && connection.accessTokenEncrypted) {
      return decryptMarketplaceToken(connection.accessTokenEncrypted);
    }

    return this.deduplicatedRefresh(connection, options?.ipAnonymized ?? null);
  }

  async refreshForUser(
    connectionId: string,
    userId: string,
    ipAnonymized: string | null
  ): Promise<PublicMarketplaceConnectionDto> {
    await this.getValidAccessToken(connectionId, userId, {
      forceRefresh: true,
      ipAnonymized,
    });
    const updated = await this.requireOwnedConnection(connectionId, userId);
    return toPublicMarketplaceConnectionDto(updated);
  }

  private async requireOwnedConnection(
    connectionId: string,
    userId: string
  ): Promise<MarketplaceConnectionRecord> {
    const connection = await this.repo.findConnectionById(connectionId);
    if (!connection || connection.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "CONNECTION_NOT_FOUND",
        message: "Conexão de marketplace não encontrada.",
      });
    }
    return connection;
  }

  private deduplicatedRefresh(
    connection: MarketplaceConnectionRecord,
    ipAnonymized: string | null
  ): Promise<string> {
    const existingPromise = this.inFlightRefreshes.get(connection.id);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = this.performRefresh(connection, ipAnonymized).finally(() => {
      this.inFlightRefreshes.delete(connection.id);
    });

    this.inFlightRefreshes.set(connection.id, promise);
    return promise;
  }

  private async performRefresh(
    connection: MarketplaceConnectionRecord,
    ipAnonymized: string | null
  ): Promise<string> {
    if (!connection.refreshTokenEncrypted) {
      await this.markRevoked(
        connection,
        "Token de renovação ausente. Reconecte a loja.",
        ipAnonymized
      );
    }

    const adapter = this.adapters[connection.marketplace];
    if (!adapter) {
      throw new AppError({
        status: 503,
        code: "MARKETPLACE_NOT_CONFIGURED",
        message: "Adaptador de marketplace indisponível.",
      });
    }

    const currentRefreshToken = decryptMarketplaceToken(
      connection.refreshTokenEncrypted!
    );

    try {
      const tokenSet = await adapter.refreshAccessToken({
        refreshToken: currentRefreshToken,
        externalSellerId: connection.externalSellerId,
      });

      const accessTokenEncrypted = encryptMarketplaceToken(tokenSet.accessToken);
      const refreshTokenEncrypted = tokenSet.refreshToken
        ? encryptMarketplaceToken(tokenSet.refreshToken)
        : connection.refreshTokenEncrypted;
      const tokenExpiresAt = new Date(
        Date.now() + tokenSet.expiresInSeconds * 1000
      );
      const refreshExpiresAt = tokenSet.refreshExpiresInSeconds
        ? new Date(Date.now() + tokenSet.refreshExpiresInSeconds * 1000)
        : connection.refreshExpiresAt;

      const updated = await this.repo.updateConnectionTokens({
        id: connection.id,
        accessTokenEncrypted,
        refreshTokenEncrypted,
        tokenExpiresAt,
        refreshExpiresAt,
        expectedUpdatedAt: connection.updatedAt,
      });

      if (!updated) {
        // Outra instância serverless atualizou o token antes; relê o registro atualizado.
        const latest = await this.repo.findConnectionById(connection.id);
        if (latest?.accessTokenEncrypted && latest.status === "ACTIVE") {
          return decryptMarketplaceToken(latest.accessTokenEncrypted);
        }
      }

      await this.audit.log({
        userId: connection.userId,
        connectionId: connection.id,
        marketplace: connection.marketplace,
        eventType: "REFRESH_SUCCEEDED",
        ipAnonymized,
      });

      return tokenSet.accessToken;
    } catch (err) {
      if (err instanceof MarketplaceTokenRevokedError) {
        await this.markRevoked(connection, err.message, ipAnonymized);
      }

      await this.audit.log({
        userId: connection.userId,
        connectionId: connection.id,
        marketplace: connection.marketplace,
        eventType: "REFRESH_FAILED",
        ipAnonymized,
        metadata: {
          reason: err instanceof Error ? err.name : "UnknownError",
        },
      });
      throw err;
    }
  }

  private async markRevoked(
    connection: MarketplaceConnectionRecord,
    reason: string,
    ipAnonymized: string | null
  ): Promise<never> {
    const safeReason =
      "Autorização expirada ou revogada no marketplace. Clique em Reconectar.";
    await this.repo.markConnectionReauthRequired(connection.id, safeReason);
    await this.audit.log({
      userId: connection.userId,
      connectionId: connection.id,
      marketplace: connection.marketplace,
      eventType: "REAUTH_REQUIRED",
      ipAnonymized,
      metadata: { source: reason.slice(0, 80) },
    });

    throw new AppError({
      status: 409,
      code: "MARKETPLACE_REAUTH_REQUIRED",
      message: safeReason,
    });
  }
}
