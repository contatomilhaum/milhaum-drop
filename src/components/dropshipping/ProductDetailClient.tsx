"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";
import { ProductImageCarousel } from "./ProductImageCarousel";

interface ProductDetailClientProps {
  initialProduct: PublicSupplierProductDto;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatMeasure(
  value: number | null | undefined,
  unit: string
): string {
  if (value === null || value === undefined) return "Não informado";
  return `${value} ${unit}`;
}

export function ProductDetailClient({
  initialProduct,
}: ProductDetailClientProps) {
  const router = useRouter();
  const [product, setProduct] = useState(initialProduct);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const galleryImages = Array.from(
    new Set(
      [product.mainImageUrl, ...product.imageUrls].filter(
        (url): url is string => Boolean(url && url.trim().length > 0)
      )
    )
  );

  async function handleToggleFavorite() {
    if (isBusy) return;
    setIsBusy(true);
    setFeedback(null);
    const wasSaved = product.isSavedInMyListings;

    try {
      const res = wasSaved
        ? await fetch(`/api/dropshipping/my-listings/${product.id}`, {
            method: "DELETE",
          })
        : await fetch("/api/dropshipping/my-listings", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ supplierProductId: product.id }),
          });

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setFeedback({
          type: "error",
          text:
            errPayload?.message ??
            "Não foi possível atualizar Meus Favoritos.",
        });
        return;
      }

      setProduct((prev) => ({
        ...prev,
        isSavedInMyListings: !wasSaved,
      }));
      setFeedback({
        type: "success",
        text: wasSaved
          ? "Removido de Meus Favoritos."
          : "Adicionado a Meus Favoritos.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao atualizar Meus Favoritos.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  function handleCreateAd() {
    if (isBusy) return;
    setIsBusy(true);
    router.push(
      `/gerenciamento/anuncios?dropshippingProductId=${encodeURIComponent(
        product.id
      )}`
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dropshipping"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          ← Voltar para Catálogo
        </Link>
        <span className="font-mono text-xs text-slate-500">
          SKU base: <strong className="text-slate-800">{product.supplierSku}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Coluna 1: Carrossel + download em tamanho original */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <ProductImageCarousel
              title={product.title}
              sku={product.supplierSku}
              images={galleryImages}
            />
          </div>
        </div>

        {/* Coluna 2: Informações principais, ações e ficha técnica */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {product.supplierName}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  product.inStock
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {product.stockSummaryLabel}
              </span>
            </div>

            <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
              {product.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-2 border-y border-slate-100 py-3">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Preço de custo para lojista:
              </span>
              <span className="text-2xl font-bold text-slate-900">
                {formatBrl(product.baseCostPrice)}
              </span>
            </div>

            {feedback && (
              <div
                role="status"
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleCreateAd}
                className="flex-1 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isBusy ? "Aguarde..." : "Adicionar aos anúncios"}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleToggleFavorite()}
                aria-label={
                  product.isSavedInMyListings
                    ? "Remover de Meus Favoritos"
                    : "Adicionar a Meus Favoritos"
                }
                aria-pressed={product.isSavedInMyListings}
                title={
                  product.isSavedInMyListings
                    ? "Remover de Meus Favoritos"
                    : "Adicionar a Meus Favoritos"
                }
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  product.isSavedInMyListings
                    ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                    : "border-slate-300 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-500"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill={product.isSavedInMyListings ? "currentColor" : "none"}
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
          </section>

          {/* Descrição completa */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Descrição do Produto
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description?.trim()
                ? product.description
                : "Nenhuma descrição detalhada informada pelo fabricante."}
            </p>
          </section>

          {/* Ficha técnica e embalagem */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Ficha Técnica e Embalagem
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Marca</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {product.brand ?? "Não informado"}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">NCM</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                  {product.ncm ?? "Não informado"}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Peso (kg)</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatMeasure(product.weightKg, "kg")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">
                  Altura Embalagem (cm)
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatMeasure(product.heightCm, "cm")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">
                  Largura Embalagem (cm)
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatMeasure(product.widthCm, "cm")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">
                  Comprimento Embalagem (cm)
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatMeasure(product.lengthCm, "cm")}
                </dd>
              </div>
            </dl>
          </section>

          {/* Variações (sem imagem exclusiva por variação — 2b) */}
          {product.variants.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                Variações Disponíveis ({product.variants.length})
              </h2>
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Variação</th>
                      <th className="px-3 py-2.5">SKU</th>
                      <th className="px-3 py-2.5 text-right">Custo</th>
                      <th className="px-3 py-2.5 text-right">Estoque</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {product.variants.map((variant) => (
                      <tr key={variant.id} className="bg-white">
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {variant.variantName}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                          {variant.variantSku}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                          {formatBrl(variant.costPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {variant.inStock ? (
                            <span className="text-emerald-700">
                              {variant.stockDisplay}
                            </span>
                          ) : (
                            <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-700">
                              Esgotado
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
