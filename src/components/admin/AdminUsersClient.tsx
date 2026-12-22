"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminUsersPageDto } from "@/modules/admin/types";
import { AdminUserDetailDrawer } from "./AdminUserDetailDrawer";

interface AdminUsersClientProps {
  currentAdminId: string;
}

function formatDatePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminUsersClient({ currentAdminId }: AdminUsersClientProps) {
  const [queryInput, setQueryInput] = useState("");
  const [q, setQ] = useState("");
  const [accessTier, setAccessTier] = useState<"ALL" | "DEMO" | "ACTIVE">("ALL");
  const [role, setRole] = useState<"ALL" | "USER" | "ADMIN">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50>(20);
  const [data, setData] = useState<AdminUsersPageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      sp.set("accessTier", accessTier);
      sp.set("role", role);
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));

      const res = await fetch(`/api/admin/users?${sp.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao listar usuários.");
      }
      setData(json as AdminUsersPageDto);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao listar usuários."
      );
    } finally {
      setLoading(false);
    }
  }, [q, accessTier, role, page, pageSize]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setQ(queryInput.trim());
  }

  function handleClearFilters() {
    setQueryInput("");
    setQ("");
    setAccessTier("ALL");
    setRole("ALL");
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSearchSubmit}
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_auto_auto_auto_auto]"
      >
        <input
          type="search"
          maxLength={120}
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />

        <select
          aria-label="Filtrar por nível de assinatura"
          value={accessTier}
          onChange={(e) => {
            setAccessTier(e.target.value as "ALL" | "DEMO" | "ACTIVE");
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">Nível: Todos</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="DEMO">DEMO</option>
        </select>

        <select
          aria-label="Filtrar por papel"
          value={role}
          onChange={(e) => {
            setRole(e.target.value as "ALL" | "USER" | "ADMIN");
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">Papel: Todos</option>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>

        <select
          aria-label="Itens por página"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value) as 10 | 20 | 50);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value={10}>10 / pág.</option>
          <option value={20}>20 / pág.</option>
          <option value={50}>50 / pág.</option>
        </select>

        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Buscar
        </button>
      </form>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Carregando usuários...</p>
        ) : !data || data.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Nenhum usuário encontrado com os filtros aplicados.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <>
            {/* Tabela desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Usuário</th>
                    <th className="px-4 py-3">Assinatura</th>
                    <th className="px-4 py-3">Papel</th>
                    <th className="px-4 py-3">Perfil</th>
                    <th className="px-4 py-3">Cadastro</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">{item.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.accessTier === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.accessTier}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.role === "ADMIN"
                              ? "bg-indigo-100 text-indigo-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {item.profileCompleted ? "Completo" : "Incompleto"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDatePtBr(item.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(item.id)}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Detalhes
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartões mobile (360px+) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {data.items.map((item) => (
                <div key={item.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(item.id)}
                      className="shrink-0 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                      Detalhes
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        item.accessTier === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.accessTier}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        item.role === "ADMIN"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {item.role}
                    </span>
                    <span className="text-slate-500">
                      · {formatDatePtBr(item.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row">
              <span>
                Mostrando {data.items.length} de {data.total} usuário(s) — página{" "}
                {data.page} de {data.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-100 disabled:opacity-50"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-100 disabled:opacity-50"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selectedUserId ? (
        <AdminUserDetailDrawer
          userId={selectedUserId}
          currentAdminId={currentAdminId}
          onClose={() => setSelectedUserId(null)}
          onUpdated={loadUsers}
        />
      ) : null}
    </div>
  );
}
