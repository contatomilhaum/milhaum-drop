"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AdminSupplierOrderDocFilter,
  AdminSupplierOrdersPageDto,
} from "@/modules/admin/supplier-orders.types";
import type { SupplierOrderStatus } from "@/modules/sales/types";
import { AdminSupplierOrderDrawer } from "./AdminSupplierOrderDrawer";

const STATUS_LABEL: Record<SupplierOrderStatus, string> = {
  CREATED: "Criado",
  PAID: "Pago",
  SENT: "Enviado",
  CANCELED: "Cancelado",
};

const STATUS_BADGE: Record<SupplierOrderStatus, string> = {
  CREATED: "bg-amber-100 text-amber-800",
  PAID: "bg-blue-100 text-blue-800",
  SENT: "bg-emerald-100 text-emerald-800",
  CANCELED: "bg-red-100 text-red-800",
};

function formatDatePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminSupplierOrdersClient() {
  const [queryInput, setQueryInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"ALL" | SupplierOrderStatus>("ALL");
  const [docFilter, setDocFilter] =
    useState<AdminSupplierOrderDocFilter>("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50>(20);
  const [data, setData] = useState<AdminSupplierOrdersPageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      sp.set("status", status);
      sp.set("docFilter", docFilter);
      if (from) sp.set("from", from);
      if (to) sp.set("to", to);
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));
      const res = await fetch(`/api/admin/supplier-orders?${sp}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao listar pedidos.");
      }
      setData(json as AdminSupplierOrdersPageDto);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao listar pedidos."
      );
    } finally {
      setLoading(false);
    }
  }, [q, status, docFilter, from, to, page, pageSize]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  function handleClearFilters() {
    setQueryInput("");
    setQ("");
    setStatus("ALL");
    setDocFilter("ALL");
    setFrom("");
    setTo("");
    setPage(1);
  }

  const counts = data?.counts ?? {
    total: 0,
    created: 0,
    paid: 0,
    sent: 0,
    canceled: 0,
  };

  return (
    <div className="space-y-5">
      <section
        aria-label="Resumo de pedidos"
        className="grid gap-3 grid-cols-2 sm:grid-cols-5"
      >
        {[
          { label: "Total", value: counts.total, color: "text-slate-900" },
          { label: "CREATED", value: counts.created, color: "text-amber-700" },
          { label: "PAID", value: counts.paid, color: "text-blue-700" },
          { label: "SENT", value: counts.sent, color: "text-emerald-700" },
          { label: "CANCELED", value: counts.canceled, color: "text-red-700" },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{c.label}</p>
            <p className={`mt-1 text-2xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQ(queryInput.trim());
        }}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <input
            type="search"
            maxLength={120}
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="SKU, marca, vendedor ou venda..."
            className="min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          <select
            aria-label="Filtrar por status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "ALL" | SupplierOrderStatus);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none md:w-44"
          >
            <option value="ALL">Status: Todos</option>
            <option value="CREATED">CREATED</option>
            <option value="PAID">PAID</option>
            <option value="SENT">SENT</option>
            <option value="CANCELED">CANCELED</option>
          </select>
          <select
            aria-label="Filtrar por documentos"
            value={docFilter}
            onChange={(e) => {
              setDocFilter(e.target.value as AdminSupplierOrderDocFilter);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none md:w-48"
          >
            <option value="ALL">Docs: Todos</option>
            <option value="WITH_RECEIPT">Com comprovante</option>
            <option value="WHATSAPP">Via WhatsApp</option>
            <option value="MISSING_LABEL">Etiqueta pendente</option>
          </select>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 gap-3 sm:max-w-md sm:grid-cols-2">
            <label className="min-w-0 space-y-1">
              <span className="block text-[11px] font-medium text-slate-500">
                Data inicial (BRT)
              </span>
              <input
                type="date"
                aria-label="Data inicial (BRT)"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
                className="min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>
            <label className="min-w-0 space-y-1">
              <span className="block text-[11px] font-medium text-slate-500">
                Data final (BRT)
              </span>
              <input
                type="date"
                aria-label="Data final (BRT)"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
                className="min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>

          <button
            type="submit"
            className="shrink-0 rounded-lg bg-slate-900 px-6 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Buscar
          </button>
        </div>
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
          <p className="p-6 text-sm text-slate-500">Carregando pedidos...</p>
        ) : !data || data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-slate-600">
              Nenhum pedido ao fabricante encontrado com os filtros aplicados.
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
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Pedido / Produto</th>
                    <th className="px-4 py-3">Vendedor</th>
                    <th className="px-4 py-3">Documentos</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {o.productTitle} ({o.quantity}x)
                        </p>
                        <p className="text-xs text-slate-500">
                          {o.supplierName}
                          {o.brand ? ` · ${o.brand}` : ""} ·{" "}
                          <span className="font-mono">{o.variantSku}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDatePtBr(o.createdAt)}
                          {o.externalOrderId ? ` · Venda ${o.externalOrderId}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-slate-900">
                          {o.seller.name}
                        </p>
                        <p className="text-slate-500">{o.seller.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 text-[11px]">
                          {o.paymentReceiptUrls.length > 0 ? (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 font-semibold text-blue-800">
                              {o.paymentReceiptUrls.length} comp.
                            </span>
                          ) : null}
                          {o.sendViaWhatsapp ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                              WhatsApp
                            </span>
                          ) : null}
                          {!o.shippingLabelUrl ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                              Sem etiqueta
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              Com etiqueta
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[o.status]}`}
                        >
                          {STATUS_LABEL[o.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(o.id)}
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

            <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row">
              <div className="flex items-center gap-2">
                <span>
                  Mostrando {data.items.length} de {data.total} pedido(s) — página{" "}
                  {data.page} de {data.totalPages}
                </span>
                <select
                  aria-label="Itens por página"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) as 10 | 20 | 50);
                    setPage(1);
                  }}
                  className="rounded border border-slate-300 px-2 py-0.5 text-xs"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1 font-semibold disabled:opacity-50"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(data.totalPages, p + 1))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1 font-semibold disabled:opacity-50"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selectedOrderId ? (
        <AdminSupplierOrderDrawer
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
          onUpdated={loadOrders}
        />
      ) : null}
    </div>
  );
}
