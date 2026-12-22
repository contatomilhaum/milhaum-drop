"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { OverviewSeriesPointDto } from "@/modules/analytics/types";
import {
  formatInteger,
  formatMoney,
  useAnalyticsPrivacy,
} from "./AnalyticsPrivacyContext";

interface RevenueSummaryChartProps {
  series: OverviewSeriesPointDto[];
  hasAnyOrders: boolean;
  loading?: boolean;
}

const CHART_WIDTH = 760;
const CHART_HEIGHT = 270;
const PAD = { top: 20, right: 20, bottom: 34, left: 66 };

export function RevenueSummaryChart({
  series,
  hasAnyOrders,
  loading = false,
}: RevenueSummaryChartProps) {
  const { hidden } = useAnalyticsPrivacy();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoomWindow, setZoomWindow] = useState<{ start: number; end: number } | null>(null);

  const visibleSeries = useMemo(() => {
    if (!zoomWindow) return series;
    const start = Math.max(0, Math.min(zoomWindow.start, series.length - 1));
    const end = Math.max(start + 1, Math.min(zoomWindow.end, series.length));
    return series.slice(start, end);
  }, [series, zoomWindow]);

  const bounds = useMemo(() => {
    let maxVal = 0;
    let minVal = 0;
    for (const p of visibleSeries) {
      maxVal = Math.max(maxVal, p.grossRevenue, p.marketplaceNet, p.grossProfit);
      minVal = Math.min(minVal, p.grossProfit, 0);
    }
    if (maxVal === 0 && minVal === 0) {
      maxVal = 100;
    } else {
      maxVal = maxVal * 1.12;
      if (minVal < 0) minVal = minVal * 1.12;
    }
    return { minVal, maxVal };
  }, [visibleSeries]);

  function handleZoomIn() {
    if (series.length <= 2) return;
    const currentStart = zoomWindow?.start ?? 0;
    const currentEnd = zoomWindow?.end ?? series.length;
    const len = currentEnd - currentStart;
    if (len <= 2) return;
    const step = Math.max(1, Math.floor(len * 0.2));
    const nextStart = Math.min(currentStart + step, currentEnd - 2);
    const nextEnd = Math.max(nextStart + 2, currentEnd - step);
    setZoomWindow({ start: nextStart, end: nextEnd });
    setActiveIndex(null);
  }

  function handleZoomOut() {
    if (!zoomWindow) return;
    const len = zoomWindow.end - zoomWindow.start;
    const step = Math.max(1, Math.floor(len * 0.25));
    const nextStart = Math.max(0, zoomWindow.start - step);
    const nextEnd = Math.min(series.length, zoomWindow.end + step);
    if (nextStart === 0 && nextEnd === series.length) {
      setZoomWindow(null);
    } else {
      setZoomWindow({ start: nextStart, end: nextEnd });
    }
    setActiveIndex(null);
  }

  function handleReset() {
    setZoomWindow(null);
    setActiveIndex(null);
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-200" />
        <div className="mt-4 h-64 animate-pulse rounded-lg bg-slate-100" />
      </section>
    );
  }

  const plotW = CHART_WIDTH - PAD.left - PAD.right;
  const plotH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const rangeY = Math.max(1, bounds.maxVal - bounds.minVal);

  const getX = (idx: number) => {
    if (visibleSeries.length <= 1) return PAD.left + plotW / 2;
    return PAD.left + (idx / (visibleSeries.length - 1)) * plotW;
  };
  const getY = (val: number) =>
    PAD.top + ((bounds.maxVal - val) / rangeY) * plotH;

  const makeLinePath = (getter: (p: OverviewSeriesPointDto) => number) =>
    visibleSeries
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(getter(p)).toFixed(1)}`)
      .join(" ");

  const makeAreaPath = (getter: (p: OverviewSeriesPointDto) => number) => {
    if (visibleSeries.length === 0) return "";
    const baseY = getY(0).toFixed(1);
    const line = makeLinePath(getter);
    const lastX = getX(visibleSeries.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => bounds.minVal + (bounds.maxVal - bounds.minVal) * ratio
  );

  const labelStep = Math.max(1, Math.ceil(visibleSeries.length / 7));
  const activePoint =
    activeIndex !== null ? visibleSeries[activeIndex] ?? null : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Resumo de Receitas
          </h2>
          <p className="text-xs text-slate-500">
            Série diária consolidada no horário de Brasília (BRT). Toque ou passe o cursor para ver detalhes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
              Faturamento
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              Líquido
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Lucro
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={series.length <= 2}
              aria-label="Aproximar gráfico"
              className="rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              +
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={!zoomWindow}
              aria-label="Afastar gráfico"
              className="rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              −
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={!zoomWindow && activeIndex === null}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {!hasAnyOrders ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Sem dados para o período selecionado
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Conecte suas lojas ou registre uma venda manual para acompanhar a evolução de faturamento, líquido e lucro aqui.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              href="/configuracoes/integracoes"
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Conectar lojas
            </Link>
            <Link
              href="/dropshipping"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Explorar catálogo Dropshipping
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="relative overflow-x-auto">
            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              className="h-60 w-full min-w-[320px] select-none sm:h-72"
              role="img"
              aria-label="Gráfico Resumo de Receitas com Faturamento, Líquido do Marketplace e Lucro"
              onMouseLeave={() => setActiveIndex(null)}
            >
              <defs>
                <linearGradient id="revAreaViolet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="revAreaSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="revAreaEmerald" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {yTicks.map((tick, idx) => {
                const y = getY(tick);
                return (
                  <g key={idx}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={CHART_WIDTH - PAD.right}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={tick === 0 ? undefined : "4 4"}
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                    >
                      {hidden
                        ? "•••"
                        : Math.abs(tick) >= 1000
                        ? `R$ ${(tick / 1000).toFixed(1)}k`
                        : `R$ ${Math.round(tick)}`}
                    </text>
                  </g>
                );
              })}

              <path
                d={makeAreaPath((p) => p.grossRevenue)}
                fill="url(#revAreaViolet)"
              />
              <path
                d={makeAreaPath((p) => p.marketplaceNet)}
                fill="url(#revAreaSky)"
              />
              <path
                d={makeAreaPath((p) => p.grossProfit)}
                fill="url(#revAreaEmerald)"
              />

              <path
                d={makeLinePath((p) => p.grossRevenue)}
                fill="none"
                stroke="#8b5cf6"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d={makeLinePath((p) => p.marketplaceNet)}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d={makeLinePath((p) => p.grossProfit)}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {activeIndex !== null && visibleSeries[activeIndex] ? (
                <g>
                  <line
                    x1={getX(activeIndex)}
                    y1={PAD.top}
                    x2={getX(activeIndex)}
                    y2={CHART_HEIGHT - PAD.bottom}
                    stroke="#94a3b8"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={getX(activeIndex)}
                    cy={getY(visibleSeries[activeIndex].grossRevenue)}
                    r="4.5"
                    fill="#8b5cf6"
                    stroke="#fff"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={getX(activeIndex)}
                    cy={getY(visibleSeries[activeIndex].marketplaceNet)}
                    r="4"
                    fill="#0ea5e9"
                    stroke="#fff"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={getX(activeIndex)}
                    cy={getY(visibleSeries[activeIndex].grossProfit)}
                    r="4"
                    fill="#10b981"
                    stroke="#fff"
                    strokeWidth="1.5"
                  />
                </g>
              ) : null}

              {visibleSeries.map((p, idx) => {
                const x = getX(idx);
                const colWidth =
                  visibleSeries.length > 1 ? plotW / (visibleSeries.length - 1) : plotW;
                const showLabel =
                  idx % labelStep === 0 || idx === visibleSeries.length - 1;
                return (
                  <g key={p.date}>
                    {showLabel ? (
                      <text
                        x={x}
                        y={CHART_HEIGHT - 10}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px]"
                      >
                        {p.label}
                      </text>
                    ) : null}
                    <rect
                      x={x - colWidth / 2}
                      y={PAD.top}
                      width={Math.max(12, colWidth)}
                      height={plotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => setActiveIndex(idx)}
                      onTouchStart={() => setActiveIndex(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div
            aria-live="polite"
            className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            {activePoint ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800">
                  Dia {activePoint.label} ({activePoint.date})
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
                  <div>
                    <span className="block text-[11px] text-slate-500">Faturamento</span>
                    <span className="font-semibold text-violet-700">
                      {formatMoney(activePoint.grossRevenue, hidden)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Líq. do Marketplace</span>
                    <span className="font-semibold text-sky-700">
                      {formatMoney(activePoint.marketplaceNet, hidden)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Lucro</span>
                    <span
                      className={`font-semibold ${
                        activePoint.grossProfit < 0
                          ? "text-rose-600"
                          : "text-emerald-700"
                      }`}
                    >
                      {formatMoney(activePoint.grossProfit, hidden)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Ticket Médio</span>
                    <span className="font-semibold text-slate-800">
                      {formatMoney(activePoint.averageTicket, hidden)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Vendas</span>
                    <span className="font-semibold text-slate-800">
                      {formatInteger(activePoint.ordersCount)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Unidades Vendidas</span>
                    <span className="font-semibold text-slate-800">
                      {formatInteger(activePoint.unitsSold)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Selecione ou passe o cursor sobre uma data no gráfico para inspecionar Faturamento, Líq. do Marketplace, Lucro, Ticket Médio, Vendas e Unidades Vendidas.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
