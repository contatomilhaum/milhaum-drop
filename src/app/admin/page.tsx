import Link from "next/link";
import { requireAdminPageSession } from "@/lib/auth/require-admin";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  await requireAdminPageSession("/admin");
  const { adminService } = createAdminModule();
  const overview = await adminService.getOverview();

  const cards = [
    {
      label: "Total de contas",
      value: overview.totalUsers,
      hint: "Usuários cadastrados na plataforma",
      accent: "text-slate-900",
    },
    {
      label: "Assinatura ACTIVE",
      value: overview.activeTierUsers,
      hint: "Contas com acesso completo",
      accent: "text-emerald-700",
    },
    {
      label: "Modo DEMO",
      value: overview.demoTierUsers,
      hint: "Contas aguardando ativação",
      accent: "text-amber-700",
    },
    {
      label: "Administradores",
      value: overview.adminUsers,
      hint: "Contas com papel ADMIN",
      accent: "text-indigo-700",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Área restrita
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Painel Administrador
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe os indicadores gerais de contas e gerencie permissões da
            plataforma.
          </p>
        </div>

        <Link
          href="/admin/usuarios"
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Gerenciar usuários
        </Link>
      </div>

      <section
        aria-label="Resumo de contas"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
              {card.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Áreas administrativas
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            href="/admin/usuarios"
            className="rounded-lg border border-slate-200 p-4 transition hover:border-slate-900 hover:bg-slate-50"
          >
            <p className="text-sm font-semibold text-slate-900">Usuários</p>
            <p className="mt-1 text-xs text-slate-600">
              Buscar contas, consultar detalhes protegidos e alterar nível de
              acesso ou papel.
            </p>
          </Link>

          <Link
            href="/admin/dropshipping"
            className="rounded-lg border border-slate-200 p-4 transition hover:border-slate-900 hover:bg-slate-50"
          >
            <p className="text-sm font-semibold text-slate-900">
              Produtos do Dropshipping
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Catálogo global, galeria unificada, importação em massa e cadastro
              de fornecedores com chave PIX.
            </p>
          </Link>

          <Link
            href="/admin/pedidos-fabricantes"
            className="rounded-lg border border-slate-200 p-4 transition hover:border-slate-900 hover:bg-slate-50"
          >
            <p className="text-sm font-semibold text-slate-900">
              Pedidos para Fabricantes
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Conferir comprovantes e etiquetas, copiar resumo e gerenciar
              status (CREATED, PAID, SENT, CANCELED).
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
