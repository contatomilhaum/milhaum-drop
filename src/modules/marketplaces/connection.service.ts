import { AppError } from "@/lib/http/error-response";
import type { AccessTier } from "@/modules/auth/types";
import { MarketplaceAuditService } from "./audit.service";
import {
  disconnectConnectionSchema,
  toPublicMarketplaceConnectionDto,
  updateConnectionLabelSchema,
  type MarketplaceChannelAvailabilityDto,
  type MarketplaceOverviewDto,
  type MarketplaceRepository,
  type MarketplaceSyncHook,
  type PublicMarketplaceConnectionDto,
} from "./types";

/**
 * Implementação padrão sem busca de anúncios/pedidos nesta entrega (`RF-06`).
 * Módulos futuros (Gerenciamento e Vendas) substituem este gancho no container.
 */
export class NoopMarketplaceSyncHook implements MarketplaceSyncHook {
  async onConnectionActivated(): Promise<void> {
    // Intencionalmente vazio nesta feature: conexão conclui como ACTIVE e lastSyncAt permanece null.
  }
}

export class MarketplaceConnectionService {
  constructor(
    private readonly repo: MarketplaceRepository,
    private readonly audit: MarketplaceAuditService,
    private readonly channelAvailability: MarketplaceChannelAvailabilityDto[]
  ) {}

  async getOverview(
    userId: string,
    accessTier: AccessTier,
    includeDisconnected = true
  ): Promise<MarketplaceOverviewDto> {
    const records = await this.repo.listConnectionsByUser(
      userId,
      includeDisconnected
    );
    const connections = records.map(toPublicMarketplaceConnectionDto);
    const reauthRequiredCount = connections.filter(
      (c) => c.status === "REAUTH_REQUIRED"
    ).length;

    return {
      accessTier,
      channels: this.channelAvailability,
      reauthRequiredCount,
      connections,
    };
  }

  async updateLabel(
    connectionId: string,
    userId: string,
    rawInput: unknown,
    ipAnonymized: string | null
  ): Promise<PublicMarketplaceConnectionDto> {
    const parsed = updateConnectionLabelSchema.parse(rawInput);
    const existing = await this.repo.findConnectionById(connectionId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "CONNECTION_NOT_FOUND",
        message: "Conexão de marketplace não encontrada.",
      });
    }

    const updated = await this.repo.updateConnectionLabel(
      connectionId,
      parsed.customLabel
    );

    await this.audit.log({
      userId,
      connectionId,
      marketplace: existing.marketplace,
      eventType: "LABEL_UPDATED",
      ipAnonymized,
      metadata: { hasCustomLabel: Boolean(parsed.customLabel) },
    });

    return toPublicMarketplaceConnectionDto(updated);
  }

  async disconnect(
    connectionId: string,
    userId: string,
    rawInput: unknown,
    ipAnonymized: string | null
  ): Promise<PublicMarketplaceConnectionDto> {
    disconnectConnectionSchema.parse(rawInput);
    const existing = await this.repo.findConnectionById(connectionId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "CONNECTION_NOT_FOUND",
        message: "Conexão de marketplace não encontrada.",
      });
    }

    if (existing.status === "DISCONNECTED") {
      return toPublicMarketplaceConnectionDto(existing);
    }

    const disconnected = await this.repo.disconnectConnection(connectionId);

    await this.audit.log({
      userId,
      connectionId,
      marketplace: existing.marketplace,
      eventType: "DISCONNECTED",
      ipAnonymized,
    });

    return toPublicMarketplaceConnectionDto(disconnected);
  }
}
