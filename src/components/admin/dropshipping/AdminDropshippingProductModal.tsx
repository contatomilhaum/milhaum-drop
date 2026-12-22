"use client";

import { useEffect, useState } from "react";
import type {
  AdminDropshippingProductDto,
  AdminSupplierPixDto,
} from "@/modules/admin/dropshipping.types";

interface VariantDraft {
  id?: string;
  variantName: string;
  variantSku: string;
  attributesText: string;
  costPrice: string;
  trackQuantity: boolean;
  quantity: string;
  availabilityStatus: "IN_STOCK" | "OUT_OF_STOCK";
  supplierOrdersCount?: number;
}

interface AdminDropshippingProductModalProps {
  product: AdminDropshippingProductDto | null;
  suppliers: AdminSupplierPixDto[];
  onClose: () => void;
  onSaved: () => void;
}

function parseAttrsText(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of raw.split("|")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

function formatAttrsText(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .map(([k, v]) => `${k}=${v}`)
    .join("|");
}

export function AdminDropshippingProductModal({
  product,
  suppliers,
  onClose,
  onSaved,
}: AdminDropshippingProductModalProps) {
  const [supplierName, setSupplierName] = useState(product?.supplierName ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [supplierSku, setSupplierSku] = useState(product?.supplierSku ?? "");
  const [title, setTitle] = useState(product?.title ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [baseCostPrice, setBaseCostPrice] = useState(
    product ? String(product.baseCostPrice) : ""
  );
  const [ncm, setNcm] = useState(product?.ncm ?? "");
  const [weightKg, setWeightKg] = useState(
    product?.weightKg !== null && product?.weightKg !== undefined
      ? String(product.weightKg)
      : ""
  );
  const [heightCm, setHeightCm] = useState(
    product?.heightCm !== null && product?.heightCm !== undefined
      ? String(product.heightCm)
      : ""
  );
  const [widthCm, setWidthCm] = useState(
    product?.widthCm !== null && product?.widthCm !== undefined
      ? String(product.widthCm)
      : ""
  );
  const [lengthCm, setLengthCm] = useState(
    product?.lengthCm !== null && product?.lengthCm !== undefined
      ? String(product.lengthCm)
      : ""
  );
  const [imageUrls, setImageUrls] = useState<string[]>(product?.imageUrls ?? []);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [trackQuantity, setTrackQuantity] = useState(
    product?.trackQuantity ?? true
  );
  const [stockQuantity, setStockQuantity] = useState(
    product ? String(product.stockQuantity) : "0"
  );
  const [active, setActive] = useState(product?.active ?? true);
  const [hasVariants, setHasVariants] = useState(product?.hasVariants ?? false);
  const [variants, setVariants] = useState<VariantDraft[]>(
    product?.variants.map((v) => ({
      id: v.id,
      variantName: v.variantName,
      variantSku: v.variantSku,
      attributesText: formatAttrsText(v.attributes),
      costPrice: String(v.costPrice),
      trackQuantity: v.trackQuantity,
      quantity: String(v.quantity),
      availabilityStatus: v.availabilityStatus,
      supplierOrdersCount: v.supplierOrdersCount,
    })) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleUploadImage(file: File | null) {
    if (!file) return;
    if (imageUrls.length >= 8) {
      setErrorMsg("O produto pode ter no máximo 8 imagens.");
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/dropshipping/uploads/image", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Falha no upload da imagem.");
      }
      setImageUrls((prev) => [...prev, json.url].slice(0, 8));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Falha no upload da imagem."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleAddImageUrl() {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    if (imageUrls.length >= 8) {
      setErrorMsg("O produto pode ter no máximo 8 imagens.");
      return;
    }
    setImageUrls((prev) => [...prev, trimmed]);
    setNewImageUrl("");
  }

  function moveImage(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= imageUrls.length) return;
    setImageUrls((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  function addVariantRow() {
    setVariants((prev) => [
      ...prev,
      {
        variantName: "",
        variantSku: "",
        attributesText: "",
        costPrice: baseCostPrice || "0",
        trackQuantity: true,
        quantity: "0",
        availabilityStatus: "IN_STOCK",
      },
    ]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        supplierName: supplierName.trim(),
        supplierSku: supplierSku.trim(),
        title: title.trim(),
        description: description.trim() || null,
        imageUrls,
        baseCostPrice: Number(baseCostPrice.replace(",", ".")),
        brand: brand.trim() || null,
        ncm: ncm.trim() || null,
        weightKg: weightKg.trim() || null,
        heightCm: heightCm.trim() || null,
        widthCm: widthCm.trim() || null,
        lengthCm: lengthCm.trim() || null,
        hasVariants,
        variationAttributes: [],
        stockQuantity: Number(stockQuantity || 0),
        trackQuantity,
        active,
        variants: hasVariants
          ? variants.map((v) => ({
              ...(v.id ? { id: v.id } : {}),
              variantName: v.variantName.trim(),
              variantSku: v.variantSku.trim(),
              attributes: parseAttrsText(v.attributesText),
              costPrice: Number(v.costPrice.replace(",", ".")),
              trackQuantity: v.trackQuantity,
              quantity: Number(v.quantity || 0),
              availabilityStatus: v.availabilityStatus,
            }))
          : [],
      };

      const url = product
        ? `/api/admin/dropshipping/products/${product.id}`
        : "/api/admin/dropshipping/products";
      const res = await fetch(url, {
        method: product ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao salvar produto.");
      }
      onSaved();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar produto."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product ? "Editar produto" : "Novo produto"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="my-6 w-full max-w-3xl space-y-5 rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-slate-900">
            {product ? "Editar produto de Dropshipping" : "Novo produto de Dropshipping"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Fornecedor *
            </label>
            <input
              list="dropshipping-suppliers-list"
              required
              maxLength={150}
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <datalist id="dropshipping-suppliers-list">
              {suppliers.map((s) => (
                <option key={s.id} value={s.brandName} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Marca (vínculo PIX)
            </label>
            <input
              list="dropshipping-brands-list"
              maxLength={120}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <datalist id="dropshipping-brands-list">
              {suppliers.map((s) => (
                <option key={s.id} value={s.brandName} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              SKU do fornecedor *
            </label>
            <input
              required
              maxLength={80}
              value={supplierSku}
              onChange={(e) => setSupplierSku(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Custo base (R$) *
            </label>
            <input
              required
              inputMode="decimal"
              value={baseCostPrice}
              onChange={(e) => setBaseCostPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Título *
            </label>
            <input
              required
              maxLength={255}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Descrição (até 5.000 caracteres)
            </label>
            <textarea
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              NCM
            </label>
            <input
              maxLength={20}
              value={ncm}
              onChange={(e) => setNcm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Peso (kg)
            </label>
            <input
              inputMode="decimal"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Altura (cm)
            </label>
            <input
              inputMode="decimal"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Largura (cm)
            </label>
            <input
              inputMode="decimal"
              value={widthCm}
              onChange={(e) => setWidthCm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Compr. (cm)
            </label>
            <input
              inputMode="decimal"
              value={lengthCm}
              onChange={(e) => setLengthCm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <section className="space-y-2 rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Galeria unificada ({imageUrls.length}/8)
            </h3>
            <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              {uploading ? "Enviando..." : "Upload imagem"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading || imageUrls.length >= 8}
                onChange={(e) =>
                  handleUploadImage(e.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>
          <div className="flex gap-2">
            <input
              placeholder="Ou cole URL segura da imagem..."
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleAddImageUrl}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Adicionar
            </button>
          </div>
          {imageUrls.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {imageUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="space-y-1 rounded-lg border border-slate-200 p-1.5"
                >
                  <img
                    src={url}
                    alt={`Imagem ${idx + 1}`}
                    className="h-20 w-full rounded object-cover"
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-semibold text-slate-500">
                      {idx === 0 ? "Principal" : `#${idx + 1}`}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, -1)}
                        className="rounded border px-1 disabled:opacity-40"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={idx === imageUrls.length - 1}
                        onClick={() => moveImage(idx, 1)}
                        className="rounded border px-1 disabled:opacity-40"
                      >
                        →
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setImageUrls((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded border border-red-200 px-1 text-red-600"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Produto ativo no catálogo
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasVariants}
                onChange={(e) => {
                  const next = e.target.checked;
                  setHasVariants(next);
                  if (next && variants.length === 0) addVariantRow();
                }}
              />
              Possui variações
            </label>
          </div>

          {!hasVariants ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={trackQuantity}
                  onChange={(e) => setTrackQuantity(e.target.checked)}
                />
                Controlar quantidade em estoque
              </label>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Estoque
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  Variações ({variants.length})
                </p>
                <button
                  type="button"
                  onClick={addVariantRow}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  + Variação
                </button>
              </div>
              {variants.map((v, idx) => (
                <div
                  key={v.id ?? `new-${idx}`}
                  className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6"
                >
                  <input
                    required
                    placeholder="Nome"
                    value={v.variantName}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, variantName: e.target.value } : x
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-2"
                  />
                  <input
                    required
                    placeholder="SKU"
                    value={v.variantSku}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, variantSku: e.target.value } : x
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    placeholder="Cor=Preto|Tam=M"
                    value={v.attributesText}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, attributesText: e.target.value }
                            : x
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    required
                    inputMode="decimal"
                    placeholder="Custo"
                    value={v.costPrice}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, costPrice: e.target.value } : x
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Qtd"
                    value={v.quantity}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, quantity: e.target.value } : x
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-6">
                    <div className="flex items-center gap-3 text-[11px]">
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={v.trackQuantity}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, trackQuantity: e.target.checked }
                                  : x
                              )
                            )
                          }
                        />
                        Controlar qtd
                      </label>
                      <select
                        value={v.availabilityStatus}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    availabilityStatus: e.target.value as
                                      | "IN_STOCK"
                                      | "OUT_OF_STOCK",
                                  }
                                : x
                            )
                          )
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
                      >
                        <option value="IN_STOCK">Em estoque</option>
                        <option value="OUT_OF_STOCK">Esgotado</option>
                      </select>
                      {v.supplierOrdersCount && v.supplierOrdersCount > 0 ? (
                        <span className="text-amber-700">
                          {v.supplierOrdersCount} pedido(s) vinculado(s)
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(
                        v.supplierOrdersCount && v.supplierOrdersCount > 0
                      )}
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-xs font-semibold text-red-600 disabled:opacity-40"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? "Salvando..." : "Salvar produto"}
          </button>
        </div>
      </form>
    </div>
  );
}
