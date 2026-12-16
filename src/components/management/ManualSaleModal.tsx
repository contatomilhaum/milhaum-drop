"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicCatalogListingDto } from "@/modules/management/types";

interface ManualSaleModalProps {
  listing: PublicCatalogListingDto;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function ManualSaleModal({
  listing,
  onClose,
  onSuccess,
}: ManualSaleModalProps) {
  const [amountInput, setAmountInput] = useState(
    listing.salePrice > 0 ? listing.salePrice.toFixed(2).replace(".", ",") : ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    const normalized = amountInput.replace(/\s+/g, "").replace(",", ".");
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setErrorMessage("Informe um valor válido maior ou igual a zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/management/listings/${listing.id}/manual-sale`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ grossSaleAmount: parsed }),
        }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível registrar a venda manual."
        );
        return;
      }

      onSuccess(
        `Venda manual registrada para "${listing.title}" (${formatBrl(parsed)}). Consulte em Vendas.`
      );
    } catch {
      setErrorMessage("Erro de rede ao registrar a venda manual.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-sale-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="manual-sale-title"
              className="text-lg font-semibold text-slate-900"
            >
              Efetuar venda manual
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Anúncio não conectado:{" "}
              <strong className="text-slate-700">{listing.title}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            Informe somente o{" "}
            <strong className="text-slate-800">lucro bruto da venda</strong>{" "}
            (valor recebido). Comissão e frete serão registrados como{" "}
            <strong>R$ 0,00</strong> e o sistema descontará automaticamente seu
            imposto padrão e o custo dos itens do anúncio (
            {formatBrl(listing.totalProductCost)}).
          </div>

          <div>
            <label
              htmlFor="manual-sale-amount"
              className="block text-sm font-medium text-slate-700"
            >
              Lucro bruto da venda / valor recebido (R$)
            </label>
            <input
              id="manual-sale-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Ex.: 120,00"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          {errorMessage ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Link
              href="/vendas"
              className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            >
              Ir para Vendas →
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {isSubmitting ? "Registrando..." : "Registrar venda"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
