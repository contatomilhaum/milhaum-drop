import { AppShell } from "@/components/auth/AppShell";
import { ListingsManagementClient } from "@/components/management/ListingsManagementClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createDropshippingModule } from "@/modules/dropshipping";
import { createManagementModule } from "@/modules/management";

export const dynamic = "force-dynamic";

export default async function GerenciamentoAnunciosPage(props: {
  searchParams?: Promise<{ dropshippingProductId?: string }>;
}) {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { listingService, productService } = createManagementModule();
  const { catalogService } = createDropshippingModule();
  const resolvedSearchParams = props.searchParams
    ? await props.searchParams
    : {};
  const preselectedDropshippingProductId =
    typeof resolvedSearchParams.dropshippingProductId === "string" &&
    resolvedSearchParams.dropshippingProductId.trim().length > 0
      ? resolvedSearchParams.dropshippingProductId.trim()
      : null;

  const [initialListings, productsPage, availableDropshippingProducts] =
    await Promise.all([
      listingService.listListings(publicUser.id, { page: 1, pageSize: 10 }),
      productService.listProducts(publicUser.id, { page: 1, pageSize: 50 }),
      catalogService.listAvailableForListingBuilder(publicUser.id),
    ]);

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ListingsManagementClient
        initialListings={initialListings}
        availableProducts={productsPage.items}
        availableDropshippingProducts={availableDropshippingProducts}
        preselectedDropshippingProductId={preselectedDropshippingProductId}
      />
    </AppShell>
  );
}
