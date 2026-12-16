"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  AbcCurveClass,
  AbcCurveResultDto,
  MarginHealthBadge,
} from "@/modules/sales/types";

interface AbcCurveClientProps {
  initialData: AbcCurveResultDto;
  connections: Array<{ id: string; marketplace: string; label: string }>;
}

const CURVE_CARD_STYLE: Record<
  AbcCurveClass,
  { title: string; subtitle: string; border: string; badge: string }
> = {
  A: {
    title: "Curva A",
    subtitle: "Até 80% do faturamento",
    border: "border-l-4 border-l-emerald-500",
    badge: "bg-emerald-100 text-emerald-800",
  },
  B: {
    title: "Curva B",
    subtitle: "80% a 95% do faturamento",
    border: "border-l-4 border-l-blue-500",
    badge: "bg-blue-100 text-blue-800",
  },
  C: {
    title: "Curva C",
    subtitle: "95% a 100% do faturamento",
    border: "border-l-4 border-l-amber-500",
    badge: "bg-amber-100 text-amber-800",
  },
  Z: {
    title: "Curva Z",
    subtitle: "Sem vendas no período",
    border: "border-l-4 border-l-slate-400",
    badge: "bg-slate-200 text-slate-700",
  },
};

const MARGIN_BADGE_STYLE: Record<MarginHealthBadge, string> = {
  GREEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  YELLOW: "bg-amber-50 text-amber-700 border-amber-200",
  RED: "bg-red-50 text-red-700 border-red-200",
};

