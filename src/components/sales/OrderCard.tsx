"use client";

import { useState } from "react";
import type {
  MarginHealthBadge,
  PublicSalesOrderDto,
  PublicSalesOrderItemDto,
} from "@/modules/sales/types";

interface OrderCardProps {
  order: PublicSalesOrderDto;
  hideValues: boolean;
  onAddEventualCost: (order: PublicSalesOrderDto) => void;
  onRemoveEventualCost: (orderId: string, costId: string) => Promise<void>;
  onOpenSupplierOrder: (order: PublicSalesOrderDto, item: PublicSalesOrderItemDto) => void;
  onOpenSupplierDocuments: (order: PublicSalesOrderDto, item: PublicSalesOrderItemDto) => void;
  onOpenLinkProduct: (order: PublicSalesOrderDto, item: PublicSalesOrderItemDto) => void;
}

const BADGE_CLASSES: Record<MarginHealthBadge, string> = {
  GREEN: "border-emerald-200 bg-emerald-50 text-emerald-700",
  YELLOW: "border-amber-200 bg-amber-50 text-amber-700",
  RED: "border-red-200 bg-red-50 text-red-700",
};

const STATUS_DOT: Record<string, { label: string; dotClass: string }> = {
  PAID: { label: "Pago", dotClass: "bg-emerald-500" },
  PENDING: { label: "Pendente", dotClass: "bg-amber-500" },
  CANCELED: { label: "Cancelado", dotClass: "bg-red-500" },
  REFUNDED: { label: "Reembolsado", dotClass: "bg-slate-400" },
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

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function OrderCard({
  order,
  hideValues,
  onAddEventualCost,
  onRemoveEventualCost,
  onOpenSupplierOrder,
  onOpenSupplierDocuments,
  onOpenLinkProduct,
}: OrderCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [removingCostId, setRemovingCostId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const statusInfo = STATUS_DOT[order.status] ?? {
    label: order.status,
    dotClass: "bg-slate-400",
  };

  async function handleCopySummary(summary: string, id: string) {
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback silencioso caso clipboard esteja bloqueado
    }
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <span className={`h-2 w-2 rounded-full ${statusInfo.dotClass}`} />
            {statusInfo.label}
          </span>
          <span>{formatDateTime(order.orderCreatedAt)}</span>
          {order.logisticType ? (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {order.logisticType}
            </span>
          ) : null}
          {order.isEstimated ? (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
              Taxas estimadas
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5">
            {order.originLabel}
          </span>
        </div>
      </div>

      {/* Desktop: tabela financeira limpa */}
      <div className="hidden overflow-x-auto px-4 py-3 lg:block">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-slate-400">
              <th className="pb-2 pr-3 font-medium">Item / SKU</th>
              <th className="pb-2 pr-3 font-medium">QTD</th>
              <th className="pb-2 pr-3 font-medium">PREÇO UNIT.</th>
              <th className="pb-2 pr-3 font-medium">TOTAL</th>
              <th className="pb-2 pr-3 font-medium">LÍQUIDO</th>
              <th className="pb-2 pr-3 font-medium">IMPOSTO</th>
              <th className="pb-2 pr-3 font-medium">CUSTO PROD.</th>
              <th className="pb-2 pr-3 font-medium">CUSTO EXTRA</th>
              <th className="pb-2 pr-3 font-medium">LUCRO</th>
              <th className="pb-2 font-medium text-right">MARGEM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-2.5">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                        Sem foto
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="max-w-xs truncate font-medium text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        SKU: {item.externalSku ?? "—"}
                      </p>
                      {!item.costLinked ? (
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Custo não associado
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenLinkProduct(order, item)}
                            className="text-[11px] font-semibold text-indigo-600 underline hover:text-indigo-800"
                          >
                            Associar produto
                          </button>
                        </div>
                      ) : null}
                      {item.sourceType === "DROPSHIPPING" &&
                      item.supplierProductId ? (
                        <div className="mt-1.5">
                          {item.supplierOrder ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Pedido fabricante registrado
                              </span>
                              {item.supplierOrder.sendViaWhatsapp ? (
                                <span className="rounded bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                                  Docs via WhatsApp
                                </span>
                              ) : (
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                                  {item.supplierOrder.paymentReceiptUrls.length} comprovante(s)
                                </span>
                              )}
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                  item.supplierOrder.shippingLabelUrl
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {item.supplierOrder.shippingLabelUrl
                                  ? "Etiqueta anexada"
                                  : "Etiqueta pendente"}
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenSupplierDocuments(order, item)}
                                className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 hover:bg-indigo-100"
                              >
                                Enviar etiqueta / comprovantes
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopySummary(
                                    item.supplierOrder!.copyableSummary,
                                    item.supplierOrder!.id
                                  )
                                }
                                className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                {copiedId === item.supplierOrder.id
                                  ? "Resumo copiado!"
                                  : "Copiar resumo"}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenSupplierOrder(order, item)}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                            >
                              Criar pedido ao fornecedor
                            </button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="py-2.5 pr-3 text-slate-700">{item.quantity}</td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {formatMoney(item.unitPrice, hideValues)}
                </td>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  {formatMoney(item.totalPrice, hideValues)}
                </td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {formatMoney(item.itemNetAmount, hideValues)}
                </td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {formatMoney(item.itemTaxAmount, hideValues)}
                </td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {formatMoney(
                    item.unitCostSnapshot * item.quantity,
                    hideValues
                  )}
                </td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {formatMoney(
                    item.extraCostSnapshot * item.quantity,
                    hideValues
                  )}
                </td>
                <td
                  className={`py-2.5 pr-3 font-semibold ${
                    item.itemProfit <= 0 ? "text-red-600" : "text-slate-900"
                  }`}
                >
                  {formatMoney(item.itemProfit, hideValues)}
                </td>
                <td className="py-2.5 text-right">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${BADGE_CLASSES[item.marginBadge]}`}
                  >
                    {formatPct(item.itemMarginPct, hideValues)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile / Tablet (360px+): layout vertical compacto */}
      <div className="space-y-3 p-4 lg:hidden">
        {order.items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{item.title}</p>
                <p className="text-[11px] text-slate-500">
                  Qtd: {item.quantity} · SKU: {item.externalSku ?? "—"}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${BADGE_CLASSES[item.marginBadge]}`}
              >
                {formatPct(item.itemMarginPct, hideValues)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-700">
              <div>
                Total: <strong>{formatMoney(item.totalPrice, hideValues)}</strong>
              </div>
              <div>
                Líquido:{" "}
                <strong>{formatMoney(item.itemNetAmount, hideValues)}</strong>
              </div>
              <div>
                Custo:{" "}
                <strong>
                  {formatMoney(
                    item.unitCostSnapshot * item.quantity,
                    hideValues
                  )}
                </strong>
              </div>
              <div>
                Lucro:{" "}
                <strong
                  className={
                    item.itemProfit <= 0 ? "text-red-600" : "text-slate-900"
                  }
                >
                  {formatMoney(item.itemProfit, hideValues)}
                </strong>
              </div>
            </div>
            {!item.costLinked ? (
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  Custo não associado
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLinkProduct(order, item)}
                  className="text-[11px] font-semibold text-indigo-600 underline"
                >
                  Associar produto
                </button>
              </div>
            ) : null}
            {item.sourceType === "DROPSHIPPING" && item.supplierProductId ? (
              <div className="mt-2">
                {item.supplierOrder ? (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenSupplierDocuments(order, item)}
                      className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800"
                    >
                      Etiqueta / Comprovantes / PIX
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopySummary(
                          item.supplierOrder!.copyableSummary,
                          item.supplierOrder!.id
                        )
                      }
                      className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800"
                    >
                      {copiedId === item.supplierOrder.id
                        ? "Resumo copiado!"
                        : "Copiar resumo fabricante"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenSupplierOrder(order, item)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800"
                  >
                    Criar pedido ao fornecedor
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Painel expandido */}
      {expanded ? (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5 text-xs text-slate-600">
              <p>
                <strong className="text-slate-800">Data de criação:</strong>{" "}
                {formatDateTime(order.orderCreatedAt)}
              </p>
              <p>
                <strong className="text-slate-800">Data de aprovação:</strong>{" "}
                {formatDateTime(order.orderApprovedAt)}
              </p>
              <p>
                <strong className="text-slate-800">ID do pedido:</strong>{" "}
                <span className="font-mono">{order.id}</span>
              </p>
              <p>
                <strong className="text-slate-800">ID externo:</strong>{" "}
                <span className="font-mono">{order.externalOrderId}</span>
              </p>
              {order.eventualCosts.length > 0 ? (
                <div className="pt-2">
                  <p className="font-semibold text-slate-800">
                    Custos eventuais lançados:
                  </p>
                  <ul className="mt-1 space-y-1">
                    {order.eventualCosts.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      >
                        <span>
                          {c.description ?? "Custo eventual"}:{" "}
                          <strong>{formatMoney(c.amount, hideValues)}</strong>
                        </span>
                        <button
                          type="button"
                          disabled={removingCostId === c.id}
                          onClick={async () => {
                            setRemovingCostId(c.id);
                            try {
                              await onRemoveEventualCost(order.id, c.id);
                            } finally {
                              setRemovingCostId(null);
                            }
                          }}
                          className="text-[11px] font-medium text-red-600 hover:underline disabled:opacity-50"
                        >
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-semibold text-slate-900">
                  Demonstrativo financeiro do pedido
                </span>
                <button
                  type="button"
                  onClick={() => onAddEventualCost(order)}
                  className="font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  + Adicionar custo eventual
                </button>
              </div>
              <dl className="mt-2.5 space-y-1.5 text-slate-700">
                <div className="flex justify-between">
                  <dt>+ Total dos Itens</dt>
                  <dd className="font-medium">
                    {formatMoney(order.grossTotal, hideValues)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>- Comissão</dt>
                  <dd>{formatMoney(order.marketplaceCommission, hideValues)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>- Taxa logística</dt>
                  <dd>{formatMoney(order.shippingFee, hideValues)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>- Imposto ({formatPct(order.taxRatePct, hideValues)})</dt>
                  <dd>{formatMoney(order.taxAmount, hideValues)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>- Custo dos produtos</dt>
                  <dd>{formatMoney(order.productCostTotal, hideValues)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>- Custo extra / eventual</dt>
                  <dd>{formatMoney(order.extraCostTotal, hideValues)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold">
                  <dt>= Lucro do pedido</dt>
                  <dd
                    className={
                      order.netProfit <= 0 ? "text-red-600" : "text-emerald-700"
                    }
                  >
                    {formatMoney(order.netProfit, hideValues)} (
                    {formatPct(order.marginPct, hideValues)})
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-center gap-1 border-t border-slate-100 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
      >
        <span>{expanded ? "Ocultar demonstrativo ▲" : "Ver demonstrativo completo ▼"}</span>
      </button>
    </article>
  );
}
