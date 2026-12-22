"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  PublicSalesOrderDto,
  PublicSalesOrderItemDto,
  SalesOrdersPageDto,
} from "@/modules/sales/types";
import { EventualCostModal } from "./EventualCostModal";
import { LinkProductModal } from "./LinkProductModal";
import { OrderCard } from "./OrderCard";
import { SupplierOrderDocumentsModal } from "./SupplierOrderDocumentsModal";
import { SupplierOrderModal } from "./SupplierOrderModal";
import { TaxSettingsModal } from "./TaxSettingsModal";

interface SalesOrdersClientProps {
  initialData: SalesOrdersPageDto;
}

export function SalesOrdersClient({ initialData }: SalesOrdersClientProps) {
  const [data, setData] = useState<SalesOrdersPageDto>(initialData);
  const [period, setPeriod] = useState<
    "7d" | "15d" | "30d" | "this_month" | "custom"
  >("30d");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [origin, setOrigin] = useState("ALL");
  const [connectionId, setConnectionId] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [marginFilter, setMarginFilter] = useState("ALL");
  const [logisticType, setLogisticType] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hideValues, setHideValues] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const [eventualCostTarget, setEventualCostTarget] =
    useState<PublicSalesOrderDto | null>(null);
  const [supplierTarget, setSupplierTarget] = useState<{
    order: PublicSalesOrderDto;
    item: PublicSalesOrderItemDto;
  } | null>(null);
  const [supplierDocsTarget, setSupplierDocsTarget] = useState<{
    order: PublicSalesOrderDto;
    item: PublicSalesOrderItemDto;
  } | null>(null);
  const [linkTarget, setLinkTarget] = useState<{
    order: PublicSalesOrderDto;
    item: PublicSalesOrderItemDto;
  } | null>(null);
  const [showTaxModal, setShowTaxModal] = useState(false);

  async function fetchOrders(overrides?: {
    page?: number;
    period?: "7d" | "15d" | "30d" | "this_month" | "custom";
    from?: string;
    to?: string;
    origin?: string;
    connectionId?: string;
    q?: string;
    status?: string;
    marginFilter?: string;
    logisticType?: string;
  }) {
    setLoading(true);
    try {
      const nextPeriod = overrides?.period ?? period;
      const qs = new URLSearchParams({
        period: nextPeriod,
        origin: overrides?.origin ?? origin,
        status: overrides?.status ?? status,
        marginFilter: overrides?.marginFilter ?? marginFilter,
        page: String(overrides?.page ?? 1),
      });
      const nextFrom = overrides?.from ?? fromDate;
      const nextTo = overrides?.to ?? toDate;
      const nextConn = overrides?.connectionId ?? connectionId;
      const nextQ = overrides?.q ?? q;
      const nextLog = overrides?.logisticType ?? logisticType;

      if (nextPeriod === "custom" && nextFrom) qs.set("from", nextFrom);
      if (nextPeriod === "custom" && nextTo) qs.set("to", nextTo);
      if (nextConn) qs.set("connectionId", nextConn);
      if (nextQ.trim()) qs.set("q", nextQ.trim());
      if (nextLog.trim()) qs.set("logisticType", nextLog.trim());

      const res = await fetch(`/api/sales/orders?${qs.toString()}`);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: "Não foi possível carregar os pedidos agora.",
        });
        return;
      }
      const nextData = (await res.json()) as SalesOrdersPageDto;
      setData(nextData);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar pedidos.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleClearFilters() {
    setPeriod("30d");
    setFromDate("");
    setToDate("");
    setOrigin("ALL");
    setConnectionId("");
    setQ("");
    setStatus("ALL");
    setMarginFilter("ALL");
    setLogisticType("");
    await fetchOrders({
      period: "30d",
      from: "",
      to: "",
      origin: "ALL",
      connectionId: "",
      q: "",
      status: "ALL",
      marginFilter: "ALL",
      logisticType: "",
      page: 1,
    });
  }

  async function handleSyncOrders() {
    if (syncing) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sales/sync", { method: "POST" });
      const body = (await res.json()) as {
        syncedCount: number;
        warnings: string[];
      };
      if (!res.ok) {
        setFeedback({
          type: "warning",
          text: "Sincronização externa indisponível no momento; pedidos locais preservados.",
        });
        return;
      }
      if (body.warnings.length > 0) {
        setFeedback({ type: "warning", text: body.warnings[0] });
      } else {
        setFeedback({
          type: "success",
          text:
            body.syncedCount > 0
              ? `${body.syncedCount} novo(s) pedido(s) sincronizado(s).`
              : "Pedidos verificados. Utilize 'Efetuar venda manual' em Gerenciamento > Anúncios para registrar vendas de anúncios não conectados.",
        });
      }
      await fetchOrders({ page: 1 });
    } catch {
      setFeedback({
        type: "warning",
        text: "Falha ao contatar sincronização; pedidos locais mantidos.",
      });
    } finally {
      setSyncing(false);
    }
  }

  function replaceOrderInList(updated: PublicSalesOrderDto) {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((o) => (o.id === updated.id ? updated : o)),
    }));
  }

  async function handleRemoveEventualCost(orderId: string, costId: string) {
    const res = await fetch(
      `/api/sales/orders/${orderId}/eventual-costs/${costId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const body = await res.json();
      replaceOrderInList(body.order as PublicSalesOrderDto);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Vendas · Meus Pedidos
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Listagem de Vendas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe receitas, taxas, custos, lucro líquido e margem (%) de
            vendas sincronizadas e vendas manuais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHideValues((prev) => !prev)}
            title="Ocultar ou exibir valores monetários"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {hideValues ? "👁️ Mostrar valores" : "🙈 Ocultar valores"}
          </button>
          <button
            type="button"
            onClick={() => setShowTaxModal(true)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Alíquota de imposto
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncOrders()}
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {syncing ? "Sincronizando..." : "Sincronizar pedidos"}
          </button>
          <Link
            href="/vendas/curva-abc"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            Ver Curva ABC →
          </Link>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchOrders({ page: 1 });
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
                <option value="custom">Intervalo personalizado</option>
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
                {data.connections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase text-slate-500">
                Buscar pedido, SKU ou produto
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="ID externo, SKU ou título..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Filtrar
                </button>
              </div>
            </div>
          </div>

          {period === "custom" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Data inicial
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Data final
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="text-xs font-semibold text-slate-600 underline hover:text-slate-900"
            >
              {showAdvanced ? "Ocultar filtros avançados" : "Filtros Avançados"}
            </button>
            <button
              type="button"
              onClick={() => void handleClearFilters()}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Limpar filtros
            </button>
          </div>

          {showAdvanced ? (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  <option value="ALL">Todos</option>
                  <option value="PAID">Pago</option>
                  <option value="PENDING">Pendente</option>
                  <option value="CANCELED">Cancelado</option>
                  <option value="REFUNDED">Reembolsado</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Margem
                </label>
                <select
                  value={marginFilter}
                  onChange={(e) => setMarginFilter(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  <option value="ALL">Todas</option>
                  <option value="POSITIVE">Margem positiva (&gt; 0)</option>
                  <option value="NEGATIVE">Margem negativa (&lt;= 0)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500">
                  Modalidade logística
                </label>
                <input
                  type="text"
                  value={logisticType}
                  onChange={(e) => setLogisticType(e.target.value)}
                  placeholder="Ex.: Venda Manual, Full..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
          ) : null}
        </form>
      </section>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-800">
            Nenhuma venda encontrada para o período e filtros selecionados.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Você pode ajustar os filtros ou registrar uma venda manual em um
            anúncio não conectado.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleClearFilters()}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Limpar filtros
            </button>
            <Link
              href="/gerenciamento/anuncios"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Ir para Gerenciamento &gt; Anúncios
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              hideValues={hideValues}
              onAddEventualCost={(target) => setEventualCostTarget(target)}
              onRemoveEventualCost={handleRemoveEventualCost}
              onOpenSupplierOrder={(o, item) =>
                setSupplierTarget({ order: o, item })
              }
              onOpenSupplierDocuments={(o, item) =>
                setSupplierDocsTarget({ order: o, item })
              }
              onOpenLinkProduct={(o, item) => setLinkTarget({ order: o, item })}
            />
          ))}

          <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 sm:flex-row">
            <span>
              Total: <strong>{data.total}</strong> pedido(s) · Página{" "}
              {data.page} de {data.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => void fetchOrders({ page: data.page - 1 })}
                className="rounded-lg border border-slate-300 px-3 py-1 font-medium disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => void fetchOrders({ page: data.page + 1 })}
                className="rounded-lg border border-slate-300 px-3 py-1 font-medium disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      )}

      {eventualCostTarget ? (
        <EventualCostModal
          order={eventualCostTarget}
          onClose={() => setEventualCostTarget(null)}
          onUpdated={(updated) => {
            replaceOrderInList(updated);
            setEventualCostTarget(null);
          }}
        />
      ) : null}

      {supplierTarget ? (
        <SupplierOrderModal
          orderId={supplierTarget.order.id}
          item={supplierTarget.item}
          onClose={() => setSupplierTarget(null)}
          onCreated={(supplierOrder) => {
            setData((prev) => ({
              ...prev,
              items: prev.items.map((o) =>
                o.id === supplierTarget.order.id
                  ? {
                      ...o,
                      items: o.items.map((it) =>
                        it.id === supplierTarget.item.id
                          ? { ...it, supplierOrder }
                          : it
                      ),
                    }
                  : o
              ),
            }));
            setSupplierTarget(null);
            setFeedback({
              type: "success",
              text: "Pedido ao fabricante registrado e estoque reservado com sucesso.",
            });
          }}
        />
      ) : null}

      {supplierDocsTarget && supplierDocsTarget.item.supplierOrder ? (
        <SupplierOrderDocumentsModal
          orderId={supplierDocsTarget.order.id}
          item={supplierDocsTarget.item}
          supplierOrder={supplierDocsTarget.item.supplierOrder}
          onClose={() => setSupplierDocsTarget(null)}
          onUpdated={(supplierOrder) => {
            setData((prev) => ({
              ...prev,
              items: prev.items.map((o) =>
                o.id === supplierDocsTarget.order.id
                  ? {
                      ...o,
                      items: o.items.map((it) =>
                        it.id === supplierDocsTarget.item.id
                          ? { ...it, supplierOrder }
                          : it
                      ),
                    }
                  : o
              ),
            }));
            setSupplierDocsTarget(null);
            setFeedback({
              type: "success",
              text: "Documentos do pedido ao fabricante atualizados.",
            });
          }}
        />
      ) : null}

      {linkTarget ? (
        <LinkProductModal
          orderId={linkTarget.order.id}
          item={linkTarget.item}
          onClose={() => setLinkTarget(null)}
          onLinked={(updated) => {
            replaceOrderInList(updated);
            setLinkTarget(null);
          }}
        />
      ) : null}

      {showTaxModal ? (
        <TaxSettingsModal
          onClose={() => setShowTaxModal(false)}
          onSaved={() => {
            setShowTaxModal(false);
            setFeedback({
              type: "success",
              text: "Alíquotas de imposto atualizadas para os próximos pedidos.",
            });
          }}
        />
      ) : null}
    </div>
  );
}