function formatMoney(value: number, hideValues: boolean): string {
  if (hideValues) return "R$ ••••";
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatPct(value: number, hideValues: boolean): string {
  if (hideValues) return "••%";
  return `${value.toFixed(2).replace(".", ",")}%`;
}

export function AbcCurveClient({
  initialData,
  connections,
}: AbcCurveClientProps) {
  const [data, setData] = useState<AbcCurveResultDto>(initialData);
  const [period, setPeriod] = useState<
    "7d" | "15d" | "30d" | "this_month" | "custom"
  >("30d");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [origin, setOrigin] = useState("ALL");
  const [connectionId, setConnectionId] = useState("");
  const [sortBy, setSortBy] = useState<
    "revenue" | "profit" | "marginPct" | "unitsSold" | "title"
  >("revenue");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [hideValues, setHideValues] = useState(false);
  const [loading, setLoading] = useState(false);

  async function fetchAbc(overrides?: {
    period?: "7d" | "15d" | "30d" | "this_month" | "custom";
    origin?: string;
    connectionId?: string;
    sortBy?: "revenue" | "profit" | "marginPct" | "unitsSold" | "title";
    sortDir?: "asc" | "desc";
  }) {
    setLoading(true);
    try {
      const nextPeriod = overrides?.period ?? period;
      const qs = new URLSearchParams({
        period: nextPeriod,
        origin: overrides?.origin ?? origin,
        sortBy: overrides?.sortBy ?? sortBy,
        sortDir: overrides?.sortDir ?? sortDir,
      });
      if (nextPeriod === "custom" && fromDate) qs.set("from", fromDate);
      if (nextPeriod === "custom" && toDate) qs.set("to", toDate);
      const nextConn = overrides?.connectionId ?? connectionId;
      if (nextConn) qs.set("connectionId", nextConn);

      const res = await fetch(`/api/sales/abc?${qs.toString()}`);
      if (res.ok) {
        const next = (await res.json()) as AbcCurveResultDto;
        setData(next);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSort(
    column: "revenue" | "profit" | "marginPct" | "unitsSold" | "title"
  ) {
    const nextDir =
      sortBy === column && sortDir === "desc" ? "asc" : "desc";
    setSortBy(column);
    setSortDir(nextDir);
    void fetchAbc({ sortBy: column, sortDir: nextDir });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Vendas · Curva ABC
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Curva ABC de Produtos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Classificação por faturamento bruto acumulado (A até 80%, B até 95%,
            C até 100%, Z sem vendas), excluindo pedidos cancelados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHideValues((prev) => !prev)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {hideValues ? "👁️ Mostrar valores" : "🙈 Ocultar valores"}
          </button>
          <Link
            href="/vendas"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Voltar para Vendas
          </Link>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchAbc();
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Período
            </label>
            <select
              value={period}
              onChange={(e) =>
                setPeriod(
                  e.target.value as
                    | "7d"
                    | "15d"
                    | "30d"
                    | "this_month"
                    | "custom"
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            >
              <option value="7d">Últimos 7 dias</option>
              <option value="15d">Últimos 15 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="this_month">Esse mês</option>
              <option value="custom">Personalizado</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Canal / Origem
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Todos</option>
              <option value="MANUAL">Venda Manual</option>
              <option value="MERCADO_LIVRE">Mercado Livre</option>
              <option value="SHOPEE">Shopee</option>
              <option value="TIKTOK_SHOP">TikTok Shop</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Conta conectada
            </label>
            <select
              value={connectionId}
              onChange={(e) => setConnectionId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            >
              <option value="">Todas as contas</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? "Atualizando..." : "Aplicar filtros"}
            </button>
          </div>

          {period === "custom" ? (
            <>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  De
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Até
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </>
          ) : null}
        </form>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.cards.map((card) => {
          const style = CURVE_CARD_STYLE[card.curve];
          return (
            <div
              key={card.curve}
              className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-xs ${style.border}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {style.title}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badge}`}
                >
                  {card.curve}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">{style.subtitle}</p>
              <dl className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Unidades vendidas</dt>
                  <dd className="font-semibold text-slate-900">
                    {card.unitsSold}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Produtos diferentes</dt>
                  <dd className="font-semibold text-slate-900">
                    {card.distinctProducts}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Faturamento</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatMoney(card.revenue, hideValues)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Lucro bruto</dt>
                  <dd
                    className={`font-semibold ${
                      card.grossProfit < 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {formatMoney(card.grossProfit, hideValues)} (
                    {formatPct(card.marginPct, hideValues)})
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Faturamento total:{" "}
            <strong className="text-slate-900">
              {formatMoney(data.totalRevenue, hideValues)}
            </strong>{" "}
            · Lucro bruto:{" "}
            <strong
              className={
                data.totalGrossProfit < 0 ? "text-red-600" : "text-emerald-700"
              }
            >
              {formatMoney(data.totalGrossProfit, hideValues)} (
              {formatPct(data.overallMarginPct, hideValues)})
            </strong>
          </span>
        </div>

        {data.rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Nenhum produto vendido ou cadastrado para exibir na Curva ABC.
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="pb-2 pr-3 font-semibold">Curva</th>
                    <th className="pb-2 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSort("title")}
                        className="hover:text-slate-900"
                      >
                        Produto / SKU
                      </button>
                    </th>
                    <th className="pb-2 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSort("unitsSold")}
                        className="hover:text-slate-900"
                      >
                        Unidades
                      </button>
                    </th>
                    <th className="pb-2 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSort("revenue")}
                        className="hover:text-slate-900"
                      >
                        Faturamento
                      </button>
                    </th>
                    <th className="pb-2 pr-3 font-semibold">Part. Acum.</th>
                    <th className="pb-2 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSort("profit")}
                        className="hover:text-slate-900"
                      >
                        Lucro Bruto
                      </button>
                    </th>
                    <th className="pb-2 font-semibold text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("marginPct")}
                        className="hover:text-slate-900"
                      >
                        Margem (%)
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rows.map((row) => (
                    <tr key={row.productKey}>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${CURVE_CARD_STYLE[row.curve].badge}`}
                        >
                          {row.curve}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900">{row.title}</p>
                        <p className="text-[11px] text-slate-500">
                          SKU: {row.sku ?? "—"}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {row.unitsSold}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {formatMoney(row.revenue, hideValues)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {row.curve === "Z"
                          ? "—"
                          : `${row.accumulatedSharePct.toFixed(1).replace(".", ",")}%`}
                      </td>
                      <td
                        className={`py-2.5 pr-3 font-semibold ${
                          row.grossProfit < 0 ? "text-red-600" : "text-slate-900"
                        }`}
                      >
                        {formatMoney(row.grossProfit, hideValues)}
                      </td>
                      <td className="py-2.5 text-right">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${MARGIN_BADGE_STYLE[row.marginBadge]}`}
                        >
                          {formatPct(row.marginPct, hideValues)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2.5 md:hidden">
              {data.rows.map((row) => (
                <div
                  key={row.productKey}
                  className="rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${CURVE_CARD_STYLE[row.curve].badge}`}
                      >
                        Curva {row.curve}
                      </span>
                      <p className="mt-1 truncate font-semibold text-slate-900">
                        {row.title}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${MARGIN_BADGE_STYLE[row.marginBadge]}`}
                    >
                      {formatPct(row.marginPct, hideValues)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-slate-700">
                    <div>Unidades: {row.unitsSold}</div>
                    <div>Faturamento: {formatMoney(row.revenue, hideValues)}</div>
                    <div
                      className={
                        row.grossProfit < 0 ? "font-semibold text-red-600" : ""
                      }
                    >
                      Lucro: {formatMoney(row.grossProfit, hideValues)}
                    </div>
                    <div>
                      Part.:{" "}
                      {row.curve === "Z"
                        ? "—"
                        : `${row.accumulatedSharePct.toFixed(1).replace(".", ",")}%`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
