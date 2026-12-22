import { AppShell } from "@/components/auth/AppShell";
import { FinancialSummaryClient } from "@/components/analytics/FinancialSummaryClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createAnalyticsModule } from "@/modules/analytics";

export const dynamic = "force-dynamic";

export default async function AnaliticoResumoFinanceiroPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { analyticsService } = createAnalyticsModule();
  const [initialData, connections] = await Promise.all([
    analyticsService.getFinancialSummary(publicUser.id, { months: 6 }),
    analyticsService.listConnections(publicUser.id),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <FinancialSummaryClient
        initialData={initialData}
        connections={connections}
      />
    </AppShell>
  );
}
