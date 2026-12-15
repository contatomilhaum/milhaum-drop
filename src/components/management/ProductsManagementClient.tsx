"use client";

import { useState } from "react";
import type {
  PaginatedResult,
  PublicInternalProductDto,
  SpreadsheetImportConfirmResult,
} from "@/modules/management/types";
import { ProductFormModal } from "./ProductFormModal";
import { ProductImportModal } from "./ProductImportModal";

interface ProductsManagementClientProps {
  initialData: PaginatedResult<PublicInternalProductDto>;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function summarizeSpecs(p: PublicInternalProductDto): string {
  const parts: string[] = [];
  if (p.brand) parts.push(p.brand);
  if (p.ncm) parts.push(`NCM ${p.ncm}`);
  if (p.weightKg !== null) parts.push(`${p.weightKg} kg`);
  return parts.length > 0 ? parts.join(" · ") : "Sem atributos extras";
}

export function ProductsManagementClient({
  initialData,
}: ProductsManagementClientProps) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(initialData.pageSize);
  const [isLoading, setIsLoading] = useState(false);

  const [editingProduct, setEditingProduct] =
    useState<PublicInternalProductDto | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [deleteTarget, setDeleteTarget] =
    useState<PublicInternalProductDto | null>(null);
  const [deleteNeedsUnlinkConfirm, setDeleteNeedsUnlinkConfirm] =
    useState(false);
  const [deleteWarningText, setDeleteWarningText] = useState<string | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function fetchProducts(params: {
    q?: string;
    page?: number;
    pageSize?: 10 | 25 | 50;
  }) {
    const targetQ = params.q ?? search;
    const targetPage = params.page ?? 1;
    const targetPageSize = params.pageSize ?? pageSize;

    setIsLoading(true);
    try {
      const qs = new URLSearchParams({
        q: targetQ,
        page: String(targetPage),
        pageSize: String(targetPageSize),
      });
      const res = await fetch(`/api/management/products?${qs.toString()}`);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: "Não foi possível carregar a lista de produtos.",
        });
        return;
      }
      const next = (await res.json()) as PaginatedResult<PublicInternalProductDto>;
      setData(next);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar produtos.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleConfirmDelete(confirmUnlink: boolean) {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const qs = confirmUnlink ? "?confirmUnlink=true" : "";
      const res = await fetch(
        `/api/management/products/${deleteTarget.id}${qs}`,
        { method: "DELETE" }
      );
      const body = await res.json();
      if (res.status === 409 && body?.error?.code === "PRODUCT_LINKED_TO_LISTINGS") {
        setDeleteNeedsUnlinkConfirm(true);
        setDeleteWarningText(body.error.message);
        return;
      }
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: body?.error?.message ?? "Não foi possível excluir o produto.",
        });
        setDeleteTarget(null);
        return;
      }

      setFeedback({
        type: "success",
        text: `Produto "${deleteTarget.internalSku}" excluído com sucesso.`,
      });
      setDeleteTarget(null);
      setDeleteNeedsUnlinkConfirm(false);
      setDeleteWarningText(null);
      await fetchProducts({ page: data.page });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao excluir produto.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  function handleSaved(product: PublicInternalProductDto, isEdit: boolean) {
    setShowFormModal(false);
    setEditingProduct(null);
    setFeedback({
      type: "success",
      text: isEdit
        ? `Produto "${product.internalSku}" atualizado.`
        : `Produto "${product.internalSku}" cadastrado.`,
    });
    void fetchProducts({ page: isEdit ? data.page : 1 });
  }

  function handleImported(result: SpreadsheetImportConfirmResult) {
    setShowImportModal(false);
    setFeedback({
      type: "success",
      text: `Importação concluída: ${result.createdCount} criado(s), ${result.updatedCount} atualizado(s), ${result.skippedCount} ignorado(s).`,
    });
    void fetchProducts({ page: 1 });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Gerenciamento · Etapa 1
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Produtos Internos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cadastre seus produtos com custos e características padrão, sem vínculo com marketplaces nesta etapa.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="rounded-xl border border-emerald-600 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            + Importar por planilha
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setShowFormModal(true);
            }}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            + Novo Produto
          </button>
        </div>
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
            void fetchProducts({ page: 1 });
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-1 gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por SKU Interno ou título..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none sm:max-w-md"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Buscar
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-600">
            <label htmlFor="products-page-size">Exibir:</label>
            <select
              id="products-page-size"
              value={pageSize}
              onChange={(e) => {
                const nextSize = Number(e.target.value) as 10 | 25 | 50;
                setPageSize(nextSize);
                void fetchProducts({ page: 1, pageSize: nextSize });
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
              Nenhum produto interno encontrado
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Adicione seu primeiro produto manualmente ou importe uma planilha de custos para depois montar seus Anúncios.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setShowFormModal(true);
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                + Novo Produto
              </button>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                + Importar por planilha
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-3">SKU Interno</th>
                    <th className="py-3 pr-3">Imagem</th>
                    <th className="py-3 pr-3">Título</th>
                    <th className="py-3 pr-3">Preço de Custo</th>
                    <th className="py-3 pr-3">Custo Extra</th>
                    <th className="py-3 pr-3">Características</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900">
                        {item.internalSku}
                      </td>
                      <td className="py-3 pr-3">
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
                            Sem foto
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{item.title}</p>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                          {item.variants.length > 0 && (
                            <span className="font-medium text-emerald-700">
                              {item.variants.length} variação(ões)
                            </span>
                          )}
                          {item.linkedListingsCount > 0 && (
                            <span>Em {item.linkedListingsCount} anúncio(s)</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-800">
                        {formatBrl(item.costPrice)}
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {formatBrl(item.extraCost)}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">
                        {summarizeSpecs(item)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(item);
                              setShowFormModal(true);
                            }}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(item);
                              setDeleteNeedsUnlinkConfirm(
                                item.linkedListingsCount > 0
                              );
                              setDeleteWarningText(
                                item.linkedListingsCount > 0
                                  ? `Este produto está vinculado a ${item.linkedListingsCount} anúncio(s). Ao confirmar, ele será desvinculado e removido da lista ativa.`
                                  : null
                              );
                            }}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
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

            {/* Mobile cards */}
            <div className="mt-4 space-y-3 md:hidden">
              {data.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-[10px] text-slate-400">
                        Foto
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-semibold text-emerald-700">
                        {item.internalSku}
                      </p>
                      <p className="truncate font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {summarizeSpecs(item)}
                        {item.variants.length > 0
                          ? ` · ${item.variants.length} variação(ões)`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <span className="text-slate-500">Custo: </span>
                      <strong className="text-slate-900">
                        {formatBrl(item.costPrice)}
                      </strong>
                      {item.extraCost > 0 && (
                        <span className="text-slate-500">
                          {" "}
                          (+ {formatBrl(item.extraCost)})
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(item);
                          setShowFormModal(true);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(item);
                          setDeleteNeedsUnlinkConfirm(
                            item.linkedListingsCount > 0
                          );
                          setDeleteWarningText(
                            item.linkedListingsCount > 0
                              ? `Este produto está vinculado a ${item.linkedListingsCount} anúncio(s). Ao confirmar, ele será desvinculado e removido.`
                              : null
                          );
                        }}
                        className="rounded-lg border border-red-200 px-2.5 py-1 font-medium text-red-700"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:flex-row">
              <span>
                Mostrando {data.items.length} de {data.total} produto(s) · Página{" "}
                {data.page} de {data.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1 || isLoading}
                  onClick={() => void fetchProducts({ page: data.page - 1 })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages || isLoading}
                  onClick={() => void fetchProducts({ page: data.page + 1 })}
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
        <ProductFormModal
          product={editingProduct}
          onClose={() => {
            setShowFormModal(false);
            setEditingProduct(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {showImportModal && (
        <ProductImportModal
          onClose={() => setShowImportModal(false)}
          onImported={handleImported}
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
              Excluir produto {deleteTarget.internalSku}?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {deleteWarningText ??
                "O produto será removido da sua listagem ativa, preservando snapshots históricos de vendas."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteNeedsUnlinkConfirm(false);
                  setDeleteWarningText(null);
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() =>
                  void handleConfirmDelete(deleteNeedsUnlinkConfirm)
                }
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting
                  ? "Excluindo..."
                  : deleteNeedsUnlinkConfirm
                  ? "Desvincular e excluir"
                  : "Confirmar exclusão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
