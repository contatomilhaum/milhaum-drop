"use client";

import { useState } from "react";
import type { PublicInternalProductDto } from "@/modules/management/types";

interface ProductFormModalProps {
  product: PublicInternalProductDto | null;
  onClose: () => void;
  onSaved: (product: PublicInternalProductDto, isEdit: boolean) => void;
}

function toInputString(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

export function ProductFormModal({
  product,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEdit = Boolean(product);
  const [internalSku, setInternalSku] = useState(product?.internalSku ?? "");
  const [title, setTitle] = useState(product?.title ?? "");
  const [costPrice, setCostPrice] = useState(
    product ? String(product.costPrice) : ""
  );
  const [extraCost, setExtraCost] = useState(
    product ? String(product.extraCost) : "0"
  );
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [ncm, setNcm] = useState(product?.ncm ?? "");
  const [weightKg, setWeightKg] = useState(toInputString(product?.weightKg));
  const [heightCm, setHeightCm] = useState(toInputString(product?.heightCm));
  const [widthCm, setWidthCm] = useState(toInputString(product?.widthCm));
  const [lengthCm, setLengthCm] = useState(toInputString(product?.lengthCm));

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFileUpload(file: File | undefined) {
    if (!file || isUploading) return;
    setErrorMsg(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/management/uploads/image", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "Falha ao enviar imagem.");
        return;
      }
      setImageUrl(data.url);
    } catch {
      setErrorMsg("Erro de rede ao enviar a imagem. Tente novamente.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isUploading) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const payload = {
        internalSku: internalSku.trim(),
        title: title.trim(),
        costPrice: costPrice.trim().replace(",", "."),
        extraCost: (extraCost.trim() || "0").replace(",", "."),
        imageUrl: imageUrl.trim() || null,
        brand: brand.trim() || null,
        ncm: ncm.trim() || null,
        weightKg: weightKg.trim() || null,
        heightCm: heightCm.trim() || null,
        widthCm: widthCm.trim() || null,
        lengthCm: lengthCm.trim() || null,
      };

      const res = await fetch(
        isEdit
          ? `/api/management/products/${product!.id}`
          : "/api/management/products",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "Não foi possível salvar o produto.");
        return;
      }

      onSaved(data.product as PublicInternalProductDto, isEdit);
    } catch {
      setErrorMsg("Falha de conexão ao salvar o produto.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Etapa 1 · Produto Interno (sem vínculo com marketplaces)
            </p>
            <h2
              id="product-modal-title"
              className="mt-1 text-lg font-semibold text-slate-900"
            >
              {isEdit ? "Editar Produto" : "Novo Produto"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            className="rounded-lg px-2.5 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                SKU Interno *
              </label>
              <input
                type="text"
                required
                value={internalSku}
                onChange={(e) => setInternalSku(e.target.value)}
                placeholder="Ex.: CAM-001"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Título do Produto *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Camiseta Básica Algodão"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Preço de Custo (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Custo Extra (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={extraCost}
                onChange={(e) => setExtraCost(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <label className="block text-sm font-medium text-slate-700">
              Imagem do Produto (opcional · URL externa ou upload até 5 MB)
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... ou envie um arquivo ao lado"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                {isUploading ? "Enviando..." : "Enviar arquivo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={isUploading || isSubmitting}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleFileUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {imageUrl && (
              <div className="mt-3 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Pré-visualização do produto"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg border border-slate-200 bg-white object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  Remover imagem
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-slate-800">
                Características padrão (opcionais)
              </h3>
              <p className="text-xs text-slate-500">
                Quando você criar um Anúncio com este produto único, esses campos serão preenchidos automaticamente.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Marca
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ex.: Genérica"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  NCM
                </label>
                <input
                  type="text"
                  value={ncm}
                  onChange={(e) => setNcm(e.target.value)}
                  placeholder="Ex.: 61091000"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="0.350"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Altura (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Largura (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={widthCm}
                  onChange={(e) => setWidthCm(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Comprimento (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={lengthCm}
                  onChange={(e) => setLengthCm(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isUploading}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting
                ? "Salvando..."
                : isEdit
                ? "Salvar alterações"
                : "Cadastrar produto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
