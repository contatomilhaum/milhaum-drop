"use client";

import {
  ALL_MARKETPLACE_CHANNELS,
  channelDisplayLabel,
  type MarketplaceChannel,
  type PublicMarketplaceConnectionDto,
} from "@/modules/marketplaces/types";

interface MarketplaceFilterBarProps {
  connections: PublicMarketplaceConnectionDto[];
  selectedMarketplace: MarketplaceChannel | "ALL";
  selectedConnectionId: string | "ALL";
  onMarketplaceChange: (value: MarketplaceChannel | "ALL") => void;
  onConnectionChange: (value: string | "ALL") => void;
}

export function MarketplaceFilterBar({
  connections,
  selectedMarketplace,
  selectedConnectionId,
  onMarketplaceChange,
  onConnectionChange,
}: MarketplaceFilterBarProps) {
  const selectableConnections = connections.filter((c) => {
    if (c.status === "DISCONNECTED") return false;
    if (selectedMarketplace !== "ALL" && c.marketplace !== selectedMarketplace) {
      return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex flex-col gap-1 sm:min-w-44">
        <label
          htmlFor="global-marketplace-filter"
          className="text-xs font-medium text-slate-600"
        >
          Marketplace
        </label>
        <select
          id="global-marketplace-filter"
          value={selectedMarketplace}
          onChange={(e) => {
            const next = e.target.value as MarketplaceChannel | "ALL";
            onMarketplaceChange(next);
            onConnectionChange("ALL");
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">Todos</option>
          {ALL_MARKETPLACE_CHANNELS.map((channel) => (
            <option key={channel} value={channel}>
              {channelDisplayLabel(channel)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1 sm:min-w-52">
        <label
          htmlFor="global-account-filter"
          className="text-xs font-medium text-slate-600"
        >
          Conta / Loja
        </label>
        <select
          id="global-account-filter"
          value={selectedConnectionId}
          onChange={(e) => onConnectionChange(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">Todas</option>
          {selectableConnections.map((conn) => (
            <option key={conn.id} value={conn.id}>
              {conn.displayName} ({channelDisplayLabel(conn.marketplace)})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
