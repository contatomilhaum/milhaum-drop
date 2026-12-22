"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicUserDto } from "@/modules/auth/types";

interface AppShellProps {
  user: PublicUserDto;
  reauthRequiredCount?: number;
  children: React.ReactNode;
}

interface NavChildItem {
  href: string;
  label: string;
}

interface NavEntry {
  id: string;
  label: string;
  href?: string;
  adminOnly?: boolean;
  children?: NavChildItem[];
}

const NAV_ENTRIES: NavEntry[] = [
  { id: "painel", label: "Painel", href: "/" },
  {
    id: "vendas",
    label: "Vendas",
    href: "/vendas",
    children: [{ href: "/vendas/curva-abc", label: "Curva ABC" }],
  },
  {
    id: "analitico",
    label: "Analítico",
    href: "/analitico",
    children: [
      { href: "/analitico", label: "Visão Geral" },
      { href: "/analitico/resumo-financeiro", label: "Resumo Financeiro" },
      { href: "/analitico/desempenho-anuncios", label: "Desempenho por Anúncio" },
      { href: "/analitico/desempenho-produtos", label: "Desempenho por Produto" },
    ],
  },
  {
    id: "gerenciamento",
    label: "Gerenciamento",
    children: [
      { href: "/gerenciamento/produtos", label: "Produtos" },
      { href: "/gerenciamento/anuncios", label: "Anúncios" },
    ],
  },
  { id: "dropshipping", label: "Dropshipping", href: "/dropshipping" },
  {
    id: "configuracoes",
    label: "Configurações",
    children: [
      { href: "/perfil", label: "Meu Perfil" },
      { href: "/configuracoes/integracoes", label: "Integrações" },
    ],
  },
  {
    id: "admin",
    label: "Administrador",
    href: "/admin",
    adminOnly: true,
    children: [
      { href: "/admin/usuarios", label: "Usuários" },
      { href: "/admin/dropshipping", label: "Produtos do Dropshipping" },
      { href: "/admin/pedidos-fabricantes", label: "Pedidos para Fabricantes" },
    ],
  },
];

function isPathMatch(pathname: string, href: string): boolean {
  if (href === "/configuracoes/integracoes") {
    return (
      pathname === "/configuracoes/integracoes" ||
      pathname === "/configuracoes/marketplaces"
    );
  }
  return pathname === href;
}

export function AppShell({
  user,
  reauthRequiredCount = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    vendas: true,
    analitico: true,
    gerenciamento: true,
    configuracoes: true,
    admin: true,
  });

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  function toggleGroup(id: string) {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function renderNavLinks(onNavigate?: () => void) {
    const visibleEntries = NAV_ENTRIES.filter(
      (entry) => !entry.adminOnly || user.role === "ADMIN"
    );

    return (
      <nav aria-label="Menu principal" className="space-y-1">
        {visibleEntries.map((entry) => {
          const hasChildren = Boolean(entry.children?.length);
          const childActive =
            entry.children?.some((child) => isPathMatch(pathname, child.href)) ??
            false;
          const selfActive = entry.href ? isPathMatch(pathname, entry.href) : false;
          const isOpen = expandedGroups[entry.id] || childActive || selfActive;

          if (!hasChildren && entry.href) {
            return (
              <Link
                key={entry.id}
                href={entry.href}
                onClick={onNavigate}
                className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                  selfActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {entry.label}
              </Link>
            );
          }

          return (
            <div key={entry.id} className="space-y-0.5">
              <div className="flex items-center gap-1">
                {entry.href ? (
                  <Link
                    href={entry.href}
                    onClick={onNavigate}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      selfActive
                        ? "bg-slate-900 text-white"
                        : childActive
                        ? "bg-slate-100 font-semibold text-slate-900"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {entry.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(entry.id)}
                    aria-expanded={isOpen}
                    className={`flex flex-1 items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                      childActive
                        ? "bg-slate-100 font-semibold text-slate-900"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{entry.label}</span>
                    <span className="text-xs text-slate-400">
                      {isOpen ? "▾" : "▸"}
                    </span>
                  </button>
                )}

                {entry.href ? (
                  <button
                    type="button"
                    aria-label={`Alternar subitens de ${entry.label}`}
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(entry.id)}
                    className="rounded-lg px-2 py-2 text-xs text-slate-500 hover:bg-slate-100"
                  >
                    {isOpen ? "▾" : "▸"}
                  </button>
                ) : null}
              </div>

              {isOpen && entry.children ? (
                <div className="ml-3 space-y-0.5 border-l border-slate-200 pl-3">
                  {entry.children.map((child) => {
                    const active = isPathMatch(pathname, child.href);
                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={onNavigate}
                        className={`block rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>
    );
  }

  function renderUserFooter() {
    return (
      <div className="border-t border-slate-200 pt-4">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">
              {user.name}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
        >
          {isLoggingOut ? "Sair..." : "Sair"}
        </button>
      </div>
    );
  }

  const isIntegracoesPage =
    pathname === "/configuracoes/integracoes" ||
    pathname === "/configuracoes/marketplaces";

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      {/* Menu lateral desktop (>= 768px) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-5 md:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 font-bold text-emerald-400">
              M
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">milhaum</p>
              <p className="text-xs text-slate-500">
                {user.accessTier === "DEMO"
                  ? "Modo demonstração"
                  : "Assinatura ativa"}
              </p>
            </div>
          </div>

          {renderNavLinks()}
        </div>

        {renderUserFooter()}
      </aside>

      {/* Cabeçalho compacto + drawer mobile (360px+) */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-emerald-400">
              M
            </div>
            <div>
              <span className="block text-sm font-bold text-slate-900">
                milhaum
              </span>
              <span className="block text-[11px] text-slate-500">
                {user.accessTier === "DEMO"
                  ? "Modo demonstração"
                  : "Assinatura ativa"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Abrir menu de navegação"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              {mobileMenuOpen ? "Fechar" : "Menu"}
            </button>
          </div>
        </header>

        {mobileMenuOpen ? (
          <div className="border-b border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="space-y-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
              {renderUserFooter()}
            </div>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {reauthRequiredCount > 0 && !isIntegracoesPage ? (
            <div
              role="alert"
              className="mx-auto mb-6 flex max-w-5xl flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>
                <strong>Atenção:</strong> {reauthRequiredCount}{" "}
                {reauthRequiredCount === 1
                  ? "loja conectada requer reconexão"
                  : "lojas conectadas requerem reconexão"}{" "}
                para continuar operando.
              </p>
              <Link
                href="/configuracoes/integracoes"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Reconectar loja
              </Link>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
