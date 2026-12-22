import { AppShell } from "@/components/auth/AppShell";
import { OverviewClient } from "@/components/analytics/OverviewClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createAnalyticsModule } from "@/modules/analytics";

export const dynamic = "force-dynamic";

export default async function AnaliticoVisaoGeralPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { analyticsService } = createAnalyticsModule();
  const [initialData, connections] = await Promise.all([
    analyticsService.getOverview(publicUser.id, { period: "7d" }),
    analyticsService.listConnections(publicUser.id),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <OverviewClient initialData={initialData} connections={connections} />
    </AppShell>
  );
}
