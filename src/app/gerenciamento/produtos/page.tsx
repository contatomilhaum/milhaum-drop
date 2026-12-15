import { AppShell } from "@/components/auth/AppShell";
import { ProductsManagementClient } from "@/components/management/ProductsManagementClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { createManagementModule } from "@/modules/management";

export const dynamic = "force-dynamic";

export default async function GerenciamentoProdutosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { productService } = createManagementModule();
  const initialData = await productService.listProducts(publicUser.id, {
    page: 1,
    pageSize: 10,
  });

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ProductsManagementClient initialData={initialData} />
    </AppShell>
  );
}
