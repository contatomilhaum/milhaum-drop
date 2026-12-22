import { AppShell } from "@/components/auth/AppShell";
import { ProductPerformanceClient } from "@/components/analytics/ProductPerformanceClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createAnalyticsModule } from "@/modules/analytics";

export const dynamic = "force-dynamic";

export default async function AnaliticoDesempenhoProdutosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { analyticsService } = createAnalyticsModule();
  const [initialData, connections] = await Promise.all([
    analyticsService.getProductPerformance(publicUser.id, {
      period: "30d",
      origin: "ALL",
      sortBy: "totalRevenue",
      sortDir: "desc",
    }),
    analyticsService.listConnections(publicUser.id),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ProductPerformanceClient
        initialData={initialData}
        connections={connections}
      />
    </AppShell>
  );
}
