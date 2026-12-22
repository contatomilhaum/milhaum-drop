import { AppShell } from "@/components/auth/AppShell";
import { ListingPerformanceClient } from "@/components/analytics/ListingPerformanceClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createAnalyticsModule } from "@/modules/analytics";

export const dynamic = "force-dynamic";

export default async function AnaliticoDesempenhoAnunciosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { analyticsService } = createAnalyticsModule();
  const [initialData, connections] = await Promise.all([
    analyticsService.getListingPerformance(publicUser.id, {
      page: 1,
      pageSize: 10,
      sortBy: "units30d",
      sortDir: "desc",
    }),
    analyticsService.listConnections(publicUser.id),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ListingPerformanceClient
        initialData={initialData}
        connections={connections}
      />
    </AppShell>
  );
}
