import { AppShell } from "@/components/auth/AppShell";
import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";
import { requireShellSession } from "@/lib/auth/load-shell-context";

export default async function GerenciamentoProdutosPage() {
  const { publicUser, reauthRequiredCount } = await requireShellSession();

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      <ModulePlaceholder
        sectionLabel="Gerenciamento · Produtos"
        title="Produtos Internos"
        description="Cadastre seus produtos próprios manualmente ou em lote por planilha para controlar custos e vincular anúncios."
        highlights={[
          "Cadastro manual (+ Novo Produto) com SKU interno, imagem, preço de custo e custo extra",
          "Importação em massa via planilha (.xlsx / .csv) e busca paginada",
          "Visualização dos marketplaces associados em cada produto",
        ]}
      />
    </AppShell>
  );
}
