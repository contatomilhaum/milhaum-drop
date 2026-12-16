import { AppShell } from "@/components/auth/AppShell";
import { DropshippingHubClient } from "@/components/dropshipping/DropshippingHubClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createDropshippingModule } from "@/modules/dropshipping";

export const dynamic = "force-dynamic";

export default async function DropshippingPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { catalogService } = createDropshippingModule();

  const [initialCatalog, initialMyListings] = await Promise.all([
    catalogService.listCatalog(publicUser.id, { page: 1, pageSize: 10 }),
    catalogService.listMyListings(publicUser.id, { page: 1, pageSize: 10 }),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <DropshippingHubClient
        initialTab={
          initialMyListings.totalAllSaved > 0 ? "MY_FAVORITES" : "CATALOG"
        }
        initialCatalog={initialCatalog}
        initialMyListings={initialMyListings}
      />
    </AppShell>
  );
}
