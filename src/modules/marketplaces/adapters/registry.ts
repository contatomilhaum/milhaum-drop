import { getEnv } from "@/lib/env";
import {
  ALL_MARKETPLACE_CHANNELS,
  channelDisplayLabel,
  channelToSlug,
  type MarketplaceChannel,
  type MarketplaceChannelAvailabilityDto,
  type MarketplaceOAuthAdapter,
} from "../types";
import { MercadoLivreOAuthAdapter } from "./mercado-livre.adapter";
import { ShopeeOAuthAdapter } from "./shopee.adapter";
import { TikTokShopOAuthAdapter } from "./tiktok-shop.adapter";

export function isMarketplaceEnabled(channel: MarketplaceChannel): boolean {
  const env = getEnv();
  switch (channel) {
    case "MERCADO_LIVRE":
      return env.ENABLE_ML;
    case "SHOPEE":
      return env.ENABLE_SHOPEE;
    case "TIKTOK_SHOP":
      return env.ENABLE_TIKTOK_SHOP;
  }
}

export function createMarketplaceAdapters(): Record<
  MarketplaceChannel,
  MarketplaceOAuthAdapter
> {
  return {
    MERCADO_LIVRE: new MercadoLivreOAuthAdapter(),
    SHOPEE: new ShopeeOAuthAdapter(),
    TIKTOK_SHOP: new TikTokShopOAuthAdapter(),
  };
}

export function getMarketplaceChannelAvailability(
  adapters: Record<MarketplaceChannel, MarketplaceOAuthAdapter>
): MarketplaceChannelAvailabilityDto[] {
  return ALL_MARKETPLACE_CHANNELS.map((channel) => ({
    channel,
    slug: channelToSlug(channel),
    label: channelDisplayLabel(channel),
    enabled: isMarketplaceEnabled(channel),
    configured: adapters[channel].isConfigured(),
  }));
}
