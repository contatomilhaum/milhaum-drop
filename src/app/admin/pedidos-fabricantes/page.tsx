import { requireAdminPageSession } from "@/lib/auth/require-admin";
import { AdminSupplierOrdersClient } from "@/components/admin/supplier-orders/AdminSupplierOrdersClient";

export const dynamic = "force-dynamic";

export default async function AdminSupplierOrdersPage() {
  await requireAdminPageSession("/admin/pedidos-fabricantes");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Administrador
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          Pedidos para Fabricantes
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Acompanhe pedidos de todos os vendedores, confira comprovantes e
          etiquetas, copie o resumo e atualize o status operacional.
        </p>
      </div>

      <AdminSupplierOrdersClient />
    </div>
  );
}
