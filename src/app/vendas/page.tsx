import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function VendasPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Vendas"
        title="Listagem de Vendas"
        description="Acompanhe todos os pedidos dos marketplaces conectados com filtros avançados e demonstrativo financeiro detalhado."
        highlights={[
          "Filtros por período, marketplace, conta/loja e busca por pedido ou SKU",
          "Cards com comissão, taxa logística, imposto, custo do produto, lucro e margem (%)",
          "Visão expandida do pedido com opção de adicionar custo eventual",
        ]}
      />
    </AppShell>
  );
}
