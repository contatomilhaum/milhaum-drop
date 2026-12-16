"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";

interface SupplierProductCardProps {
  product: PublicSupplierProductDto;
  mode: "CATALOG" | "MY_FAVORITES";
  isBusy: boolean;
  onToggleFavorite: (product: PublicSupplierProductDto) => void;
  onCreateAd: (product: PublicSupplierProductDto) => void;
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
  onToggleFavorite,
  onCreateAd,
}: SupplierProductCardProps) {
  const [variantsExpanded, setVariantsExpanded] = useState(false);

  const hasVariants = product.variants.length > 0;
  const thumb = product.mainImageUrl ?? product.imageUrls[0] ?? null;
  const isFavorite = product.isSavedInMyListings || mode === "MY_FAVORITES";

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex gap-3">
          <Link
            href={`/dropshipping/${product.id}`}
            className="shrink-0"
            aria-label={`Ver detalhes de ${product.title}`}
          >
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumb}
                alt={product.title}
                className="h-20 w-20 rounded-xl border border-slate-200 object-cover transition hover:opacity-90"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-2 text-center text-[11px] font-medium text-slate-400">
                Sem foto
              </div>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                  {product.supplierSku}
                </span>
                <span className="truncate text-[11px] font-medium text-slate-500">
                  {product.supplierName}
                </span>
              </div>
              <Link
                href={`/dropshipping/${product.id}`}
                className="shrink-0 text-[11px] font-semibold text-amber-700 hover:underline"
              >
                Ver detalhes →
              </Link>
            </div>

            <Link
              href={`/dropshipping/${product.id}`}
              className="mt-1 block line-clamp-2 text-sm font-semibold text-slate-900 hover:text-amber-700"
            >
              {product.title}
            </Link>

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
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                Marca: {product.brand}
              </span>
            )}
            {product.ncm && (
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                NCM: {product.ncm}
              </span>
            )}
            {product.weightKg !== null && (
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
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
              <span>
                {variantsExpanded ? "Ocultar variações" : "Ver variações"}
              </span>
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

      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onCreateAd(product)}
          className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy ? "Aguarde..." : "Adicionar aos anúncios"}
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => onToggleFavorite(product)}
          aria-label={
            isFavorite
              ? "Remover de Meus Favoritos"
              : "Adicionar a Meus Favoritos"
          }
          aria-pressed={isFavorite}
          title={
            isFavorite
              ? "Remover de Meus Favoritos"
              : "Adicionar a Meus Favoritos"
          }
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            isFavorite
              ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              : "border-slate-300 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-500"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill={isFavorite ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
            />
          </svg>
        </button>
      </div>
    </article>
  );
}
