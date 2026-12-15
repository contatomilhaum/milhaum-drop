"use client";

import { useMemo, useState } from "react";
import type {
  PublicCatalogListingDto,
  PublicInternalProductDto,
} from "@/modules/management/types";

interface SelectedOwnItem {
  product: PublicInternalProductDto;
  quantity: number;
}

interface ListingFormModalProps {
  listing: PublicCatalogListingDto | null;
  availableProducts: PublicInternalProductDto[];
  onClose: () => void;
  onSaved: (listing: PublicCatalogListingDto, isEdit: boolean) => void;
}

function toStr(val: number | null | undefined): string {
  return val === null || val === undefined ? "" : String(val);
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function ListingFormModal({
  listing,
  availableProducts,
  onClose,
  onSaved,
}: ListingFormModalProps) {
  const isEdit = Boolean(listing);

  const initialSelected: SelectedOwnItem[] = useMemo(() => {
    if (!listing) return [];
    const byId = new Map(availableProducts.map((p) => [p.id, p]));
    return listing.linkedProducts
      .map((lp) => {
        const full = byId.get(lp.id) ?? {
          id: lp.id,
          internalSku: lp.internalSku ?? "SKU",
          title: lp.title,
          imageUrl: lp.imageUrl,
          costPrice: lp.costPrice,
          extraCost: lp.extraCost,
          brand: lp.brand,
          ncm: lp.ncm,
          weightKg: lp.weightKg,
          heightCm: lp.heightCm,
          widthCm: lp.widthCm,
          lengthCm: lp.lengthCm,
          linkedListingsCount: 1,
          createdAt: "",
          updatedAt: "",
        };
        return { product: full, quantity: lp.quantity };
      });
  }, [listing, availableProducts]);

  const [sourceTab, setSourceTab] = useState<"OWN" | "DROPSHIPPING">("OWN");
  const [productFilter, setProductFilter] = useState("");
  const [selectedItems, setSelectedItems] =
    useState<SelectedOwnItem[]>(initialSelected);

  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [imageUrl, setImageUrl] = useState(listing?.imageUrl ?? "");
  const [salePrice, setSalePrice] = useState(
    listing ? String(listing.salePrice) : ""
  );
  const [stockQuantity, setStockQuantity] = useState(
    listing ? String(listing.stockQuantity) : "0"
  );
  const [brand, setBrand] = useState(listing?.brand ?? "");
  const [ncm, setNcm] = useState(listing?.ncm ?? "");
  const [weightKg, setWeightKg] = useState(toStr(listing?.weightKg));
  const [heightCm, setHeightCm] = useState(toStr(listing?.heightCm));
  const [widthCm, setWidthCm] = useState(toStr(listing?.widthCm));
  const [lengthCm, setLengthCm] = useState(toStr(listing?.lengthCm));
  const [syncSingleProductAttributes, setSyncSingleProductAttributes] =
    useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSingleProduct =
    selectedItems.length === 1 && selectedItems[0].quantity === 1;

  const totalCost = useMemo(() => {
    return (
      Math.round(
        selectedItems.reduce(
          (acc, item) =>
            acc + (item.product.costPrice + item.product.extraCost) * item.quantity,
          0
        ) * 100
      ) / 100
    );
  }, [selectedItems]);

  const filteredProducts = useMemo(() => {
    const q = productFilter.trim().toLowerCase();
    const selectedSet = new Set(selectedItems.map((i) => i.product.id));
    return availableProducts.filter((p) => {
      if (selectedSet.has(p.id)) return false;
      if (!q) return true;
      return (
        p.internalSku.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q)
      );
    });
  }, [availableProducts, productFilter, selectedItems]);

  function applyInheritanceFromSingle(nextItems: SelectedOwnItem[]) {
    if (nextItems.length === 1 && nextItems[0].quantity === 1) {
      const p = nextItems[0].product;
      if (!title.trim()) setTitle(p.title);
      if (!imageUrl.trim() && p.imageUrl) setImageUrl(p.imageUrl);
      setBrand(p.brand ?? "");
      setNcm(p.ncm ?? "");
      setWeightKg(toStr(p.weightKg));
      setHeightCm(toStr(p.heightCm));
      setWidthCm(toStr(p.widthCm));
      setLengthCm(toStr(p.lengthCm));
    }
  }

  function handleAddProduct(product: PublicInternalProductDto) {
    const next = [...selectedItems, { product, quantity: 1 }];
    setSelectedItems(next);
    if (next.length === 1) {
      applyInheritanceFromSingle(next);
    } else if (selectedItems.length === 1 && selectedItems[0].quantity === 1) {
      // Transição de 1 produto para kit (> 1): limpa atributos herdados para preenchimento do kit
      setBrand("");
      setNcm("");
      setWeightKg("");
      setHeightCm("");
      setWidthCm("");
      setLengthCm("");
      setSyncSingleProductAttributes(false);
    }
  }

  function handleRemoveProduct(productId: string) {
    const next = selectedItems.filter((i) => i.product.id !== productId);
    setSelectedItems(next);
    if (next.length === 1 && next[0].quantity === 1) {
      applyInheritanceFromSingle(next);
    }
  }

  function handleQuantityChange(productId: string, quantity: number) {
    const safeQty = Math.max(1, Math.min(999, quantity));
    const next = selectedItems.map((item) =>
      item.product.id === productId ? { ...item, quantity: safeQty } : item
    );
    setSelectedItems(next);
    if (next.length === 1 && next[0].quantity === 1) {
      applyInheritanceFromSingle(next);
    } else {
      setSyncSingleProductAttributes(false);
    }
  }

  async function handleImageUpload(file: File | undefined) {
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
      setErrorMsg("Erro de rede ao enviar a imagem.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isUploading) return;
    if (selectedItems.length === 0) {
      setErrorMsg("Selecione pelo menos 1 produto próprio para criar o anúncio.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        imageUrl: imageUrl.trim() || null,
        salePrice: salePrice.trim().replace(",", "."),
        stockQuantity: Number(stockQuantity || 0),
        ownProducts: selectedItems.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        dropshippingProductIds: [],
        brand: brand.trim() || null,
        ncm: ncm.trim() || null,
        weightKg: weightKg.trim() || null,
        heightCm: heightCm.trim() || null,
        widthCm: widthCm.trim() || null,
        lengthCm: lengthCm.trim() || null,
        syncSingleProductAttributes: isSingleProduct
          ? syncSingleProductAttributes
          : false,
      };

      const res = await fetch(
        isEdit
          ? `/api/management/listings/${listing!.id}`
          : "/api/management/listings",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "Não foi possível salvar o anúncio.");
        return;
      }

      onSaved(data.listing as PublicCatalogListingDto, isEdit);
    } catch {
      setErrorMsg("Falha de conexão ao salvar o anúncio.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const parsedSale = Number(salePrice.replace(",", "."));
  const estimatedMargin =
    Number.isFinite(parsedSale) && parsedSale > 0
      ? Math.round((parsedSale - totalCost) * 100) / 100
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Etapa 2 · Montagem do Anúncio (pré-integração)
            </p>
            <h2
              id="listing-modal-title"
              className="mt-1 text-lg font-semibold text-slate-900"
            >
              {isEdit ? "Editar Anúncio" : "Novo Anúncio"}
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

          {/* Seletor de Produtos (Próprios + Dropshipping preparado) */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Origem dos Produtos do Anúncio
                </h3>
                <p className="text-xs text-slate-500">
                  Selecione 1 produto para herdar dados automaticamente ou múltiplos produtos para montar um kit.
                </p>
              </div>
              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSourceTab("OWN")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    sourceTab === "OWN"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Produtos Próprios
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab("DROPSHIPPING")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    sourceTab === "DROPSHIPPING"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Dropshipping (Em breve)
                </button>
              </div>
            </div>

            {sourceTab === "OWN" ? (
              <div className="mt-3 space-y-3">
                <input
                  type="search"
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  placeholder="Filtrar produtos próprios por SKU ou título..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />

                {availableProducts.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    Você ainda não cadastrou produtos próprios. Cadastre primeiro em{" "}
                    <strong>Gerenciamento &gt; Produtos</strong>.
                  </p>
                ) : (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {filteredProducts.slice(0, 20).map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-3">
                          <span className="font-mono font-semibold text-emerald-700">
                            {prod.internalSku}
                          </span>{" "}
                          <span className="font-medium text-slate-900">
                            {prod.title}
                          </span>
                          <span className="ml-2 text-slate-500">
                            ({formatBrl(prod.costPrice + prod.extraCost)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddProduct(prod)}
                          className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                        >
                          Adicionar
                        </button>
                      </div>
                    ))}
                    {filteredProducts.length === 0 && (
                      <p className="text-xs text-slate-500">
                        Nenhum outro produto disponível para esse filtro.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">
                  Catálogo de Dropshipping · Disponível após módulo Dropshipping
                </p>
                <p className="mt-1">
                  A estrutura de banco de dados (`dropshipping_product_ids`) já está criada e preparada neste anúncio para receber os itens do catálogo de fabricantes na próxima entrega.
                </p>
              </div>
            )}

            {selectedItems.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Itens vinculados ao anúncio ({selectedItems.length}) · Custo total:{" "}
                  <span className="text-slate-900">{formatBrl(totalCost)}</span>
                </p>
                <div className="mt-2 space-y-2">
                  {selectedItems.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-emerald-800">
                          {product.internalSku}
                        </span>{" "}
                        <span className="font-medium text-slate-900">
                          {product.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-slate-600">Qtd:</label>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={quantity}
                          onChange={(e) =>
                            handleQuantityChange(
                              product.id,
                              Number(e.target.value || 1)
                            )
                          }
                          className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(product.id)}
                          className="rounded-lg border border-red-200 bg-white px-2 py-1 font-medium text-red-700 hover:bg-red-50"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dados comerciais do Anúncio */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Título do Anúncio *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Kit Verão Camiseta + Boné"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Preço de Venda (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
              {estimatedMargin !== null && selectedItems.length > 0 && (
                <p
                  className={`mt-1 text-xs ${
                    estimatedMargin >= 0 ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  Margem bruta estimada (antes de taxas):{" "}
                  <strong>{formatBrl(estimatedMargin)}</strong>
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Estoque *
              </label>
              <input
                type="number"
                min="0"
                required
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Imagem e descrição */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <label className="block text-sm font-medium text-slate-700">
              Imagem do Anúncio (opcional · URL externa ou upload até 5 MB)
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... ou envie um arquivo"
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
                    void handleImageUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="mt-3">
              <label className="block text-xs font-medium text-slate-600">
                Descrição do Anúncio
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição detalhada do anúncio que será usada na publicação nos marketplaces..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Características técnicas (regra 1 vs >1 produto) */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div
              className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                selectedItems.length === 0
                  ? "border-slate-200 bg-slate-50 text-slate-600"
                  : isSingleProduct
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-sky-200 bg-sky-50 text-sky-900"
              }`}
            >
              {selectedItems.length === 0 ? (
                <span>
                  Selecione 1 produto para herdar automaticamente marca, NCM, peso e dimensões, ou múltiplos produtos para preencher dados do kit.
                </span>
              ) : isSingleProduct ? (
                <span>
                  <strong>Anúncio de produto único:</strong> características herdadas automaticamente de{" "}
                  <strong>{selectedItems[0].product.internalSku}</strong>. Se faltar algum dado ou quiser ajustar, você pode editar aqui ou no Produto.
                </span>
              ) : (
                <span>
                  <strong>Anúncio com múltiplos itens (kit/combo):</strong> preencha abaixo as características consolidadas (marca, NCM, peso e dimensões) deste anúncio.
                </span>
              )}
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {isSingleProduct && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={syncSingleProductAttributes}
                  onChange={(e) =>
                    setSyncSingleProductAttributes(e.target.checked)
                  }
                />
                <span>
                  Aplicar alterações dessas características também no Produto vinculado ({selectedItems[0].product.internalSku})
                </span>
              </label>
            )}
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
                ? "Salvar anúncio"
                : "Criar anúncio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
