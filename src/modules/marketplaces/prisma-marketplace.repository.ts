import { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db/prisma";
import type {
  MarketplaceAuditLogInput,
  MarketplaceChannel,
  MarketplaceConnectionRecord,
  MarketplaceOAuthStateRecord,
  MarketplaceRepository,
  UpsertConnectionInput,
} from "./types";

export class PrismaMarketplaceRepository implements MarketplaceRepository {
  async listConnectionsByUser(
    userId: string,
    includeDisconnected = true
  ): Promise<MarketplaceConnectionRecord[]> {
    const prisma = getPrisma();
    return prisma.marketplaceConnection.findMany({
      where: {
        userId,
        ...(includeDisconnected ? {} : { status: { not: "DISCONNECTED" } }),
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async findConnectionById(
    id: string
  ): Promise<MarketplaceConnectionRecord | null> {
    return getPrisma().marketplaceConnection.findUnique({ where: { id } });
  }

  async findActiveConnectionBySeller(
    marketplace: MarketplaceChannel,
    externalSellerId: string
  ): Promise<MarketplaceConnectionRecord | null> {
    return getPrisma().marketplaceConnection.findFirst({
      where: {
        marketplace,
        externalSellerId,
        status: { not: "DISCONNECTED" },
      },
    });
  }

  async upsertUserConnection(
    input: UpsertConnectionInput
  ): Promise<{ connection: MarketplaceConnectionRecord; isReconnect: boolean }> {
    const prisma = getPrisma();
    const existing = await prisma.marketplaceConnection.findUnique({
      where: {
        userId_marketplace_externalSellerId: {
          userId: input.userId,
          marketplace: input.marketplace,
          externalSellerId: input.externalSellerId,
        },
      },
    });

    if (existing) {
      const updated = await prisma.marketplaceConnection.update({
        where: { id: existing.id },
        data: {
          storeName: input.storeName,
          accessTokenEncrypted: input.accessTokenEncrypted,
          refreshTokenEncrypted: input.refreshTokenEncrypted,
          tokenExpiresAt: input.tokenExpiresAt,
          refreshExpiresAt: input.refreshExpiresAt,
          status: "ACTIVE",
          lastError: null,
        },
      });
      return { connection: updated, isReconnect: true };
    }

    const created = await prisma.marketplaceConnection.create({
      data: {
        userId: input.userId,
        marketplace: input.marketplace,
        externalSellerId: input.externalSellerId,
        storeName: input.storeName,
        accessTokenEncrypted: input.accessTokenEncrypted,
        refreshTokenEncrypted: input.refreshTokenEncrypted,
        tokenExpiresAt: input.tokenExpiresAt,
        refreshExpiresAt: input.refreshExpiresAt,
        status: "ACTIVE",
      },
    });
    return { connection: created, isReconnect: false };
  }

  async updateConnectionLabel(
    id: string,
    customLabel: string | null
  ): Promise<MarketplaceConnectionRecord> {
    return getPrisma().marketplaceConnection.update({
      where: { id },
      data: { customLabel },
    });
  }

  async updateConnectionTokens(params: {
    id: string;
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string | null;
    tokenExpiresAt: Date;
    refreshExpiresAt: Date | null;
    expectedUpdatedAt?: Date;
  }): Promise<MarketplaceConnectionRecord | null> {
    const prisma = getPrisma();
    if (params.expectedUpdatedAt) {
      const result = await prisma.marketplaceConnection.updateMany({
        where: {
          id: params.id,
          updatedAt: params.expectedUpdatedAt,
        },
        data: {
          accessTokenEncrypted: params.accessTokenEncrypted,
          refreshTokenEncrypted: params.refreshTokenEncrypted,
          tokenExpiresAt: params.tokenExpiresAt,
          refreshExpiresAt: params.refreshExpiresAt,
          status: "ACTIVE",
          lastError: null,
        },
      });
      if (result.count === 0) {
        return null;
      }
      return this.findConnectionById(params.id);
    }

    return prisma.marketplaceConnection.update({
      where: { id: params.id },
      data: {
        accessTokenEncrypted: params.accessTokenEncrypted,
        refreshTokenEncrypted: params.refreshTokenEncrypted,
        tokenExpiresAt: params.tokenExpiresAt,
        refreshExpiresAt: params.refreshExpiresAt,
        status: "ACTIVE",
        lastError: null,
      },
    });
  }

  async markConnectionReauthRequired(
    id: string,
    lastError: string
  ): Promise<MarketplaceConnectionRecord> {
    return getPrisma().marketplaceConnection.update({
      where: { id },
      data: {
        status: "REAUTH_REQUIRED",
        lastError,
      },
    });
  }

  async disconnectConnection(id: string): Promise<MarketplaceConnectionRecord> {
    return getPrisma().marketplaceConnection.update({
      where: { id },
      data: {
        accessTokenEncrypted: null,
        refreshTokenEncrypted: null,
        tokenExpiresAt: null,
        refreshExpiresAt: null,
        status: "DISCONNECTED",
        lastError: null,
      },
    });
  }

  async createOAuthState(input: {
    stateHash: string;
    userId: string;
    marketplace: MarketplaceChannel;
    codeVerifier: string | null;
    reconnectConnectionId: string | null;
    expiresAt: Date;
  }): Promise<MarketplaceOAuthStateRecord> {
    return getPrisma().marketplaceOAuthState.create({
      data: input,
    });
  }

  async consumeOAuthState(params: {
    stateHash: string;
    marketplace: MarketplaceChannel;
    now: Date;
  }): Promise<MarketplaceOAuthStateRecord | null> {
    const prisma = getPrisma();
    const updated = await prisma.marketplaceOAuthState.updateMany({
      where: {
        stateHash: params.stateHash,
        marketplace: params.marketplace,
        usedAt: null,
        expiresAt: { gt: params.now },
      },
      data: {
        usedAt: params.now,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return prisma.marketplaceOAuthState.findUnique({
      where: { stateHash: params.stateHash },
    });
  }

  async createAuditLog(input: MarketplaceAuditLogInput): Promise<void> {
    await getPrisma().marketplaceAuditLog.create({
      data: {
        userId: input.userId ?? null,
        connectionId: input.connectionId ?? null,
        marketplace: input.marketplace ?? null,
        eventType: input.eventType,
        ipAnonymized: input.ipAnonymized ?? null,
        metadata: (input.metadata ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
      },
    });
  }
}
