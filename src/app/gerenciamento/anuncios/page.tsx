import { AppShell } from "@/components/auth/AppShell";
import { ListingsManagementClient } from "@/components/management/ListingsManagementClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createManagementModule } from "@/modules/management";

export const dynamic = "force-dynamic";

export default async function GerenciamentoAnunciosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { listingService, productService } = createManagementModule();

  const [initialListings, productsPage] = await Promise.all([
    listingService.listListings(publicUser.id, { page: 1, pageSize: 10 }),
    productService.listProducts(publicUser.id, { page: 1, pageSize: 50 }),
  ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ListingsManagementClient
        initialListings={initialListings}
        availableProducts={productsPage.items}
      />
    </AppShell>
  );
}
