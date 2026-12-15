import { AppShell } from "@/components/auth/AppShell";
import { PerfilPageClient } from "@/components/auth/PerfilPageClient";
import { requirePageSession } from "@/lib/auth/require-session";
import {
  toProfileDetailDto,
  toPublicUserDto,
} from "@/modules/auth/profile.service";
import { createMarketplacesModule } from "@/modules/marketplaces";

export default async function PerfilPage() {
  const { user } = await requirePageSession();
  const { connectionService } = createMarketplacesModule();
  const overview = await connectionService.getOverview(
    user.id,
    user.accessTier,
    false
  );

  return (
    <AppShell
      user={toPublicUserDto(user)}
      reauthRequiredCount={overview.reauthRequiredCount}
    >
      <PerfilPageClient initialProfile={toProfileDetailDto(user)} />
    </AppShell>
  );
}
