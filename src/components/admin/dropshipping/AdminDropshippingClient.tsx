"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AdminDropshippingProductDto,
  AdminDropshippingProductsPageDto,
  AdminSupplierPixDto,
} from "@/modules/admin/dropshipping.types";
import { AdminDropshippingImportTab } from "./AdminDropshippingImportTab";
import { AdminDropshippingProductModal } from "./AdminDropshippingProductModal";
import { AdminSuppliersTab } from "./AdminSuppliersTab";

type TabId = "catalog" | "import" | "suppliers";

export function AdminDropshippingClient() {
  const [tab, setTab] = useState<TabId>("catalog");
  const [queryInput, setQueryInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [availability, setAvailability] = useState<
    "ALL" | "IN_STOCK" | "OUT_OF_STOCK"
  >("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50>(20);
  const [data, setData] = useState<AdminDropshippingProductsPageDto | null>(
    null
  );
  const [suppliers, setSuppliers] = useState<AdminSupplierPixDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<AdminDropshippingProductDto | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminDropshippingProductDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      sp.set("status", status);
      sp.set("availability", availability);
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));
      const res = await fetch(`/api/admin/dropshipping/products?${sp}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao carregar catálogo.");
      }
      setData(json as AdminDropshippingProductsPageDto);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao carregar catálogo."
      );
    } finally {
      setLoading(false);
    }
  }, [q, status, availability, page, pageSize]);

  const loadSuppliers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dropshipping/suppliers", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setSuppliers((json.items ?? []) as AdminSupplierPixDto[]);
    } catch {
      // mantém lista anterior
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  async function handleToggleActive(product: AdminDropshippingProductDto) {
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/dropshipping/products/${product.id}/active`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !product.active }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao alterar status.");
      }
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao alterar status."
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/dropshipping/products/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Não foi possível excluir o produto."
        );
      }
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível excluir o produto."
      );
    } finally {
      setDeleting(false);
    }
  }

  function handleClearFilters() {
    setQueryInput("");
    setQ("");
    setStatus("ALL");
    setAvailability("ALL");
    setPage(1);
  }

  const hasLinks = (p: AdminDropshippingProductDto) =>
    p.counts.supplierOrders > 0 ||
    p.counts.listingItems > 0 ||
    p.counts.savedFavorites > 0;

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Seções de Dropshipping administrativo"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {(
          [
            { id: "catalog", label: "Catálogo" },
            { id: "import", label: "Importar planilha" },
            { id: "suppliers", label: "Cadastrar fornecedor" },
          ] as Array<{ id: TabId; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === item.id
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "suppliers" ? (
        <AdminSuppliersTab suppliers={suppliers} onRefresh={loadSuppliers} />
      ) : tab === "import" ? (
        <AdminDropshippingImportTab
          onImported={() => {
            loadProducts();
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600">
              Produtos ativos aparecem imediatamente em /dropshipping para todos
              os vendedores.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setModalOpen(true);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + Novo produto
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setQ(queryInput.trim());
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_auto_auto_auto_auto]"
          >
            <input
              type="search"
              maxLength={120}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar por título, fornecedor, marca ou SKU..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as "ALL" | "ACTIVE" | "INACTIVE");
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">Status: Todos</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
            </select>
            <select
              value={availability}
              onChange={(e) => {
                setAvailability(
                  e.target.value as "ALL" | "IN_STOCK" | "OUT_OF_STOCK"
                );
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">Estoque: Todos</option>
              <option value="IN_STOCK">Em estoque</option>
              <option value="OUT_OF_STOCK">Esgotados</option>
            </select>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) as 10 | 20 | 50);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={10}>10 / pág.</option>
              <option value={20}>20 / pág.</option>
              <option value={50}>50 / pág.</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Buscar
            </button>
          </form>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <p className="p-6 text-sm text-slate-500">
                Carregando produtos...
              </p>
            ) : !data || data.items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 p-10 text-center">
                <p className="text-sm text-slate-600">
                  Nenhum produto encontrado com os filtros aplicados.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Produto</th>
                        <th className="px-4 py-3">Custo / Estoque</th>
                        <th className="px-4 py-3">Vínculos</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.items.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {p.mainImageUrl ? (
                                <img
                                  src={p.mainImageUrl}
                                  alt={p.title}
                                  className="h-10 w-10 rounded object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400">
                                  Sem foto
                                </div>
                              )}
                              <div>
                                <p className="font-medium text-slate-900">
                                  {p.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {p.supplierName}
                                  {p.brand ? ` · ${p.brand}` : ""} ·{" "}
                                  <span className="font-mono">
                                    {p.supplierSku}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <p className="font-semibold text-slate-900">
                              {new Intl.NumberFormat("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              }).format(p.baseCostPrice)}
                            </p>
                            <p
                              className={
                                p.inStock
                                  ? "text-emerald-700"
                                  : "text-red-600"
                              }
                            >
                              {p.stockSummaryLabel}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {p.counts.supplierOrders} ped. ·{" "}
                            {p.counts.listingItems} anún. ·{" "}
                            {p.counts.savedFavorites} fav.
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                p.active
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {p.active ? "Ativo" : "Inativo"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setModalOpen(true);
                                }}
                                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(p)}
                                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                {p.active ? "Inativar" : "Ativar"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row">
                  <span>
                    Mostrando {data.items.length} de {data.total} produto(s) —
                    página {data.page} de {data.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={data.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-semibold disabled:opacity-50"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={data.page >= data.totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(data.totalPages, p + 1))
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1 font-semibold disabled:opacity-50"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalOpen ? (
        <AdminDropshippingProductModal
          product={editingProduct}
          suppliers={suppliers}
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={() => {
            setModalOpen(false);
            setEditingProduct(null);
            loadProducts();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Excluir produto"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Excluir produto
            </h3>
            <p className="text-xs text-slate-600">
              Produto: <strong>{deleteTarget.title}</strong> (
              {deleteTarget.supplierSku})
            </p>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center text-xs">
              <div>
                <p className="text-base font-bold text-slate-900">
                  {deleteTarget.counts.supplierOrders}
                </p>
                <p className="text-slate-500">Pedidos</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">
                  {deleteTarget.counts.listingItems}
                </p>
                <p className="text-slate-500">Anúncios</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">
                  {deleteTarget.counts.savedFavorites}
                </p>
                <p className="text-slate-500">Favoritos</p>
              </div>
            </div>

            {hasLinks(deleteTarget) ? (
              <div className="space-y-3">
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Este produto possui vínculos ativos e não pode ser excluído
                  fisicamente. Inative o produto para ocultá-lo do catálogo dos
                  vendedores mantendo o histórico intacto.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Fechar
                  </button>
                  {deleteTarget.active ? (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(deleteTarget)}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Inativar produto
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Excluindo..." : "Confirmar exclusão"}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
