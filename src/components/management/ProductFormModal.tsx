"use client";

import { useState } from "react";
import type {
  PublicInternalProductDto,
  VariationAttributeDefinition,
} from "@/modules/management/types";

interface VariantDraft {
  localKey: string;
  id?: string;
  variantSku: string;
  label: string;
  attributes: Record<string, string>;
  costPrice: string;
  extraCost: string;
  imageUrl: string;
}

interface AttributeDraft {
  localKey: string;
  name: string;
  valuesText: string;
}

interface ProductFormModalProps {
  product: PublicInternalProductDto | null;
  onClose: () => void;
  onSaved: (product: PublicInternalProductDto, isEdit: boolean) => void;
}

function toInputString(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function slugifyToken(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toUpperCase()
    .slice(0, 8);
}

function cartesianCombinations(
  axes: VariationAttributeDefinition[]
): Array<Record<string, string>> {
  if (axes.length === 0) return [];
  let acc: Array<Record<string, string>> = [{}];
  for (const axis of axes) {
    const next: Array<Record<string, string>> = [];
    for (const combo of acc) {
      for (const val of axis.values) {
        next.push({ ...combo, [axis.name]: val });
      }
    }
    acc = next;
  }
  return acc;
}

function comboSignature(attrs: Record<string, string>): string {
  return Object.keys(attrs)
    .sort()
    .map((k) => `${k.toLowerCase()}=${attrs[k].toLowerCase()}`)
    .join("|");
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

  const [attributeDrafts, setAttributeDrafts] = useState<AttributeDraft[]>(
    () =>
      (product?.variationAttributes ?? []).map((def, idx) => ({
        localKey: `attr-${idx}-${def.name}`,
        name: def.name,
        valuesText: def.values.join(", "),
      }))
  );

  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    (product?.variants ?? []).map((v) => ({
      localKey: v.id,
      id: v.id,
      variantSku: v.variantSku,
      label: v.label,
      attributes: v.attributes,
      costPrice: toInputString(v.costPrice),
      extraCost: toInputString(v.extraCost),
      imageUrl: v.imageUrl ?? "",
    }))
  );

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function uploadImageFile(file: File | undefined, targetKey: string) {
    if (!file || uploadingKey) return;
    setErrorMsg(null);
    setUploadingKey(targetKey);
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
      if (targetKey === "MAIN") {
        setImageUrl(data.url);
      } else {
        setVariants((prev) =>
          prev.map((v) =>
            v.localKey === targetKey ? { ...v, imageUrl: data.url } : v
          )
        );
      }
    } catch {
      setErrorMsg("Erro de rede ao enviar a imagem. Tente novamente.");
    } finally {
      setUploadingKey(null);
    }
  }

  function parseAxes(): VariationAttributeDefinition[] {
    return attributeDrafts
      .map((a) => ({
        name: a.name.trim(),
        values: a.valuesText
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      }))
      .filter((a) => a.name.length > 0 && a.values.length > 0);
  }

  function handleGenerateVariants() {
    setErrorMsg(null);
    const axes = parseAxes();
    if (axes.length === 0) {
      setErrorMsg(
        "Adicione pelo menos um tipo de variação (ex.: Cor) e seus valores separados por vírgula (ex.: Preto, Branco)."
      );
      return;
    }

    const combos = cartesianCombinations(axes);
    const existingBySig = new Map(
      variants.map((v) => [comboSignature(v.attributes), v])
    );
    const baseSku = internalSku.trim() || "SKU";

    const nextVariants: VariantDraft[] = combos.map((attrs, idx) => {
      const sig = comboSignature(attrs);
      const existing = existingBySig.get(sig);
      if (existing) {
        return {
          ...existing,
          attributes: attrs,
          label: Object.values(attrs).join(" / "),
        };
      }
      const suffix = Object.values(attrs).map(slugifyToken).filter(Boolean).join("-");
      return {
        localKey: `new-${Date.now()}-${idx}`,
        variantSku: suffix ? `${baseSku}-${suffix}` : `${baseSku}-V${idx + 1}`,
        label: Object.values(attrs).join(" / "),
        attributes: attrs,
        costPrice: "",
        extraCost: "",
        imageUrl: "",
      };
    });

    setVariants(nextVariants);
  }

  function handleAddAxis() {
    setAttributeDrafts((prev) => [
      ...prev,
      {
        localKey: `attr-${Date.now()}-${prev.length}`,
        name: "",
        valuesText: "",
      },
    ]);
  }

  function handleRemoveAxis(localKey: string) {
    setAttributeDrafts((prev) => prev.filter((a) => a.localKey !== localKey));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || uploadingKey) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const variationAttributes = parseAxes();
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
        variationAttributes,
        variants: variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          variantSku: v.variantSku.trim(),
          label: v.label.trim() || Object.values(v.attributes).join(" / "),
          attributes: v.attributes,
          costPrice: v.costPrice.trim()
            ? v.costPrice.trim().replace(",", ".")
            : null,
          extraCost: v.extraCost.trim()
            ? v.extraCost.trim().replace(",", ".")
            : null,
          imageUrl: v.imageUrl.trim() || null,
        })),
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
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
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
            disabled={isSubmitting || Boolean(uploadingKey)}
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
                {uploadingKey === "MAIN" ? "Enviando..." : "Enviar arquivo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={Boolean(uploadingKey) || isSubmitting}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void uploadImageFile(file, "MAIN");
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

          {/* Variações / Opções */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  Variações / Opções do Produto (opcional)
                </h3>
                <p className="text-xs text-slate-500">
                  Adicione eixos como Cor, Tamanho ou Voltagem para gerar combinações com SKU, custo e imagem própria.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddAxis}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                + Adicionar opção
              </button>
            </div>

            {attributeDrafts.length > 0 && (
              <div className="mt-3 space-y-2">
                {attributeDrafts.map((axis) => (
                  <div
                    key={axis.localKey}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      value={axis.name}
                      onChange={(e) =>
                        setAttributeDrafts((prev) =>
                          prev.map((a) =>
                            a.localKey === axis.localKey
                              ? { ...a, name: e.target.value }
                              : a
                          )
                        )
                      }
                      placeholder="Ex.: Cor"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <input
                      type="text"
                      value={axis.valuesText}
                      onChange={(e) =>
                        setAttributeDrafts((prev) =>
                          prev.map((a) =>
                            a.localKey === axis.localKey
                              ? { ...a, valuesText: e.target.value }
                              : a
                          )
                        )
                      }
                      placeholder="Valores separados por vírgula (ex.: Preto, Branco)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-7"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveAxis(axis.localKey)}
                      className="rounded-lg border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 sm:col-span-1"
                    >
                      ×
                    </button>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleGenerateVariants}
                    className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Gerar combinações de variações
                  </button>
                </div>
              </div>
            )}

            {variants.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-700">
                  Variações cadastradas ({variants.length})
                </p>
                {variants.map((v) => (
                  <div
                    key={v.localKey}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-800">
                        {Object.entries(v.attributes)
                          .map(([k, val]) => `${k}: ${val}`)
                          .join(" · ")}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setVariants((prev) =>
                            prev.filter((item) => item.localKey !== v.localKey)
                          )
                        }
                        className="font-medium text-red-700 hover:underline"
                      >
                        Remover
                      </button>
                    </div>

                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <div>
                        <label className="block text-[11px] text-slate-600">
                          SKU da variação *
                        </label>
                        <input
                          type="text"
                          required
                          value={v.variantSku}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item) =>
                                item.localKey === v.localKey
                                  ? { ...item, variantSku: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600">
                          Custo (herda pai se vazio)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.costPrice}
                          placeholder={costPrice || "0.00"}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item) =>
                                item.localKey === v.localKey
                                  ? { ...item, costPrice: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600">
                          Custo extra (opcional)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.extraCost}
                          placeholder={extraCost || "0.00"}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item) =>
                                item.localKey === v.localKey
                                  ? { ...item, extraCost: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600">
                          Imagem (URL ou upload)
                        </label>
                        <div className="mt-0.5 flex gap-1">
                          <input
                            type="text"
                            value={v.imageUrl}
                            placeholder="https://..."
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.localKey === v.localKey
                                    ? { ...item, imageUrl: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                          <label className="inline-flex shrink-0 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                            {uploadingKey === v.localKey ? "..." : "Up"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              disabled={Boolean(uploadingKey) || isSubmitting}
                              onChange={(e) => {
                                void uploadImageFile(
                                  e.target.files?.[0],
                                  v.localKey
                                );
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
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
                  Altura Embalagem (cm)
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
                  Largura Embalagem (cm)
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
                  Comprimento Embalagem (cm)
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
              disabled={isSubmitting || Boolean(uploadingKey)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(uploadingKey)}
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
