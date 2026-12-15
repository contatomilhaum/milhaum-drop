import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function CurvaAbcPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Vendas · Curva ABC"
        title="Curva ABC de Produtos"
        description="Identifique rapidamente os produtos que concentram seu faturamento e margem (Curvas A, B, C e Z)."
        highlights={[
          "4 cards consolidados (Curva A, B, C e Z) com unidades vendidas, faturamento e lucro bruto (%)",
          "Tabela ranqueada por produto com badge de classificação e filtros de loja/conta",
        ]}
      />
    </AppShell>
  );
}
