"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AnalyticsChannelFilter,
  AnalyticsConnectionSummaryDto,
  AnalyticsPeriodKey,
  OverviewResultDto,
} from "@/modules/analytics/types";
import { PrivacyToggleButton } from "./AnalyticsPrivacyContext";
import { KpiSummaryCards } from "./KpiSummaryCards";
import { RevenueSummaryChart } from "./RevenueSummaryChart";

interface OverviewClientProps {
  initialData: OverviewResultDto;
  connections: AnalyticsConnectionSummaryDto[];
}

export function OverviewClient({
  initialData,
  connections,
}: OverviewClientProps) {
  const [data, setData] = useState<OverviewResultDto>(initialData);
  const [period, setPeriod] = useState<AnalyticsPeriodKey>("7d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [channel, setChannel] = useState<AnalyticsChannelFilter>("ALL");
  const [connectionId, setConnectionId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("period", period);
      if (period === "custom") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      params.set("channel", channel);
      if (connectionId) params.set("connectionId", connectionId);

      const res = await fetch(`/api/analytics/overview?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? "Não foi possível carregar os indicadores."
        );
      }
      setData((await res.json()) as OverviewResultDto);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [period, from, to, channel, connectionId]);

  useEffect(() => {
    if (!hasInteracted) return;
    if (period === "custom" && (!from || !to)) return;
    void loadData();
  }, [hasInteracted, period, from, to, channel, connectionId, loadData]);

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
            Visão Geral
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Acompanhe faturamento, líquido, lucro bruto e margem em tempo real ({data.period.from} a {data.period.to}).
          </p>
        </div>
        <PrivacyToggleButton />
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            Loja / Canal
            <select
              value={channel}
              onChange={(e) => {
                setHasInteracted(true);
                const next = e.target.value as AnalyticsChannelFilter;
                setChannel(next);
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

          {period === "custom" ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-slate-600">
                De
                <input
                  type="date"
                  value={from}
                  onChange={(e) => {
                    setHasInteracted(true);
                    setFrom(e.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-900"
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
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-900"
                />
              </label>
            </div>
          ) : (
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {loading ? "Atualizando..." : "Atualizar dados"}
              </button>
            </div>
          )}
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

      <KpiSummaryCards kpis={data.kpis} loading={loading} />
      <RevenueSummaryChart
        series={data.series}
        hasAnyOrders={data.hasAnyOrders}
        loading={loading}
      />
    </div>
  );
}
