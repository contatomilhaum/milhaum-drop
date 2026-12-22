"use client";

import { useCallback, useState } from "react";
import type {
  AnalyticsConnectionSummaryDto,
  FinancialSummaryResultDto,
} from "@/modules/analytics/types";
import {
  formatMoney,
  formatPercent,
  marginBadgeClass,
  PrivacyToggleButton,
  useAnalyticsPrivacy,
} from "./AnalyticsPrivacyContext";

interface FinancialSummaryClientProps {
  initialData: FinancialSummaryResultDto;
  connections: AnalyticsConnectionSummaryDto[];
}

const CHANNEL_ACCENT: Record<string, string> = {
  MERCADO_LIVRE: "border-l-amber-400",
  SHOPEE: "border-l-orange-500",
  TIKTOK_SHOP: "border-l-slate-900",
  MANUAL: "border-l-emerald-500",
};

export function FinancialSummaryClient({
  initialData,
  connections,
}: FinancialSummaryClientProps) {
  const { hidden } = useAnalyticsPrivacy();
  const [data, setData] = useState<FinancialSummaryResultDto>(initialData);
  const [connectionId, setConnectionId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (nextConnId: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ months: "6" });
      if (nextConnId) params.set("connectionId", nextConnId);
      const res = await fetch(`/api/analytics/financial-summary?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? "Não foi possível carregar o resumo financeiro."
        );
      }
      setData((await res.json()) as FinancialSummaryResultDto);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Analítico
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Resumo Financeiro
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Comparativo dos últimos 6 meses por canal (incluindo Venda Manual) fechado em BRT.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={connectionId}
            onChange={(e) => {
              const next = e.target.value;
              setConnectionId(next);
              void loadSummary(next);
            }}
            aria-label="Filtrar por conta"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="">Todas as contas</option>
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayLabel}
              </option>
            ))}
          </select>
          <PrivacyToggleButton />
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadSummary(connectionId)}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      <div className="space-y-4">
        {data.channels.map((channelBlock) => (
          <section
            key={channelBlock.channel}
            className={`overflow-hidden rounded-xl border border-slate-200 border-l-4 bg-white shadow-xs ${
              CHANNEL_ACCENT[channelBlock.channel] ?? "border-l-slate-400"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {channelBlock.label}
                </h2>
                <p className="text-xs text-slate-500">
                  {channelBlock.totals.ordersCount} pedidos válidos nos últimos 6 meses
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Margem acumulada:</span>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 font-semibold ${marginBadgeClass(
                    channelBlock.totals.marginBadge
                  )}`}
                >
                  {formatPercent(channelBlock.totals.marginPct)}
                </span>
              </div>
            </div>

            <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 font-semibold">
                      Métrica
                    </th>
                    {data.months.map((m) => (
                      <th
                        key={m.key}
                        className="px-3 py-2.5 text-right font-semibold"
                      >
                        {m.label}
                      </th>
                    ))}
                    <th className="bg-slate-100 px-4 py-2.5 text-right font-semibold text-slate-900">
                      Total 6M
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-700">
                      Faturamento
                    </td>
                    {channelBlock.byMonth.map((m) => (
                      <td
                        key={m.month}
                        className="px-3 py-2.5 text-right text-slate-800"
                      >
                        {formatMoney(m.grossRevenue, hidden)}
                      </td>
                    ))}
                    <td className="bg-slate-50 px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatMoney(channelBlock.totals.grossRevenue, hidden)}
                    </td>
                  </tr>
                  <tr>
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-700">
                      Líq. do Marketplace
                    </td>
                    {channelBlock.byMonth.map((m) => (
                      <td
                        key={m.month}
                        className="px-3 py-2.5 text-right text-slate-800"
                      >
                        {formatMoney(m.marketplaceNet, hidden)}
                      </td>
                    ))}
                    <td className="bg-slate-50 px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatMoney(channelBlock.totals.marketplaceNet, hidden)}
                    </td>
                  </tr>
                  <tr>
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-700">
                      Lucro Bruto
                    </td>
                    {channelBlock.byMonth.map((m) => (
                      <td
                        key={m.month}
                        className={`px-3 py-2.5 text-right font-medium ${
                          m.grossProfit < 0 ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {formatMoney(m.grossProfit, hidden)}
                      </td>
                    ))}
                    <td
                      className={`bg-slate-50 px-4 py-2.5 text-right font-semibold ${
                        channelBlock.totals.grossProfit < 0
                          ? "text-rose-600"
                          : "text-emerald-700"
                      }`}
                    >
                      {formatMoney(channelBlock.totals.grossProfit, hidden)}
                    </td>
                  </tr>
                  <tr>
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-700">
                      Margem (%)
                    </td>
                    {channelBlock.byMonth.map((m) => (
                      <td
                        key={m.month}
                        className={`px-3 py-2.5 text-right font-medium ${
                          m.marginPct < 0 ? "text-rose-600" : "text-slate-700"
                        }`}
                      >
                        {formatPercent(m.marginPct)}
                      </td>
                    ))}
                    <td
                      className={`bg-slate-50 px-4 py-2.5 text-right font-semibold ${
                        channelBlock.totals.marginPct < 0
                          ? "text-rose-600"
                          : "text-slate-900"
                      }`}
                    >
                      {formatPercent(channelBlock.totals.marginPct)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
