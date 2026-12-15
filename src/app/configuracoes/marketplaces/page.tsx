import { AppShell } from "@/components/auth/AppShell";
import { MarketplaceSettingsClient } from "@/components/marketplaces/MarketplaceSettingsClient";
import { requirePageSession } from "@/lib/auth/require-session";
import { toPublicUserDto } from "@/modules/auth/profile.service";
import { createMarketplacesModule } from "@/modules/marketplaces";

export default async function MarketplacesSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    oauth?: string;
    channel?: string;
    code?: string;
    reconnected?: string;
  }>;
}) {
  const { user } = await requirePageSession();
  const params = await searchParams;
  const { connectionService } = createMarketplacesModule();
  const overview = await connectionService.getOverview(
    user.id,
    user.accessTier,
    true
  );

  return (
    <AppShell
      user={toPublicUserDto(user)}
      reauthRequiredCount={overview.reauthRequiredCount}
    >
      <MarketplaceSettingsClient
        initialOverview={overview}
        oauthFeedback={params}
      />
    </AppShell>
  );
}
