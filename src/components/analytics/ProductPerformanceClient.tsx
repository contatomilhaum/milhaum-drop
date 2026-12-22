"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyticsChannelFilter,
  AnalyticsConnectionSummaryDto,
  AnalyticsExportFormat,
  AnalyticsOriginFilter,
  AnalyticsPeriodKey,
  AnalyticsSortDir,
  ProductPerformanceResultDto,
  ProductPerformanceSortBy,
} from "@/modules/analytics/types";
import {
  formatInteger,
  formatMoney,
  formatPercent,
  marginBadgeClass,
  PrivacyToggleButton,
  useAnalyticsPrivacy,
} from "./AnalyticsPrivacyContext";
import { ProductSeriesChartModal } from "./ProductSeriesChartModal";

interface ProductPerformanceClientProps {
  initialData: ProductPerformanceResultDto;
  connections: AnalyticsConnectionSummaryDto[];
}

export function ProductPerformanceClient({
  initialData,
  connections,
}: ProductPerformanceClientProps) {
  const { hidden } = useAnalyticsPrivacy();
  const [data, setData] = useState<ProductPerformanceResultDto>(initialData);
  const [period, setPeriod] = useState<AnalyticsPeriodKey>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [channel, setChannel] = useState<AnalyticsChannelFilter>("ALL");
  const [connectionId, setConnectionId] = useState("");
  const [origin, setOrigin] = useState<AnalyticsOriginFilter>("ALL");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] =
    useState<ProductPerformanceSortBy>("totalRevenue");
  const [sortDir, setSortDir] = useState<AnalyticsSortDir>("desc");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<AnalyticsExportFormat | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<{
    productKey: string;
    title: string;
  } | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const filterQueryString = useMemo(() => {
    const params = new URLSearchParams({
      period,
      channel,
      origin,
      sortBy,
      sortDir,
    });
    if (period === "custom") {
      if (from) params.set("from", from);
      if (to) params.set("to", to);
    }
    if (connectionId) params.set("connectionId", connectionId);
    if (q.trim()) params.set("q", q.trim());
    return params.toString();
  }, [period, from, to, channel, connectionId, origin, q, sortBy, sortDir]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/analytics/product-performance?${filterQueryString}`
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? "Não foi possível carregar os produtos."
        );
      }
      setData((await res.json()) as ProductPerformanceResultDto);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [filterQueryString]);

  useEffect(() => {
    if (!hasInteracted) return;
    if (period === "custom" && (!from || !to)) return;
    const timer = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [hasInteracted, period, from, to, filterQueryString, loadData]);

  function handleSort(column: ProductPerformanceSortBy) {
    setHasInteracted(true);
    if (sortBy === column) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(column);
      setSortDir(column === "title" ? "asc" : "desc");
    }
  }

  function sortIndicator(column: ProductPerformanceSortBy) {
    if (sortBy !== column) return "↕";
    return sortDir === "desc" ? "↓" : "↑";
  }

  useEffect(() => {
    if (!exportMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setExportMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [exportMenuOpen]);

  async function handleExport(format: AnalyticsExportFormat) {
    setExportMenuOpen(false);
    setExporting(format);
    setError(null);
    try {
      const res = await fetch(
        `/api/analytics/product-performance/export?format=${format}&${filterQueryString}`,
        { credentials: "same-origin", cache: "no-store" }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? "Não foi possível exportar a planilha."
        );
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] ?? `desempenho-produtos.${format}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao exportar planilha."
      );
    } finally {
      setExporting(null);
    }
  }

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
            Desempenho por Produto
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Rentabilidade consolidada de produtos internos e de dropshipping ({data.period.from} a {data.period.to}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {exporting
                ? `Exportando .${exporting}...`
                : "Exportar Planilha"}
              <span aria-hidden="true">▾</span>
            </button>
            {exportMenuOpen ? (
              <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => void handleExport("xlsx")}
                  className="block w-full rounded-md px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Planilha Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport("csv")}
                  className="block w-full rounded-md px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Texto CSV (.csv)
                </button>
              </div>
            ) : null}
          </div>
          <PrivacyToggleButton />
        </div>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-xs font-medium text-slate-600">
            Buscar
            <input
              type="search"
              value={q}
              placeholder="Título ou SKU"
              onChange={(e) => {
                setHasInteracted(true);
                setQ(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Período
            <select
              value={period}
              onChange={(e) => {
                setHasInteracted(true);
                setPeriod(e.target.value as AnalyticsPeriodKey);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="7d">Últimos 7 dias</option>
              <option value="15d">Últimos 15 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="this_month">Esse mês</option>
              <option value="custom">Personalizado</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Origem do produto
            <select
              value={origin}
              onChange={(e) => {
                setHasInteracted(true);
                setOrigin(e.target.value as AnalyticsOriginFilter);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">Todos</option>
              <option value="OWN">Produtos Internos</option>
              <option value="DROPSHIPPING">Dropshipping</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Loja / Canal
            <select
              value={channel}
              onChange={(e) => {
                setHasInteracted(true);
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
        </div>

        {period === "custom" ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
            <label className="block text-xs font-medium text-slate-600">
              De
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setHasInteracted(true);
                  setFrom(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Até
              <input
                type="date"
                value={to}
                onChange={(e) => {
                  setHasInteracted(true);
                  setTo(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
              />
            </label>
          </div>
        ) : null}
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Unidades Vendidas</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {formatInteger(data.totals.unitsSold)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Total Faturado</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {formatMoney(data.totals.totalRevenue, hidden)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Lucro Total</p>
          <p
            className={`mt-1 text-lg font-bold ${
              data.totals.grossProfit < 0 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {formatMoney(data.totals.grossProfit, hidden)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Margem Geral</p>
          <p
            className={`mt-1 text-lg font-bold ${
              data.totals.marginPct < 0 ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {formatPercent(data.totals.marginPct)}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("title")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Produto <span>{sortIndicator("title")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">Custo Unit. Médio</th>
                <th className="px-3 py-3 text-right font-semibold">Preço Médio</th>
                <th className="px-3 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("unitsSold")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Unid. Vendidas <span>{sortIndicator("unitsSold")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("totalRevenue")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Total Faturado <span>{sortIndicator("totalRevenue")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("revenueSharePct")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Represent. (%) <span>{sortIndicator("revenueSharePct")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("grossProfit")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Lucro <span>{sortIndicator("grossProfit")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("marginPct")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Margem (%) <span>{sortIndicator("marginPct")}</span>
                  </button>
                </th>
                <th className="px-3 py-3 text-right font-semibold">Gráfico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row) => (
                <tr key={row.productKey} className="hover:bg-slate-50">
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
                      <div className="min-w-0">
                        <p className="max-w-[230px] truncate font-medium text-slate-900">
                          {row.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.sku ? `${row.sku} · ` : ""}
                          {row.sourceType === "OWN"
                            ? "Produto Interno"
                            : row.sourceType === "DROPSHIPPING"
                            ? "Dropshipping"
                            : "Não vinculado"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatMoney(row.avgUnitCost, hidden)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatMoney(row.avgUnitPrice, hidden)}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-slate-900">
                    {formatInteger(row.unitsSold)}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">
                    {formatMoney(row.totalRevenue, hidden)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {formatPercent(row.revenueSharePct)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-semibold ${
                      row.grossProfit < 0 ? "text-rose-600" : "text-emerald-700"
                    }`}
                  >
                    {formatMoney(row.grossProfit, hidden)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${marginBadgeClass(
                        row.marginBadge
                      )}`}
                    >
                      {formatPercent(row.marginPct)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProduct({
                          productKey: row.productKey,
                          title: row.title,
                        })
                      }
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Ver gráfico
                    </button>
                  </td>
                </tr>
              ))}
              {data.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Nenhum produto vendido encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {selectedProduct ? (
        <ProductSeriesChartModal
          productKey={selectedProduct.productKey}
          productTitle={selectedProduct.title}
          queryString={filterQueryString}
          onClose={() => setSelectedProduct(null)}
        />
      ) : null}
    </div>
  );
}
