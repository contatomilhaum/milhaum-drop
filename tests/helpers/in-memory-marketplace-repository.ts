import { randomUUID } from "node:crypto";
import type {
  MarketplaceAuditLogInput,
  MarketplaceChannel,
  MarketplaceConnectionRecord,
  MarketplaceOAuthStateRecord,
  MarketplaceRepository,
  UpsertConnectionInput,
} from "@/modules/marketplaces/types";

export class InMemoryMarketplaceRepository implements MarketplaceRepository {
  readonly connections = new Map<string, MarketplaceConnectionRecord>();
  readonly oauthStates = new Map<string, MarketplaceOAuthStateRecord>();
  readonly auditLogs: Array<MarketplaceAuditLogInput & { id: string; createdAt: Date }> = [];

  async listConnectionsByUser(
    userId: string,
    includeDisconnected = true
  ): Promise<MarketplaceConnectionRecord[]> {
    return Array.from(this.connections.values())
      .filter((c) => {
        if (c.userId !== userId) return false;
        if (!includeDisconnected && c.status === "DISCONNECTED") return false;
        return true;
      })
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findConnectionById(id: string): Promise<MarketplaceConnectionRecord | null> {
    return this.connections.get(id) ?? null;
  }

  async findActiveConnectionBySeller(
    marketplace: MarketplaceChannel,
    externalSellerId: string
  ): Promise<MarketplaceConnectionRecord | null> {
    for (const c of this.connections.values()) {
      if (
        c.marketplace === marketplace &&
        c.externalSellerId === externalSellerId &&
        c.status !== "DISCONNECTED"
      ) {
        return c;
      }
    }
    return null;
  }

  async upsertUserConnection(
    input: UpsertConnectionInput
  ): Promise<{ connection: MarketplaceConnectionRecord; isReconnect: boolean }> {
    const now = new Date();

    for (const existing of this.connections.values()) {
      if (
        existing.userId === input.userId &&
        existing.marketplace === input.marketplace &&
        existing.externalSellerId === input.externalSellerId
      ) {
        const updated: MarketplaceConnectionRecord = {
          ...existing,
          storeName: input.storeName,
          accessTokenEncrypted: input.accessTokenEncrypted,
          refreshTokenEncrypted: input.refreshTokenEncrypted,
          tokenExpiresAt: input.tokenExpiresAt,
          refreshExpiresAt: input.refreshExpiresAt,
          status: "ACTIVE",
          lastError: null,
          updatedAt: now,
        };
        this.connections.set(existing.id, updated);
        return { connection: updated, isReconnect: true };
      }
    }

    const created: MarketplaceConnectionRecord = {
      id: randomUUID(),
      userId: input.userId,
      marketplace: input.marketplace,
      externalSellerId: input.externalSellerId,
      storeName: input.storeName,
      customLabel: null,
      accessTokenEncrypted: input.accessTokenEncrypted,
      refreshTokenEncrypted: input.refreshTokenEncrypted,
      tokenExpiresAt: input.tokenExpiresAt,
      refreshExpiresAt: input.refreshExpiresAt,
      status: "ACTIVE",
      lastSyncAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };
    this.connections.set(created.id, created);
    return { connection: created, isReconnect: false };
  }

  async updateConnectionLabel(
    id: string,
    customLabel: string | null
  ): Promise<MarketplaceConnectionRecord> {
    const existing = this.connections.get(id);
    if (!existing) {
      throw new Error("Connection not found");
    }
    const updated: MarketplaceConnectionRecord = {
      ...existing,
      customLabel,
      updatedAt: new Date(),
    };
    this.connections.set(id, updated);
    return updated;
  }

  async updateConnectionTokens(params: {
    id: string;
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string | null;
    tokenExpiresAt: Date;
    refreshExpiresAt: Date | null;
    expectedUpdatedAt?: Date;
  }): Promise<MarketplaceConnectionRecord | null> {
    const existing = this.connections.get(params.id);
    if (!existing) {
      return null;
    }
    if (
      params.expectedUpdatedAt &&
      existing.updatedAt.getTime() !== params.expectedUpdatedAt.getTime()
    ) {
      return null;
    }

    const updated: MarketplaceConnectionRecord = {
      ...existing,
      accessTokenEncrypted: params.accessTokenEncrypted,
      refreshTokenEncrypted: params.refreshTokenEncrypted,
      tokenExpiresAt: params.tokenExpiresAt,
      refreshExpiresAt: params.refreshExpiresAt,
      status: "ACTIVE",
      lastError: null,
      updatedAt: new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1)),
    };
    this.connections.set(params.id, updated);
    return updated;
  }

  async markConnectionReauthRequired(
    id: string,
    lastError: string
  ): Promise<MarketplaceConnectionRecord> {
    const existing = this.connections.get(id);
    if (!existing) {
      throw new Error("Connection not found");
    }
    const updated: MarketplaceConnectionRecord = {
      ...existing,
      status: "REAUTH_REQUIRED",
      lastError,
      updatedAt: new Date(),
    };
    this.connections.set(id, updated);
    return updated;
  }

  async disconnectConnection(id: string): Promise<MarketplaceConnectionRecord> {
    const existing = this.connections.get(id);
    if (!existing) {
      throw new Error("Connection not found");
    }
    const updated: MarketplaceConnectionRecord = {
      ...existing,
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      tokenExpiresAt: null,
      refreshExpiresAt: null,
      status: "DISCONNECTED",
      lastError: null,
      updatedAt: new Date(),
    };
    this.connections.set(id, updated);
    return updated;
  }

  async createOAuthState(input: {
    stateHash: string;
    userId: string;
    marketplace: MarketplaceChannel;
    codeVerifier: string | null;
    reconnectConnectionId: string | null;
    expiresAt: Date;
  }): Promise<MarketplaceOAuthStateRecord> {
    const record: MarketplaceOAuthStateRecord = {
      id: randomUUID(),
      stateHash: input.stateHash,
      userId: input.userId,
      marketplace: input.marketplace,
      codeVerifier: input.codeVerifier,
      reconnectConnectionId: input.reconnectConnectionId,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.oauthStates.set(record.stateHash, record);
    return record;
  }

  async consumeOAuthState(params: {
    stateHash: string;
    marketplace: MarketplaceChannel;
    now: Date;
  }): Promise<MarketplaceOAuthStateRecord | null> {
    const existing = this.oauthStates.get(params.stateHash);
    if (!existing) return null;
    if (existing.marketplace !== params.marketplace) return null;
    if (existing.usedAt !== null) return null;
    if (existing.expiresAt.getTime() <= params.now.getTime()) return null;

    const consumed: MarketplaceOAuthStateRecord = {
      ...existing,
      usedAt: params.now,
    };
    this.oauthStates.set(params.stateHash, consumed);
    return consumed;
  }

  async createAuditLog(input: MarketplaceAuditLogInput): Promise<void> {
    this.auditLogs.push({
      ...input,
      id: randomUUID(),
      createdAt: new Date(),
    });
  }
}
