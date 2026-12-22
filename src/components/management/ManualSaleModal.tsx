"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicCatalogListingDto } from "@/modules/management/types";
import type {
  PublicSalesOrderDto,
  PublicSalesOrderItemDto,
} from "@/modules/sales/types";

interface ManualSaleModalProps {
  listing: PublicCatalogListingDto;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onCreateSupplierOrder?: (
    orderId: string,
    item: PublicSalesOrderItemDto
  ) => void;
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
  onCreateSupplierOrder,
}: ManualSaleModalProps) {
  const isMultiVariant = !listing.isKit && listing.linkedProducts.length > 1;

  const [selectedMap, setSelectedMap] = useState<
    Record<string, { checked: boolean; quantity: number }>
  >(() => {
    const initial: Record<string, { checked: boolean; quantity: number }> = {};
    listing.linkedProducts.forEach((lp, idx) => {
      const key = lp.listingItemId ?? `${idx}`;
      initial[key] = {
        checked: isMultiVariant ? idx === 0 : true,
        quantity: Math.max(1, lp.quantity),
      };
    });
    return initial;
  });

  const [singleOrKitQuantity, setSingleOrKitQuantity] = useState(1);
  const [amountInput, setAmountInput] = useState(
    listing.salePrice > 0 ? listing.salePrice.toFixed(2).replace(".", ",") : ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdDropshippingOrder, setCreatedDropshippingOrder] = useState<{
    order: PublicSalesOrderDto;
    dropshippingItems: PublicSalesOrderItemDto[];
    successMessage: string;
  } | null>(null);

  const estimatedCostTotal = useMemo(() => {
    if (isMultiVariant) {
      let sum = 0;
      listing.linkedProducts.forEach((lp, idx) => {
        const key = lp.listingItemId ?? `${idx}`;
        const state = selectedMap[key];
        if (state?.checked) {
          sum += (lp.costPrice + lp.extraCost) * Math.max(1, state.quantity);
        }
      });
      return Math.round(sum * 100) / 100;
    }

    const base = listing.linkedProducts.reduce(
      (acc, lp) =>
        acc + (lp.costPrice + lp.extraCost) * Math.max(1, lp.quantity),
      0
    );
    return Math.round(base * Math.max(1, singleOrKitQuantity) * 100) / 100;
  }, [isMultiVariant, listing.linkedProducts, selectedMap, singleOrKitQuantity]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    const normalized = amountInput.replace(/\s+/g, "").replace(",", ".");
    const parsedAmount = Number(normalized);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setErrorMessage("Informe um valor válido maior ou igual a zero.");
      return;
    }

    let payload: Record<string, unknown> = {
      grossSaleAmount: parsedAmount,
    };

    if (isMultiVariant) {
      const selectedItems = listing.linkedProducts
        .map((lp, idx) => {
          const key = lp.listingItemId ?? `${idx}`;
          const state = selectedMap[key];
          if (!state?.checked) return null;
          return {
            listingItemId: lp.listingItemId,
            productVariantId: lp.productVariantId,
            supplierVariantId: lp.supplierVariantId ?? null,
            quantity: Math.max(1, Math.trunc(state.quantity)),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (selectedItems.length === 0) {
        setErrorMessage(
          "Selecione pelo menos uma variação vendida e informe sua quantidade."
        );
        return;
      }

      payload = {
        grossSaleAmount: parsedAmount,
        selectedItems,
      };
    } else {
      const qty = Math.max(1, Math.trunc(singleOrKitQuantity));
      payload = {
        grossSaleAmount: parsedAmount,
        quantity: qty,
      };
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/management/listings/${listing.id}/manual-sale`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível registrar a venda manual."
        );
        return;
      }

      const createdOrder = body.order as PublicSalesOrderDto;
      const successMessage = `Venda manual registrada para "${listing.title}" (${formatBrl(parsedAmount)}). Consulte em Vendas.`;
      const dropshippingItems = createdOrder.items.filter(
        (it) => it.sourceType === "DROPSHIPPING" && it.supplierProductId
      );

      if (dropshippingItems.length > 0 && onCreateSupplierOrder) {
        setCreatedDropshippingOrder({
          order: createdOrder,
          dropshippingItems,
          successMessage,
        });
        return;
      }

      onSuccess(successMessage);
    } catch {
      setErrorMessage("Erro de rede ao registrar a venda manual.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (createdDropshippingOrder) {
    const { order, dropshippingItems, successMessage } =
      createdDropshippingOrder;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-sale-drop-prompt-title"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                Venda registrada
              </span>
              <h2
                id="manual-sale-drop-prompt-title"
                className="mt-2 text-lg font-semibold text-slate-900"
              >
                Deseja também criar o pedido ao Fabricante?
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSuccess(successMessage)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Fechar modal"
            >
              ✕
            </button>
          </div>

          <p className="mt-2 text-xs text-slate-600">
            Esta venda manual inclui produto(s) do catálogo de{" "}
            <strong className="text-slate-800">Dropshipping</strong>. Você pode
            gerar o QR Code PIX e enviar o pedido ao fabricante agora mesmo ou
            fazer isso depois na tela de Vendas.
          </p>

          {dropshippingItems.length === 1 ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                {dropshippingItems[0].title}
              </p>
              <p className="mt-0.5 text-slate-500">
                SKU: {dropshippingItems[0].externalSku ?? "—"} · Qtd:{" "}
                {dropshippingItems[0].quantity}
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Escolha o item de Dropshipping para criar o pedido:
              </p>
              {dropshippingItems.map((dropItem) => (
                <div
                  key={dropItem.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {dropItem.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      SKU: {dropItem.externalSku ?? "—"} · Qtd:{" "}
                      {dropItem.quantity}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateSupplierOrder?.(order.id, dropItem)
                    }
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Criar pedido
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/vendas"
              className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            >
              Ir para Vendas →
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSuccess(successMessage)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Agora não
              </button>
              {dropshippingItems.length === 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    onCreateSupplierOrder?.(order.id, dropshippingItems[0])
                  }
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Sim, criar pedido ao fabricante
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-sale-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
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
          {isMultiVariant ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Selecione a(s) variação(ões) vendida(s) e a quantidade:
              </p>
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                {listing.linkedProducts.map((lp, idx) => {
                  const key = lp.listingItemId ?? `${idx}`;
                  const state = selectedMap[key] ?? {
                    checked: false,
                    quantity: 1,
                  };
                  const label = lp.variantLabel ?? lp.title;
                  const sku = lp.variantSku ?? lp.internalSku ?? "—";
                  const unitCost = lp.costPrice + lp.extraCost;

                  return (
                    <div
                      key={key}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        state.checked
                          ? "border-slate-900 bg-white"
                          : "border-slate-200 bg-white/60 text-slate-500"
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={state.checked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelectedMap((prev) => ({
                              ...prev,
                              [key]: {
                                checked,
                                quantity: Math.max(1, prev[key]?.quantity ?? 1),
                              },
                            }));
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-slate-900"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {label}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            SKU: {sku} · Custo un.: {formatBrl(unitCost)}
                          </p>
                        </div>
                      </label>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">Qtd:</span>
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          disabled={!state.checked}
                          value={state.quantity}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.trunc(Number(e.target.value) || 1)
                            );
                            setSelectedMap((prev) => ({
                              ...prev,
                              [key]: {
                                checked: prev[key]?.checked ?? true,
                                quantity: val,
                              },
                            }));
                          }}
                          className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="manual-sale-qty"
                className="block text-sm font-medium text-slate-700"
              >
                {listing.isKit
                  ? "Quantidade de kits vendidos"
                  : "Quantidade vendida"}
              </label>
              <input
                id="manual-sale-qty"
                type="number"
                min={1}
                max={10000}
                required
                value={singleOrKitQuantity}
                onChange={(e) =>
                  setSingleOrKitQuantity(
                    Math.max(1, Math.trunc(Number(e.target.value) || 1))
                  )
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          )}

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

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            Custo dos itens selecionados:{" "}
            <strong className="text-slate-900">
              {formatBrl(estimatedCostTotal)}
            </strong>
            . Comissão e frete serão registrados como <strong>R$ 0,00</strong> e
            o sistema aplicará sua alíquota global de imposto automaticamente.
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
