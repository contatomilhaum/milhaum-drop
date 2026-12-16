"use client";

import { useState } from "react";
import type { PublicSalesOrderDto } from "@/modules/sales/types";

interface EventualCostModalProps {
  order: PublicSalesOrderDto;
  onClose: () => void;
  onUpdated: (order: PublicSalesOrderDto) => void;
}

export function EventualCostModal({
  order,
  onClose,
  onUpdated,
}: EventualCostModalProps) {
  const [amountInput, setAmountInput] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    const parsed = Number(amountInput.replace(/\s+/g, "").replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 0) {
      setErrorMessage("Informe um valor maior ou igual a zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/sales/orders/${order.id}/eventual-costs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parsed,
          description: description.trim() || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível salvar o custo eventual."
        );
        return;
      }
      onUpdated(body.order as PublicSalesOrderDto);
    } catch {
      setErrorMessage("Erro de rede ao salvar o custo eventual.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eventual-cost-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="eventual-cost-title"
              className="text-lg font-semibold text-slate-900"
            >
              Adicionar custo eventual
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Pedido: {order.externalOrderId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="eventual-amount"
              className="block text-sm font-medium text-slate-700"
            >
              Valor (R$)
            </label>
            <input
              id="eventual-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Ex.: 2,95"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="eventual-description"
              className="block text-sm font-medium text-slate-700"
            >
              Descrição (opcional)
            </label>
            <input
              id="eventual-description"
              type="text"
              maxLength={120}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Embalagem reforçada, brinde..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          {errorMessage ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Salvando..." : "Salvar custo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
