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

export function AppShell({
  user,
  reauthRequiredCount = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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

  const navItems = [
    { href: "/", label: "Painel" },
    { href: "/configuracoes/marketplaces", label: "Marketplaces" },
    { href: "/perfil", label: "Perfil e Cadastro" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      {/* Menu lateral desktop (360px oculto, >=768px visível) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-5 md:flex">
        <div>
          <div className="mb-8 flex items-center gap-2.5">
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

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Avatar e logout no canto inferior esquerdo conforme referência */}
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
            {isLoggingOut ? "Saindo..." : "Sair"}
          </button>
        </div>
      </aside>

      {/* Cabeçalho compacto mobile (360px+) */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-emerald-400">
              M
            </div>
            <span className="font-bold text-slate-900">milhaum</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                pathname === "/"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Painel
            </Link>
            <Link
              href="/configuracoes/marketplaces"
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                pathname === "/configuracoes/marketplaces"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Lojas
            </Link>
            <Link
              href="/perfil"
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                pathname === "/perfil"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Perfil
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              Sair
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {reauthRequiredCount > 0 &&
          pathname !== "/configuracoes/marketplaces" ? (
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
                href="/configuracoes/marketplaces"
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
