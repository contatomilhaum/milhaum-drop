import { AppShell } from "@/components/auth/AppShell";
import { SalesOrdersClient } from "@/components/sales/SalesOrdersClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createSalesModule } from "@/modules/sales";

export const dynamic = "force-dynamic";

export default async function VendasPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { salesService } = createSalesModule();
  const initialData = await salesService.listOrders(publicUser.id, {
    period: "30d",
    page: 1,
  });

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <SalesOrdersClient initialData={initialData} />
    </AppShell>
  );
}
