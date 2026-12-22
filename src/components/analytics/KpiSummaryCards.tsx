"use client";

import type { OverviewKpisDto } from "@/modules/analytics/types";
import {
  formatInteger,
  formatMoney,
  formatPercent,
  marginBadgeClass,
  useAnalyticsPrivacy,
} from "./AnalyticsPrivacyContext";

interface KpiSummaryCardsProps {
  kpis: OverviewKpisDto;
  loading?: boolean;
}

export function KpiSummaryCards({ kpis, loading = false }: KpiSummaryCardsProps) {
  const { hidden } = useAnalyticsPrivacy();

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-28 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-16 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  const profitNegative = kpis.grossProfit < 0;
  const marginNegative = kpis.marginPct < 0;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <div className="rounded-xl border border-slate-200 border-t-4 border-t-violet-500 bg-white p-4 shadow-xs">
        <p className="text-xs font-medium text-slate-500">Faturamento</p>
        <p className="mt-2 text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
          {formatMoney(kpis.grossRevenue, hidden)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {formatInteger(kpis.ordersCount)} vendas · {formatInteger(kpis.unitsSold)} un.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 border-t-4 border-t-sky-500 bg-white p-4 shadow-xs">
        <p className="text-xs font-medium text-slate-500">Líquido do Marketplace</p>
        <p className="mt-2 text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
          {formatMoney(kpis.marketplaceNet, hidden)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Ticket médio: {formatMoney(kpis.averageTicket, hidden)}
        </p>
      </div>

      <div
        className={`rounded-xl border border-slate-200 border-t-4 bg-white p-4 shadow-xs ${
          profitNegative ? "border-t-rose-500" : "border-t-emerald-500"
        }`}
      >
        <p className="text-xs font-medium text-slate-500">Lucro Bruto</p>
        <p
          className={`mt-2 text-lg font-bold tracking-tight sm:text-2xl ${
            profitNegative ? "text-rose-600" : "text-slate-900"
          }`}
        >
          {formatMoney(kpis.grossProfit, hidden)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {profitNegative ? "Resultado negativo no período" : "Após taxas, imposto e custos"}
        </p>
      </div>

      <div
        className={`rounded-xl border border-slate-200 border-t-4 bg-white p-4 shadow-xs ${
          marginNegative ? "border-t-rose-500" : "border-t-teal-500"
        }`}
      >
        <p className="text-xs font-medium text-slate-500">Margem (%)</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p
            className={`text-lg font-bold tracking-tight sm:text-2xl ${
              marginNegative ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {formatPercent(kpis.marginPct)}
          </p>
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${marginBadgeClass(
              kpis.marginBadge
            )}`}
          >
            {kpis.marginBadge === "GREEN"
              ? "Saudável"
              : kpis.marginBadge === "YELLOW"
              ? "Atenção"
              : kpis.ordersCount === 0
              ? "Sem vendas"
              : "Negativa"}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Sobre o faturamento bruto</p>
      </div>
    </div>
  );
}
