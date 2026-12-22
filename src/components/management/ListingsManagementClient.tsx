"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";
import type {
  CatalogListingStatus,
  PaginatedResult,
  PublicCatalogListingDto,
  PublicInternalProductDto,
} from "@/modules/management/types";
import type { PublicSalesOrderItemDto } from "@/modules/sales/types";
import { SupplierOrderModal } from "@/components/sales/SupplierOrderModal";
import { ListingFormModal } from "./ListingFormModal";
import { ManualSaleModal } from "./ManualSaleModal";

interface ListingsManagementClientProps {
  initialListings: PaginatedResult<PublicCatalogListingDto>;
  availableProducts: PublicInternalProductDto[];
  availableDropshippingProducts?: PublicSupplierProductDto[];
  preselectedDropshippingProductId?: string | null;
}

const STATUS_BADGE: Record<
  CatalogListingStatus,
  { label: string; className: string }
> = {
  NOT_CONNECTED: {
    label: "Não conectado",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
  CONNECTED: {
    label: "Conectado",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  ARCHIVED: {
    label: "Arquivado",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
};

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function ListingsManagementClient({
  initialListings,
  availableProducts,
  availableDropshippingProducts = [],
  preselectedDropshippingProductId = null,
}: ListingsManagementClientProps) {
  const [data, setData] = useState(initialListings);
  const [productsList, setProductsList] =
    useState<PublicInternalProductDto[]>(availableProducts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(
    initialListings.pageSize
  );
  const [isLoading, setIsLoading] = useState(false);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);

  const [editingListing, setEditingListing] =
    useState<PublicCatalogListingDto | null>(null);
  const [activePreselectedDropId, setActivePreselectedDropId] = useState<
    string | null
  >(preselectedDropshippingProductId);
  const [showFormModal, setShowFormModal] = useState<boolean>(
    Boolean(preselectedDropshippingProductId)
  );
  const [deleteTarget, setDeleteTarget] =
    useState<PublicCatalogListingDto | null>(null);
  const [manualSaleTarget, setManualSaleTarget] =
    useState<PublicCatalogListingDto | null>(null);
  const [supplierOrderTarget, setSupplierOrderTarget] = useState<{
    orderId: string;
    item: PublicSalesOrderItemDto;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function fetchListings(params: {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: 10 | 25 | 50;
  }) {
    const targetQ = params.q ?? search;
    const targetStatus = params.status ?? statusFilter;
    const targetPage = params.page ?? 1;
    const targetPageSize = params.pageSize ?? pageSize;

    setIsLoading(true);
    try {
      const qs = new URLSearchParams({
        q: targetQ,
        page: String(targetPage),
        pageSize: String(targetPageSize),
      });
      if (targetStatus) {
        qs.set("status", targetStatus);
      }

      const res = await fetch(`/api/management/listings?${qs.toString()}`);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: "Não foi possível carregar os anúncios.",
        });
        return;
      }
      const next = (await res.json()) as PaginatedResult<PublicCatalogListingDto>;
      setData(next);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar anúncios.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleToggleConnection(item: PublicCatalogListingDto) {
    if (busyListingId) return;
    const nextStatus =
      item.status === "CONNECTED" ? "NOT_CONNECTED" : "CONNECTED";
    setBusyListingId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/management/listings/${item.id}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text:
            body?.error?.message ??
            "Não foi possível alterar o status de conexão do anúncio.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text:
          nextStatus === "CONNECTED"
            ? `Anúncio "${item.title}" conectado (mockup) aos marketplaces.`
            : `Anúncio "${item.title}" retornou para Não conectado.`,
      });
      await fetchListings({ page: data.page });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao atualizar conexão do anúncio.",
      });
    } finally {
      setBusyListingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/management/listings/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: body?.error?.message ?? "Não foi possível excluir o anúncio.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `Anúncio "${deleteTarget.title}" excluído com sucesso.`,
      });
      setDeleteTarget(null);
      await fetchListings({ page: data.page });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao excluir anúncio.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  async function refreshAvailableProducts() {
    try {
      const res = await fetch("/api/management/products?page=1&pageSize=50", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const body = (await res.json()) as PaginatedResult<PublicInternalProductDto>;
      if (Array.isArray(body.items)) {
        setProductsList(body.items);
      }
    } catch {
      // Mantém lista atual caso offline
    }
  }

  function handleOpenFormModal(targetListing: PublicCatalogListingDto | null) {
    setEditingListing(targetListing);
    setShowFormModal(true);
    void refreshAvailableProducts();
  }

  function handleSaved(saved: PublicCatalogListingDto, isEdit: boolean) {
    setShowFormModal(false);
    setEditingListing(null);
    setFeedback({
      type: "success",
      text: isEdit
        ? `Anúncio "${saved.title}" atualizado.`
        : `Anúncio "${saved.title}" criado.`,
    });
    void fetchListings({ page: isEdit ? data.page : 1 });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Gerenciamento · Etapa 2
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Anúncios
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monte anúncios a partir dos seus produtos próprios e do catálogo de Dropshipping antes de integrar aos marketplaces.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenFormModal(null)}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          + Novo Anúncio
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        Todo anúncio nasce com status{" "}
        <strong className="text-slate-800">Não conectado</strong>. Ao acionar{" "}
        <strong className="text-slate-800">Conectar</strong> (mockup nesta
        etapa), o anúncio passa para{" "}
        <strong className="text-slate-800">Conectado</strong>; a integração real
        com as lojas (Mercado Livre, Shopee e TikTok Shop) acontecerá na etapa
        dedicada de publicação.
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-4 text-xs font-semibold underline"
          >
            Dispensar
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchListings({ page: 1 });
          }}
          className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex flex-1 flex-wrap gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por título do anúncio ou SKU vinculado..."
              className="min-w-[220px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none sm:max-w-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                const nextStatus = e.target.value;
                setStatusFilter(nextStatus);
                void fetchListings({ status: nextStatus, page: 1 });
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Todos os status</option>
              <option value="NOT_CONNECTED">Não conectado</option>
              <option value="CONNECTED">Conectado</option>
            </select>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Buscar
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-600">
            <label htmlFor="listings-page-size">Exibir:</label>
            <select
              id="listings-page-size"
              value={pageSize}
              onChange={(e) => {
                const nextSize = Number(e.target.value) as 10 | 25 | 50;
                setPageSize(nextSize);
                void fetchListings({ page: 1, pageSize: nextSize });
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value={10}>10 itens por página</option>
              <option value={25}>25 itens por página</option>
              <option value={50}>50 itens por página</option>
            </select>
          </div>
        </form>

        {data.items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
            <p className="text-base font-semibold text-slate-800">
              Nenhum anúncio cadastrado ainda
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {productsList.length === 0 &&
              availableDropshippingProducts.length === 0
                ? "Comece cadastrando seus produtos na Etapa 1 para depois montar seus anúncios."
                : "Selecione 1 produto próprio ou de Dropshipping (herança automática) ou múltiplos produtos (kit) para criar seu primeiro anúncio."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {productsList.length === 0 &&
              availableDropshippingProducts.length === 0 ? (
                <Link
                  href="/gerenciamento/produtos"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Ir para Produtos
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenFormModal(null)}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  + Novo Anúncio
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-3">Anúncio</th>
                    <th className="py-3 pr-3">Produtos vinculados</th>
                    <th className="py-3 pr-3">Venda / Custo</th>
                    <th className="py-3 pr-3">Estoque</th>
                    <th className="py-3 pr-3">Status</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => {
                    const badge = STATUS_BADGE[item.status];
                    const isBusy = busyListingId === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-[10px] text-slate-400">
                                Foto
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-slate-900">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.isKit
                                  ? `Kit (${item.linkedProducts.length} item(ns))`
                                  : item.linkedProducts.some(
                                      (lp) =>
                                        lp.productVariantId ||
                                        lp.supplierVariantId
                                    )
                                  ? `Unitário (${item.linkedProducts.length} variação(ões))`
                                  : "Unitário (herança automática)"}
                                {item.imageUrls.length > 1
                                  ? ` · ${item.imageUrls.length} imagens`
                                  : ""}
                                {item.brand ? ` · ${item.brand}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-slate-700">
                          {item.linkedProducts.length === 0 ? (
                            <span className="text-amber-700">
                              Sem produto vinculado
                            </span>
                          ) : (
                            <div className="space-y-0.5">
                              {item.linkedProducts.map((lp, idx) => (
                                <div
                                  key={`${lp.sourceType}-${lp.id}-${
                                    lp.supplierVariantId ??
                                    lp.productVariantId ??
                                    idx
                                  }`}
                                >
                                  {lp.sourceType === "DROPSHIPPING" && (
                                    <span className="mr-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">
                                      Drop
                                    </span>
                                  )}
                                  <span className="font-mono font-semibold text-emerald-700">
                                    {lp.variantSku ?? lp.internalSku}
                                  </span>
                                  {lp.variantLabel ? ` (${lp.variantLabel})` : ""} ·{" "}
                                  {lp.quantity}x
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">
                            {formatBrl(item.salePrice)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Custo: {formatBrl(item.totalProductCost)}
                          </p>
                        </td>
                        <td className="py-3 pr-3 font-medium text-slate-800">
                          {item.stockQuantity}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {item.status === "NOT_CONNECTED" ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setManualSaleTarget(item)}
                                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                              >
                                Efetuar venda manual
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleConnection(item)}
                              title="Mockup: alterna entre Não conectado e Conectado (integração com marketplaces na próxima etapa)"
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {item.status === "CONNECTED"
                                ? "Desconectar"
                                : "Conectar"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenFormModal(item)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(item)}
                              className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-3 md:hidden">
              {data.items.map((item) => {
                const badge = STATUS_BADGE[item.status];
                const isBusy = busyListingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.isKit
                            ? `Kit (${item.linkedProducts.length} item(ns))`
                            : item.linkedProducts.some(
                                (lp) =>
                                  lp.productVariantId || lp.supplierVariantId
                              )
                            ? `Unitário (${item.linkedProducts.length} variação(ões))`
                            : "Unitário (herança automática)"}
                          {item.imageUrls.length > 1
                            ? ` · ${item.imageUrls.length} imagens`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                      <span>
                        Venda: <strong>{formatBrl(item.salePrice)}</strong>
                      </span>
                      <span>
                        Custo: <strong>{formatBrl(item.totalProductCost)}</strong>
                      </span>
                      <span>
                        Estoque: <strong>{item.stockQuantity}</strong>
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3 text-xs">
                      {item.status === "NOT_CONNECTED" ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setManualSaleTarget(item)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800 disabled:opacity-50"
                        >
                          Efetuar venda manual
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleConnection(item)}
                        title="Mockup: alterna entre Não conectado e Conectado (integração com marketplaces na próxima etapa)"
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 disabled:opacity-50"
                      >
                        {item.status === "CONNECTED"
                          ? "Desconectar"
                          : "Conectar"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOpenFormModal(item)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg border border-red-200 px-2.5 py-1 font-medium text-red-700"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:flex-row">
              <span>
                Mostrando {data.items.length} de {data.total} anúncio(s) · Página{" "}
                {data.page} de {data.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1 || isLoading}
                  onClick={() => void fetchListings({ page: data.page - 1 })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages || isLoading}
                  onClick={() => void fetchListings({ page: data.page + 1 })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {showFormModal && (
        <ListingFormModal
          listing={editingListing}
          availableProducts={productsList}
          availableDropshippingProducts={availableDropshippingProducts}
          preselectedDropshippingProductId={
            editingListing ? null : activePreselectedDropId
          }
          onClose={() => {
            setShowFormModal(false);
            setEditingListing(null);
            setActivePreselectedDropId(null);
          }}
          onSaved={(saved, isEditMode) => {
            setActivePreselectedDropId(null);
            handleSaved(saved, isEditMode);
          }}
        />
      )}

      {manualSaleTarget && (
        <ManualSaleModal
          listing={manualSaleTarget}
          onClose={() => setManualSaleTarget(null)}
          onSuccess={(message) => {
            setManualSaleTarget(null);
            setFeedback({ type: "success", text: message });
          }}
          onCreateSupplierOrder={(orderId, item) => {
            setManualSaleTarget(null);
            setSupplierOrderTarget({ orderId, item });
          }}
        />
      )}

      {supplierOrderTarget && (
        <SupplierOrderModal
          orderId={supplierOrderTarget.orderId}
          item={supplierOrderTarget.item}
          onClose={() => {
            setSupplierOrderTarget(null);
            setFeedback({
              type: "success",
              text: "Venda manual registrada. Você pode concluir o pedido ao fabricante depois em Vendas.",
            });
          }}
          onCreated={() => {
            setSupplierOrderTarget(null);
            setFeedback({
              type: "success",
              text: "Venda manual e pedido ao fabricante registrados com sucesso! Consulte em Vendas.",
            });
          }}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Excluir anúncio &ldquo;{deleteTarget.title}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              O anúncio será removido da listagem ativa, mantendo intactos os seus produtos cadastrados.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Excluindo..." : "Confirmar exclusão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
