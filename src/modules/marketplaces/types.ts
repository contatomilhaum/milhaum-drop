import { z } from "zod";

export type MarketplaceChannel =
  | "MERCADO_LIVRE"
  | "SHOPEE"
  | "TIKTOK_SHOP";

export type MarketplaceChannelSlug =
  | "mercado-livre"
  | "shopee"
  | "tiktok-shop";

export type MarketplaceConnectionStatus =
  | "ACTIVE"
  | "SYNCING"
  | "REAUTH_REQUIRED"
  | "DISCONNECTED";

export interface MarketplaceConnectionRecord {
  id: string;
  userId: string;
  marketplace: MarketplaceChannel;
  externalSellerId: string;
  storeName: string;
  customLabel: string | null;
  accessTokenEncrypted: string | null;
  refreshTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
  refreshExpiresAt: Date | null;
  status: MarketplaceConnectionStatus;
  lastSyncAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketplaceOAuthStateRecord {
  id: string;
  stateHash: string;
  userId: string;
  marketplace: MarketplaceChannel;
  codeVerifier: string | null;
  reconnectConnectionId: string | null;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MarketplaceAuditLogInput {
  userId?: string | null;
  connectionId?: string | null;
  marketplace?: MarketplaceChannel | null;
  eventType:
    | "OAUTH_STARTED"
    | "CONNECTED"
    | "RECONNECTED"
    | "LABEL_UPDATED"
    | "REFRESH_SUCCEEDED"
    | "REFRESH_FAILED"
    | "REAUTH_REQUIRED"
    | "DISCONNECTED"
    | "CONFLICT_BLOCKED";
  ipAnonymized?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface PublicMarketplaceConnectionDto {
  id: string;
  marketplace: MarketplaceChannel;
  externalSellerId: string;
  storeName: string;
  customLabel: string | null;
  displayName: string;
  status: MarketplaceConnectionStatus;
  tokenExpiresAt: string | null;
  refreshExpiresAt: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceChannelAvailabilityDto {
  channel: MarketplaceChannel;
  slug: MarketplaceChannelSlug;
  label: string;
  enabled: boolean;
  configured: boolean;
}

export interface MarketplaceOverviewDto {
  accessTier: "DEMO" | "ACTIVE";
  channels: MarketplaceChannelAvailabilityDto[];
  reauthRequiredCount: number;
  connections: PublicMarketplaceConnectionDto[];
}

export interface MarketplaceTokenSet {
  accessToken: string;
  refreshToken: string | null;
  expiresInSeconds: number;
  refreshExpiresInSeconds?: number | null;
  externalSellerId?: string;
  storeName?: string;
}

export interface MarketplaceOAuthAdapter {
  readonly channel: MarketplaceChannel;
  isConfigured(): boolean;
  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge?: string;
    redirectUri: string;
  }): string;
  exchangeCode(params: {
    code: string;
    codeVerifier?: string | null;
    redirectUri: string;
    shopId?: string | null;
  }): Promise<MarketplaceTokenSet>;
  refreshAccessToken(params: {
    refreshToken: string;
    externalSellerId: string;
  }): Promise<MarketplaceTokenSet>;
  fetchSellerProfile(params: {
    accessToken: string;
    externalSellerId?: string | null;
  }): Promise<{ externalSellerId: string; storeName: string }>;
}

/**
 * Ponto de extensão para os módulos futuros (Gerenciamento e Vendas) acoplarem sincronização inicial/incremental.
 */
export interface MarketplaceSyncHook {
  onConnectionActivated(params: {
    connection: PublicMarketplaceConnectionDto;
    isReconnect: boolean;
  }): Promise<void>;
}

export class MarketplaceTokenRevokedError extends Error {
  constructor(message = "Autorização revogada ou refresh token expirado no marketplace.") {
    super(message);
    this.name = "MarketplaceTokenRevokedError";
  }
}

export class MarketplaceTransientError extends Error {
  readonly status?: number;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    message: string;
    status?: number;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = "MarketplaceTransientError";
    this.status = params.status;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export interface UpsertConnectionInput {
  userId: string;
  marketplace: MarketplaceChannel;
  externalSellerId: string;
  storeName: string;
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string | null;
  tokenExpiresAt: Date;
  refreshExpiresAt: Date | null;
}

export interface MarketplaceRepository {
  listConnectionsByUser(
    userId: string,
    includeDisconnected?: boolean
  ): Promise<MarketplaceConnectionRecord[]>;
  findConnectionById(id: string): Promise<MarketplaceConnectionRecord | null>;
  findActiveConnectionBySeller(
    marketplace: MarketplaceChannel,
    externalSellerId: string
  ): Promise<MarketplaceConnectionRecord | null>;
  upsertUserConnection(
    input: UpsertConnectionInput
  ): Promise<{ connection: MarketplaceConnectionRecord; isReconnect: boolean }>;
  updateConnectionLabel(
    id: string,
    customLabel: string | null
  ): Promise<MarketplaceConnectionRecord>;
  updateConnectionTokens(params: {
    id: string;
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string | null;
    tokenExpiresAt: Date;
    refreshExpiresAt: Date | null;
    expectedUpdatedAt?: Date;
  }): Promise<MarketplaceConnectionRecord | null>;
  markConnectionReauthRequired(
    id: string,
    lastError: string
  ): Promise<MarketplaceConnectionRecord>;
  disconnectConnection(id: string): Promise<MarketplaceConnectionRecord>;
  createOAuthState(input: {
    stateHash: string;
    userId: string;
    marketplace: MarketplaceChannel;
    codeVerifier: string | null;
    reconnectConnectionId: string | null;
    expiresAt: Date;
  }): Promise<MarketplaceOAuthStateRecord>;
  consumeOAuthState(params: {
    stateHash: string;
    marketplace: MarketplaceChannel;
    now: Date;
  }): Promise<MarketplaceOAuthStateRecord | null>;
  createAuditLog(input: MarketplaceAuditLogInput): Promise<void>;
}

const SLUG_TO_CHANNEL: Record<MarketplaceChannelSlug, MarketplaceChannel> = {
  "mercado-livre": "MERCADO_LIVRE",
  shopee: "SHOPEE",
  "tiktok-shop": "TIKTOK_SHOP",
};

const CHANNEL_TO_SLUG: Record<MarketplaceChannel, MarketplaceChannelSlug> = {
  MERCADO_LIVRE: "mercado-livre",
  SHOPEE: "shopee",
  TIKTOK_SHOP: "tiktok-shop",
};

const CHANNEL_LABELS: Record<MarketplaceChannel, string> = {
  MERCADO_LIVRE: "Mercado Livre",
  SHOPEE: "Shopee",
  TIKTOK_SHOP: "TikTok Shop",
};

export const ALL_MARKETPLACE_CHANNELS: MarketplaceChannel[] = [
  "MERCADO_LIVRE",
  "SHOPEE",
  "TIKTOK_SHOP",
];

export function parseChannelSlug(slug: string): MarketplaceChannel | null {
  return SLUG_TO_CHANNEL[slug as MarketplaceChannelSlug] ?? null;
}

export function channelToSlug(
  channel: MarketplaceChannel
): MarketplaceChannelSlug {
  return CHANNEL_TO_SLUG[channel];
}

export function channelDisplayLabel(channel: MarketplaceChannel): string {
  return CHANNEL_LABELS[channel];
}

export function toPublicMarketplaceConnectionDto(
  record: MarketplaceConnectionRecord
): PublicMarketplaceConnectionDto {
  const customLabel = record.customLabel?.trim() || null;
  return {
    id: record.id,
    marketplace: record.marketplace,
    externalSellerId: record.externalSellerId,
    storeName: record.storeName,
    customLabel,
    displayName: customLabel ?? record.storeName,
    status: record.status,
    tokenExpiresAt: record.tokenExpiresAt
      ? record.tokenExpiresAt.toISOString()
      : null,
    refreshExpiresAt: record.refreshExpiresAt
      ? record.refreshExpiresAt.toISOString()
      : null,
    lastSyncAt: record.lastSyncAt ? record.lastSyncAt.toISOString() : null,
    lastError: record.lastError,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export const connectChannelBodySchema = z
  .object({
    reconnectConnectionId: z.string().uuid().optional(),
  })
  .optional();

export const updateConnectionLabelSchema = z.object({
  customLabel: z
    .string()
    .trim()
    .max(60, "O apelido deve ter no máximo 60 caracteres.")
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const disconnectConnectionSchema = z.object({
  confirm: z.literal(true, {
    errorMap: () => ({
      message: "Confirme a desconexão da loja para prosseguir.",
    }),
  }),
});
