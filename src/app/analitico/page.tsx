import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function AnaliticoPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Analítico"
        title="Dashboard e Indicadores Analíticos"
        description="Visão executiva de faturamento, líquido de marketplace, lucro bruto e desempenho por anúncio e canal."
        highlights={[
          "Dashboard com 4 KPIs principais, modo privacidade (olho) e gráfico Resumo de Receitas",
          "Desempenho por anúncio em janelas de 30, 60, 90 e 120 dias",
          "Produtos internos analíticos com exportação e resumo comparativo mensal por marketplace",
        ]}
      />
    </AppShell>
  );
}
