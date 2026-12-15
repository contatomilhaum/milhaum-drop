import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function GerenciamentoAnunciosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Gerenciamento · Anúncios"
        title="Anúncios e Associações"
        description="Publique novos anúncios em múltiplos marketplaces em 1 clique e associe anúncios já existentes aos seus produtos internos."
        highlights={[
          "Associação e desassociação de anúncios já existentes nas contas conectadas",
          "Publicação unificada em Mercado Livre, Shopee e TikTok Shop a partir dos produtos internos",
        ]}
      />
    </AppShell>
  );
}
