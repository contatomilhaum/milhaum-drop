import {
  createMarketplaceAdapters,
  getMarketplaceChannelAvailability,
} from "./adapters/registry";
import { MarketplaceAuditService } from "./audit.service";
import {
  MarketplaceConnectionService,
  NoopMarketplaceSyncHook,
} from "./connection.service";
import { MarketplaceOAuthService } from "./oauth.service";
import { PrismaMarketplaceRepository } from "./prisma-marketplace.repository";
import { MarketplaceTokenManager } from "./token-manager.service";

export function createMarketplacesModule() {
  const repo = new PrismaMarketplaceRepository();
  const auditService = new MarketplaceAuditService(repo);
  const adapters = createMarketplaceAdapters();
  const channelAvailability = getMarketplaceChannelAvailability(adapters);
  const syncHook = new NoopMarketplaceSyncHook();

  return {
    repo,
    auditService,
    adapters,
    connectionService: new MarketplaceConnectionService(
      repo,
      auditService,
      channelAvailability
    ),
    oauthService: new MarketplaceOAuthService(
      repo,
      adapters,
      auditService,
      syncHook
    ),
    tokenManager: new MarketplaceTokenManager(repo, adapters, auditService),
  };
}

export * from "./types";
