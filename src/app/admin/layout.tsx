import type { ReactNode } from "react";
import { AppShell } from "@/components/auth/AppShell";
import { requireAdminPageSession } from "@/lib/auth/require-admin";
import { toPublicUserDto } from "@/modules/auth/profile.service";
import { createMarketplacesModule } from "@/modules/marketplaces";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await requireAdminPageSession("/admin");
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
      {children}
    </AppShell>
  );
}
