import { requirePageSession } from "@/lib/auth/require-session";
import { toPublicUserDto } from "@/modules/auth/profile.service";
import { createMarketplacesModule } from "@/modules/marketplaces";

export async function requireShellSession() {
  const { user } = await requirePageSession();
  const { connectionService } = createMarketplacesModule();
  const overview = await connectionService.getOverview(
    user.id,
    user.accessTier,
    false
  );

  return {
    user,
    publicUser: toPublicUserDto(user),
    reauthRequiredCount: overview.reauthRequiredCount,
  };
}
