"use client";

import { useEffect, useState } from "react";
import {
  ALLOWED_SUPPLIER_ORDER_TRANSITIONS,
  type AdminSupplierOrderDto,
} from "@/modules/admin/supplier-orders.types";
import type { SupplierOrderStatus } from "@/modules/sales/types";

interface AdminSupplierOrderDrawerProps {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
}

const STATUS_LABEL: Record<SupplierOrderStatus, string> = {
  CREATED: "Criado",
  PAID: "Pago",
  SENT: "Enviado",
  CANCELED: "Cancelado",
};

const STATUS_BADGE: Record<SupplierOrderStatus, string> = {
  CREATED: "bg-amber-100 text-amber-800",
  PAID: "bg-blue-100 text-blue-800",
  SENT: "bg-emerald-100 text-emerald-800",
  CANCELED: "bg-red-100 text-red-800",
};

function formatDateTimePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatMoney(val: number | null): string {
  if (val === null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(val);
}

export function AdminSupplierOrderDrawer({
  orderId,
  onClose,
  onUpdated,
}: AdminSupplierOrderDrawerProps) {
  const [order, setOrder] = useState<AdminSupplierOrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingStatus, setPendingStatus] =
    useState<SupplierOrderStatus | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/admin/supplier-orders/${orderId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Erro ao carregar pedido.");
        }
        if (active) setOrder(json as AdminSupplierOrderDto);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao carregar pedido."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [orderId]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleCopySummary() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.copyableSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg("Não foi possível copiar automaticamente. Copie o texto abaixo.");
    }
  }

  async function handleConfirmTransition() {
    if (!order || !pendingStatus || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/supplier-orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: pendingStatus,
          reason: reason.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao atualizar status.");
      }
      setOrder({
        ...order,
        status: json.status,
        updatedAt: json.updatedAt,
      });
      setPendingStatus(null);
      setReason("");
      setSuccessMsg(
        json.stockRestored > 0
          ? `Status atualizado para ${STATUS_LABEL[json.status as SupplierOrderStatus]} e ${json.stockRestored} unidade(s) devolvida(s) ao estoque.`
          : `Status atualizado para ${STATUS_LABEL[json.status as SupplierOrderStatus]}.`
      );
      onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao atualizar status."
      );
    } finally {
      setSaving(false);
    }
  }

  const allowedNext = order
    ? ALLOWED_SUPPLIER_ORDER_TRANSITIONS[order.status]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-label="Detalhes do pedido ao fabricante"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Pedido ao Fabricante
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-slate-500">Carregando pedido...</p>
          ) : !order ? (
            <p className="text-sm text-red-600">
              {errorMsg ?? "Pedido não encontrado."}
            </p>
          ) : (
            <>
              {errorMsg ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {errorMsg}
                </div>
              ) : null}
              {successMsg ? (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                >
                  {successMsg}
                </div>
              ) : null}

              <section className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {order.productTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.supplierName}
                      {order.brand ? ` · ${order.brand}` : ""} ·{" "}
                      <span className="font-mono">{order.variantSku}</span>
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[order.status]}`}
                  >
                    {STATUS_LABEL[order.status]} ({order.status})
                  </span>
                </div>

                <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <dt className="text-slate-400">Vendedor</dt>
                    <dd className="font-medium text-slate-800">
                      {order.seller.name}
                    </dd>
                    <dd className="text-[11px] text-slate-500">
                      {order.seller.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Ref. Venda</dt>
                    <dd className="font-mono font-medium text-slate-800">
                      {order.externalOrderId ?? "—"}
                    </dd>
                    <dd className="text-[11px] text-slate-500">
                      {formatDateTimePtBr(order.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Qtd / Custo unit.</dt>
                    <dd className="font-medium text-slate-800">
                      {order.quantity} un. · {formatMoney(order.unitCostSnapshot)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">PIX</dt>
                    <dd className="font-medium text-slate-800">
                      {formatMoney(order.pixAmount)}
                    </dd>
                    <dd className="font-mono text-[11px] text-slate-500">
                      {order.pixKeyMasked ?? "Sem chave"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs">
                <h3 className="text-sm font-semibold text-slate-900">
                  Documentos
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {order.sendViaWhatsapp ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                      Envio via WhatsApp
                    </span>
                  ) : null}
                  {!order.shippingLabelUrl ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                      Etiqueta pendente
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1.5 pt-1">
                  <p className="font-medium text-slate-700">
                    Comprovantes ({order.paymentReceiptUrls.length}):
                  </p>
                  {order.paymentReceiptUrls.length === 0 ? (
                    <p className="text-slate-500">Nenhum comprovante anexado.</p>
                  ) : (
                    <ul className="space-y-1">
                      {order.paymentReceiptUrls.map((url, idx) => (
                        <li key={`${url}-${idx}`}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-blue-700 underline"
                          >
                            Abrir comprovante #{idx + 1}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-1 pt-1">
                  <p className="font-medium text-slate-700">
                    Etiqueta de despacho:
                  </p>
                  {order.shippingLabelUrl ? (
                    <a
                      href={order.shippingLabelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-blue-700 underline"
                    >
                      Abrir etiqueta de despacho
                    </a>
                  ) : (
                    <p className="text-amber-700">Etiqueta ainda não enviada.</p>
                  )}
                </div>
              </section>

              <section className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Resumo para o fabricante
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    {copied ? "Copiado!" : "Copiar resumo"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                  {order.copyableSummary}
                </pre>
              </section>

              <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Atualizar status
                </h3>
                {allowedNext.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Este pedido está em estado final ({STATUS_LABEL[order.status]}) e
                    não permite novas transições.
                  </p>
                ) : !pendingStatus ? (
                  <div className="flex flex-wrap gap-2">
                    {allowedNext.map((next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() => setPendingStatus(next)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          next === "CANCELED"
                            ? "border border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                            : "bg-slate-900 text-white hover:bg-slate-800"
                        }`}
                      >
                        Marcar como {STATUS_LABEL[next]} ({next})
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs text-amber-900">
                      Confirma alterar de{" "}
                      <strong>{STATUS_LABEL[order.status]}</strong> para{" "}
                      <strong>{STATUS_LABEL[pendingStatus]}</strong>?
                      {pendingStatus === "CANCELED"
                        ? " A quantidade reservada será devolvida automaticamente ao estoque (quando controlado)."
                        : ""}
                    </p>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Justificativa opcional (até 300 caracteres)"
                      className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleConfirmTransition}
                        className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {saving ? "Salvando..." : "Confirmar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingStatus(null);
                          setReason("");
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
