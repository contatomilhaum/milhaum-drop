import { requireAdminPageSession } from "@/lib/auth/require-admin";
import { AdminDropshippingClient } from "@/components/admin/dropshipping/AdminDropshippingClient";

export const dynamic = "force-dynamic";

export default async function AdminDropshippingPage() {
  await requireAdminPageSession("/admin/dropshipping");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Administrador
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          Produtos do Dropshipping
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie o catálogo global de fabricantes, importe planilhas em massa
          e cadastre fornecedores com suas respectivas chaves PIX.
        </p>
      </div>

      <AdminDropshippingClient />
    </div>
  );
}
