"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AnalyticsChannelFilter,
  AnalyticsConnectionSummaryDto,
  AnalyticsSortDir,
  ListingPerformanceResultDto,
  ListingPerformanceSortBy,
} from "@/modules/analytics/types";
import { formatInteger, PrivacyToggleButton } from "./AnalyticsPrivacyContext";

interface ListingPerformanceClientProps {
  initialData: ListingPerformanceResultDto;
  connections: AnalyticsConnectionSummaryDto[];
}

export function ListingPerformanceClient({
  initialData,
  connections,
}: ListingPerformanceClientProps) {
  const [data, setData] = useState<ListingPerformanceResultDto>(initialData);
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState<AnalyticsChannelFilter>("ALL");
  const [connectionId, setConnectionId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<ListingPerformanceSortBy>("units30d");
  const [sortDir, setSortDir] = useState<AnalyticsSortDir>("desc");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        channel,
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortDir,
      });
      if (q.trim()) params.set("q", q.trim());
      if (connectionId) params.set("connectionId", connectionId);

      const res = await fetch(
        `/api/analytics/listing-performance?${params.toString()}`
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? "Não foi possível carregar o desempenho por anúncio."
        );
      }
      setData((await res.json()) as ListingPerformanceResultDto);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [q, channel, connectionId, page, pageSize, sortBy, sortDir]);

  useEffect(() => {
    if (!hasInteracted) return;
    const timer = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [hasInteracted, q, channel, connectionId, page, pageSize, sortBy, sortDir, loadData]);

  function handleSort(column: ListingPerformanceSortBy) {
    setHasInteracted(true);
    setPage(1);
    if (sortBy === column) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(column);
      setSortDir(column === "title" || column === "sku" ? "asc" : "desc");
    }
  }

  function sortIndicator(column: ListingPerformanceSortBy) {
    if (sortBy !== column) return "↕";
    return sortDir === "desc" ? "↓" : "↑";
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const filteredConnections = connections.filter((c) => {
    if (channel === "ALL") return true;
    if (channel === "MANUAL") return false;
    return c.marketplace === channel;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Analítico
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Desempenho por Anúncio
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Volume de unidades vendidas por anúncio nas janelas de 30, 60, 90 e 120 dias (BRT).
          </p>
        </div>
        <PrivacyToggleButton />
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium text-slate-600">
            Buscar por título ou SKU
            <input
              type="search"
              value={q}
              placeholder="Ex.: Fone Bluetooth"
              onChange={(e) => {
                setHasInteracted(true);
                setPage(1);
                setQ(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Loja / Canal
            <select
              value={channel}
              onChange={(e) => {
                setHasInteracted(true);
                setPage(1);
                setChannel(e.target.value as AnalyticsChannelFilter);
                setConnectionId("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">Todas</option>
              <option value="MERCADO_LIVRE">Mercado Livre</option>
              <option value="SHOPEE">Shopee</option>
              <option value="TIKTOK_SHOP">TikTok Shop</option>
              <option value="MANUAL">Venda Manual</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Conta
            <select
              value={connectionId}
              disabled={channel === "MANUAL" || filteredConnections.length === 0}
              onChange={(e) => {
                setHasInteracted(true);
                setPage(1);
                setConnectionId(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Todas as contas</option>
              {filteredConnections.map((conn) => (
                <option key={conn.id} value={conn.id}>
                  {conn.displayLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Itens por página
            <select
              value={pageSize}
              onChange={(e) => {
                setHasInteracted(true);
                setPage(1);
                setPageSize(Number(e.target.value));
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("title")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Anúncio <span>{sortIndicator("title")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("sku")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    SKU <span>{sortIndicator("sku")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">Conta</th>
                {(
                  [
                    ["units30d", "30 dias"],
                    ["units60d", "60 dias"],
                    ["units90d", "90 dias"],
                    ["units120d", "120 dias"],
                  ] as const
                ).map(([col, label]) => (
                  <th key={col} className="px-3 py-3 text-right font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort(col)}
                      className="inline-flex items-center justify-end gap-1 hover:text-slate-900"
                    >
                      {label} <span>{sortIndicator(col)}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row) => (
                <tr key={row.listingKey} className="hover:bg-slate-50">
                  <td className="sticky left-0 z-10 bg-white px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {row.imageUrl ? (
                        <img
                          src={row.imageUrl}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-md border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-500">
                          {row.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="max-w-[260px] truncate font-medium text-slate-900">
                        {row.title}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                    {row.sku ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-slate-700">{row.accountLabel}</td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">
                    {formatInteger(row.units30d)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatInteger(row.units60d)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatInteger(row.units90d)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatInteger(row.units120d)}
                  </td>
                </tr>
              ))}
              {data.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Nenhum anúncio com vendas registradas nos últimos 120 dias para os filtros selecionados.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            {data.total} {data.total === 1 ? "anúncio" : "anúncios"} · página{" "}
            {data.page} de {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={data.page <= 1 || loading}
              onClick={() => {
                setHasInteracted(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="rounded-md border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={data.page >= totalPages || loading}
              onClick={() => {
                setHasInteracted(true);
                setPage((p) => Math.min(totalPages, p + 1));
              }}
              className="rounded-md border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
