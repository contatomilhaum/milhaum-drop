"use client";

import { useEffect, useState } from "react";
import type { ProductSeriesResultDto } from "@/modules/analytics/types";
import {
  formatInteger,
  formatMoney,
  useAnalyticsPrivacy,
} from "./AnalyticsPrivacyContext";

interface ProductSeriesChartModalProps {
  productKey: string;
  productTitle: string;
  queryString: string;
  onClose: () => void;
}

export function ProductSeriesChartModal({
  productKey,
  productTitle,
  queryString,
  onClose,
}: ProductSeriesChartModalProps) {
  const { hidden } = useAnalyticsPrivacy();
  const [data, setData] = useState<ProductSeriesResultDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/analytics/product-performance/${encodeURIComponent(
            productKey
          )}/series?${queryString}`
        );
        if (!res.ok) {
          throw new Error("Não foi possível carregar o histórico do produto.");
        }
        const json = (await res.json()) as ProductSeriesResultDto;
        if (active) setData(json);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar gráfico do produto."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [productKey, queryString]);

  const maxRev = Math.max(
    1,
    ...(data?.series.map((p) => Math.max(p.totalRevenue, p.grossProfit)) ?? [1])
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-series-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Evolução do Produto
            </p>
            <h2
              id="product-series-title"
              className="mt-0.5 text-base font-bold text-slate-900"
            >
              {productTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <div className="mt-4">
          {loading ? (
            <div className="h-52 animate-pulse rounded-xl bg-slate-100" />
          ) : error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error}
            </div>
          ) : data && data.series.length > 0 ? (
            <div className="space-y-3">
              <div className="flex h-48 items-end gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
                {data.series.map((point) => {
                  const revH = Math.max(
                    point.totalRevenue > 0 ? 6 : 2,
                    Math.round((point.totalRevenue / maxRev) * 140)
                  );
                  return (
                    <div
                      key={point.date}
                      title={`${point.label} — Faturamento: ${formatMoney(
                        point.totalRevenue,
                        hidden
                      )} | Lucro: ${formatMoney(
                        point.grossProfit,
                        hidden
                      )} | Unid.: ${formatInteger(point.unitsSold)}`}
                      className="flex min-w-[20px] flex-1 flex-col items-center gap-1"
                    >
                      <div
                        className={`w-full max-w-[28px] rounded-t ${
                          point.grossProfit < 0
                            ? "bg-rose-400"
                            : point.totalRevenue > 0
                            ? "bg-violet-500"
                            : "bg-slate-200"
                        }`}
                        style={{ height: `${revH}px` }}
                      />
                      <span className="text-[9px] text-slate-500">
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Data</th>
                      <th className="px-3 py-2 text-right font-medium">Unid.</th>
                      <th className="px-3 py-2 text-right font-medium">Faturado</th>
                      <th className="px-3 py-2 text-right font-medium">Lucro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.series
                      .filter((p) => p.unitsSold > 0 || p.totalRevenue !== 0)
                      .map((p) => (
                        <tr key={p.date}>
                          <td className="px-3 py-1.5 text-slate-700">{p.label}</td>
                          <td className="px-3 py-1.5 text-right text-slate-700">
                            {formatInteger(p.unitsSold)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-medium text-slate-900">
                            {formatMoney(p.totalRevenue, hidden)}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right font-medium ${
                              p.grossProfit < 0 ? "text-rose-600" : "text-emerald-700"
                            }`}
                          >
                            {formatMoney(p.grossProfit, hidden)}
                          </td>
                        </tr>
                      ))}
                    {data.series.every((p) => p.unitsSold === 0) ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-4 text-center text-slate-500"
                        >
                          Nenhuma venda registrada neste período.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              Sem dados para o período selecionado.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
