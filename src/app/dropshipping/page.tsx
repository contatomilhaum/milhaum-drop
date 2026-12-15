import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function DropshippingPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Dropshipping"
        title="Catálogo de Fabricantes e Meus Anúncios"
        description="Explore produtos de fabricantes parceiros com estoque por variação/SKU e emita pedidos sem estoque próprio."
        highlights={[
          "Catálogo virtual com expansão de variações, SKU e disponibilidade em tempo real",
          "Lista pessoal Meus Anúncios com busca, paginação e publicação nos marketplaces",
          "Emissão de pedido direto ao fabricante protegida pela trava cadastral CompletarPerfil",
        ]}
      />
    </AppShell>
  );
}
