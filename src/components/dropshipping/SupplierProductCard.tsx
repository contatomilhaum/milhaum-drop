"use client";

import { useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";

interface SupplierProductCardProps {
  product: PublicSupplierProductDto;
  mode: "CATALOG" | "MY_LISTINGS";
  isBusy: boolean;
  onToggleSave?: (product: PublicSupplierProductDto) => void;
  onRequestRemove?: (product: PublicSupplierProductDto) => void;
  onCreateAd?: (product: PublicSupplierProductDto) => void;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function SupplierProductCard({
  product,
  mode,
  isBusy,
  onToggleSave,
  onRequestRemove,
  onCreateAd,
}: SupplierProductCardProps) {
  const [variantsExpanded, setVariantsExpanded] = useState(false);

  const hasVariants = product.variants.length > 0;
  const thumb = product.mainImageUrl ?? product.imageUrls[0] ?? null;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex gap-3">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumb}
              alt={product.title}
              className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-2 text-center text-[11px] font-medium text-slate-400">
              Sem foto
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                {product.supplierSku}
              </span>
              <span className="truncate text-[11px] font-medium text-slate-500">
                {product.supplierName}
              </span>
            </div>

            <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
              {product.title}
            </h3>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-semibold text-slate-900">
                Custo: {formatBrl(product.baseCostPrice)}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  product.inStock
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {product.stockSummaryLabel}
              </span>
            </div>
          </div>
        </div>

        {(product.brand || product.ncm || product.weightKg !== null) && (
          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
            {product.brand && (
              <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
                Marca: {product.brand}
              </span>
            )}
            {product.ncm && (
              <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
                NCM: {product.ncm}
              </span>
            )}
            {product.weightKg !== null && (
              <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
                {product.weightKg} kg
              </span>
            )}
          </div>
        )}

        {hasVariants && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setVariantsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800"
            >
              <span>{variantsExpanded ? "Ocultar variações" : "Ver variações"}</span>
              <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                {product.variants.length}
              </span>
            </button>

            {variantsExpanded && (
              <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2">Variação</th>
                      <th className="px-2.5 py-2">SKU</th>
                      <th className="px-2.5 py-2 text-right">Estoque</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {product.variants.map((variant) => (
                      <tr key={variant.id} className="bg-white">
                        <td className="px-2.5 py-1.5 font-medium text-slate-800">
                          {variant.variantName}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                          {variant.variantSku}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-semibold">
                          {variant.inStock ? (
                            <span className="text-emerald-700">
                              {variant.stockDisplay}
                            </span>
                          ) : (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">
                              Esgotado
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {mode === "CATALOG" ? (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onToggleSave?.(product)}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                product.isSavedInMyListings
                  ? "border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
                  : "bg-slate-900 text-white hover:bg-slate-800"
              }`}
            >
              {isBusy
                ? "Aguarde..."
                : product.isSavedInMyListings
                ? "Remover dos anúncios"
                : "Adicionar aos anúncios"}
            </button>
            {onCreateAd && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onCreateAd(product)}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isBusy ? "Aguarde..." : "Criar Anúncio"}
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onCreateAd?.(product)}
              className="flex-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy ? "Aguarde..." : "Criar Anúncio"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRequestRemove?.(product)}
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy ? "Aguarde..." : "Remover"}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
