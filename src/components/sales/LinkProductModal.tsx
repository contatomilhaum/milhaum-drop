"use client";

import { useEffect, useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";
import type { PublicInternalProductDto } from "@/modules/management/types";
import type {
  PublicSalesOrderDto,
  PublicSalesOrderItemDto,
} from "@/modules/sales/types";

interface LinkProductModalProps {
  orderId: string;
  item: PublicSalesOrderItemDto;
  onClose: () => void;
  onLinked: (order: PublicSalesOrderDto) => void;
}

export function LinkProductModal({
  orderId,
  item,
  onClose,
  onLinked,
}: LinkProductModalProps) {
  const [sourceType, setSourceType] = useState<"OWN" | "DROPSHIPPING">("OWN");
  const [ownProducts, setOwnProducts] = useState<PublicInternalProductDto[]>(
    []
  );
  const [dropProducts, setDropProducts] = useState<PublicSupplierProductDto[]>(
    []
  );
  const [selectedProductId, setSelectedProductId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [ownRes, dropRes] = await Promise.all([
          fetch("/api/management/products?pageSize=50"),
          fetch("/api/dropshipping/catalog?pageSize=50"),
        ]);
        if (ownRes.ok) {
          const ownData = (await ownRes.json()) as {
            items: PublicInternalProductDto[];
          };
          if (active) setOwnProducts(ownData.items ?? []);
        }
        if (dropRes.ok) {
          const dropData = (await dropRes.json()) as {
            items: PublicSupplierProductDto[];
          };
          if (active) setDropProducts(dropData.items ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProductId || saving) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/sales/orders/${orderId}/items/${item.id}/link`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceType,
            productId: selectedProductId,
          }),
        }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível associar o produto."
        );
        return;
      }
      onLinked(body.order as PublicSalesOrderDto);
    } catch {
      setErrorMessage("Erro de rede ao associar produto.");
    } finally {
      setSaving(false);
    }
  }

  const options =
    sourceType === "OWN"
      ? ownProducts.map((p) => ({
          id: p.id,
          label: `${p.internalSku} — ${p.title}`,
        }))
      : dropProducts.map((p) => ({
          id: p.id,
          label: `${p.supplierSku} — ${p.title}`,
        }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-slate-900">
          Associar produto para cálculo de custo
        </h2>
        <p className="mt-1 text-xs text-slate-500">Item: {item.title}</p>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Carregando catálogo...</p>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-4 space-y-4"
          >
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSourceType("OWN");
                  setSelectedProductId("");
                }}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  sourceType === "OWN"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                Produtos Próprios
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType("DROPSHIPPING");
                  setSelectedProductId("");
                }}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  sourceType === "DROPSHIPPING"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                Dropshipping
              </button>
            </div>

            <select
              required
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value="">Selecione um produto...</option>
              {options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {errorMessage ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMessage}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!selectedProductId || saving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Associando..." : "Associar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
