import { requireAdminPageSession } from "@/lib/auth/require-admin";
import { AdminUsersClient } from "@/components/admin/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const { user } = await requireAdminPageSession("/admin/usuarios");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Administrador
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          Gestão de Usuários
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Consulte contas, visualize dados pessoais protegidos sob auditoria e
          gerencie níveis de assinatura (DEMO/ACTIVE) e papéis (USER/ADMIN).
        </p>
      </div>

      <AdminUsersClient currentAdminId={user.id} />
    </div>
  );
}
