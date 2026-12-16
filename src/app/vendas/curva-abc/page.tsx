import { AppShell } from "@/components/auth/AppShell";
import { AbcCurveClient } from "@/components/sales/AbcCurveClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createSalesModule } from "@/modules/sales";

export const dynamic = "force-dynamic";

export default async function CurvaAbcPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { repo, salesService } = createSalesModule();
  const [initialData, connections] = await Promise.all([
    salesService.getAbcCurve(publicUser.id, { period: "30d" }),
    repo.listUserConnections(publicUser.id),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <AbcCurveClient initialData={initialData} connections={connections} />
    </AppShell>
  );
}
