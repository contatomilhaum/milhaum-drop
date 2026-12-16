"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  CatalogPaginatedResult,
  MyListingsPaginatedResult,
  PublicSupplierProductDto,
} from "@/modules/dropshipping/types";
import { RemoverAnuncioModal } from "./RemoverAnuncioModal";
import { SupplierProductCard } from "./SupplierProductCard";

interface DropshippingHubClientProps {
  initialTab?: "CATALOG" | "MY_FAVORITES";
  initialCatalog: CatalogPaginatedResult<PublicSupplierProductDto>;
  initialMyListings: MyListingsPaginatedResult;
}

export function DropshippingHubClient({
  initialTab = "MY_FAVORITES",
  initialCatalog,
  initialMyListings,
}: DropshippingHubClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"CATALOG" | "MY_FAVORITES">(
    initialTab
  );

  const [catalogData, setCatalogData] = useState(initialCatalog);
  const [myFavoritesData, setMyFavoritesData] = useState(initialMyListings);

  const [catalogQuery, setCatalogQuery] = useState("");
  const [myFavoritesQuery, setMyFavoritesQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] =
    useState<PublicSupplierProductDto | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const anyBusy = isLoading || busyProductId !== null || isRemoving;

  async function fetchCatalog(params: {
    q?: string;
    page?: number;
    pageSize?: 10 | 25 | 50;
  }) {
    const q = params.q ?? catalogQuery;
    const page = params.page ?? catalogData.page;
    const pageSize = params.pageSize ?? (catalogData.pageSize as 10 | 25 | 50);

    setIsLoading(true);
    setFeedback(null);
    try {
      const qs = new URLSearchParams({
        q,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/dropshipping/catalog?${qs.toString()}`);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: "Não foi possível carregar o Catálogo de Fabricantes.",
        });
        return;
      }
      const next =
        (await res.json()) as CatalogPaginatedResult<PublicSupplierProductDto>;
      setCatalogData(next);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar o Catálogo de Fabricantes.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchMyFavorites(params: { q?: string; page?: number }) {
    const q = params.q ?? myFavoritesQuery;
    const page = params.page ?? myFavoritesData.page;

    setIsLoading(true);
    setFeedback(null);
    try {
      const qs = new URLSearchParams({
        q,
        page: String(page),
        pageSize: "10",
      });
      const res = await fetch(`/api/dropshipping/my-listings?${qs.toString()}`);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: "Não foi possível carregar seus itens em Meus Favoritos.",
        });
        return;
      }
      const next = (await res.json()) as MyListingsPaginatedResult;
      setMyFavoritesData(next);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar Meus Favoritos.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleToggleCatalogFavorite(product: PublicSupplierProductDto) {
    if (anyBusy) return;
    setBusyProductId(product.id);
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
            "Não foi possível atualizar sua lista Meus Favoritos.",
        });
        return;
      }

      setCatalogData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === product.id
            ? { ...item, isSavedInMyListings: !wasSaved }
            : item
        ),
      }));

      setFeedback({
        type: "success",
        text: wasSaved
          ? `"${product.title}" removido de Meus Favoritos.`
          : `"${product.title}" adicionado a Meus Favoritos.`,
      });

      const myRes = await fetch(
        `/api/dropshipping/my-listings?${new URLSearchParams({
          q: myFavoritesQuery,
          page: String(myFavoritesData.page),
          pageSize: "10",
        }).toString()}`
      );
      if (myRes.ok) {
        const nextMy = (await myRes.json()) as MyListingsPaginatedResult;
        setMyFavoritesData(nextMy);
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Falha de comunicação ao atualizar Meus Favoritos.",
      });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleConfirmRemove() {
    if (!removeTarget || isRemoving) return;
    setIsRemoving(true);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/dropshipping/my-listings/${removeTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setFeedback({
          type: "error",
          text:
            errPayload?.message ??
            "Não foi possível remover o item selecionado.",
        });
        return;
      }

      const removedTitle = removeTarget.title;
      const removedId = removeTarget.id;
      setRemoveTarget(null);

      const targetPage =
        myFavoritesData.items.length === 1 && myFavoritesData.page > 1
          ? myFavoritesData.page - 1
          : myFavoritesData.page;

      setCatalogData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === removedId
            ? { ...item, isSavedInMyListings: false }
            : item
        ),
      }));

      await fetchMyFavorites({ page: targetPage });
      setFeedback({
        type: "success",
        text: `"${removedTitle}" foi removido de Meus Favoritos.`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao remover o item de Meus Favoritos.",
      });
    } finally {
      setIsRemoving(false);
    }
  }

  function handleCreateAd(product: PublicSupplierProductDto) {
    if (anyBusy) return;
    setBusyProductId(product.id);
    router.push(
      `/gerenciamento/anuncios?dropshippingProductId=${encodeURIComponent(
        product.id
      )}`
    );
  }

  const currentSearchValue =
    activeTab === "CATALOG" ? catalogQuery : myFavoritesQuery;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Dropshipping
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Catálogo de Fabricantes &amp; Meus Favoritos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Favorite produtos dos fabricantes sem imobilizar estoque, confira
            variações em tempo real e clique em{" "}
            <strong>Adicionar aos anúncios</strong> para criar seu anúncio em{" "}
            <strong>Gerenciamento &gt; Anúncios</strong>. Pedidos aos
            fabricantes são registrados posteriormente em{" "}
            <strong>Vendas &gt; Meus Pedidos</strong>.
          </p>
        </div>
      </header>

      {/* Abas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("MY_FAVORITES");
            setFeedback(null);
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "MY_FAVORITES"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Meus Favoritos ({myFavoritesData.totalAllSaved})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("CATALOG");
            setFeedback(null);
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "CATALOG"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Catálogo de Fabricantes ({catalogData.total})
        </button>
      </div>

      {/* Barra de busca */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (anyBusy) return;
          if (activeTab === "CATALOG") {
            void fetchCatalog({ q: catalogQuery, page: 1 });
          } else {
            void fetchMyFavorites({ q: myFavoritesQuery, page: 1 });
          }
        }}
        className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
      >
        <input
          type="search"
          value={currentSearchValue}
          onChange={(e) => {
            if (activeTab === "CATALOG") {
              setCatalogQuery(e.target.value);
            } else {
              setMyFavoritesQuery(e.target.value);
            }
          }}
          placeholder="Buscar por nome do produto, fabricante ou SKU..."
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={anyBusy}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Aguarde..." : "Buscar"}
          </button>
          <button
            type="button"
            disabled={anyBusy || !currentSearchValue}
            onClick={() => {
              if (activeTab === "CATALOG") {
                setCatalogQuery("");
                void fetchCatalog({ q: "", page: 1 });
              } else {
                setMyFavoritesQuery("");
                void fetchMyFavorites({ q: "", page: 1 });
              }
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Limpar
          </button>
        </div>
      </form>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Conteúdo da aba ativa */}
      {activeTab === "MY_FAVORITES" ? (
        myFavoritesData.totalAllSaved === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Você ainda não possui produtos em Meus Favoritos.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Explore os produtos dos fabricantes parceiros e clique no ícone de
              coração para favoritar seus preferidos.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("CATALOG")}
              className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Explorar Catálogo de Fabricantes
            </button>
          </div>
        ) : myFavoritesData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Nenhum favorito encontrado com essa busca.
            </p>
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => {
                setMyFavoritesQuery("");
                void fetchMyFavorites({ q: "", page: 1 });
              }}
              className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Limpar busca
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myFavoritesData.items.map((product) => (
                <SupplierProductCard
                  key={product.id}
                  product={product}
                  mode="MY_FAVORITES"
                  isBusy={
                    isRemoving ||
                    isLoading ||
                    busyProductId === product.id
                  }
                  onToggleFavorite={(item) => setRemoveTarget(item)}
                  onCreateAd={handleCreateAd}
                />
              ))}
            </div>

            {myFavoritesData.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <span className="text-slate-600">
                  Página <strong>{myFavoritesData.page}</strong> de{" "}
                  <strong>{myFavoritesData.totalPages}</strong> (
                  {myFavoritesData.total} itens)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={anyBusy || myFavoritesData.page <= 1}
                    onClick={() =>
                      void fetchMyFavorites({ page: myFavoritesData.page - 1 })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={
                      anyBusy ||
                      myFavoritesData.page >= myFavoritesData.totalPages
                    }
                    onClick={() =>
                      void fetchMyFavorites({ page: myFavoritesData.page + 1 })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      ) : catalogData.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-base font-semibold text-slate-900">
            Nenhum produto encontrado no Catálogo de Fabricantes.
          </p>
          {catalogQuery && (
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => {
                setCatalogQuery("");
                void fetchCatalog({ q: "", page: 1 });
              }}
              className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Limpar filtro
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {catalogData.items.map((product) => (
              <SupplierProductCard
                key={product.id}
                product={product}
                mode="CATALOG"
                isBusy={isLoading || busyProductId === product.id}
                onToggleFavorite={handleToggleCatalogFavorite}
                onCreateAd={handleCreateAd}
              />
            ))}
          </div>

          {catalogData.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <span className="text-slate-600">
                Página <strong>{catalogData.page}</strong> de{" "}
                <strong>{catalogData.totalPages}</strong> ({catalogData.total}{" "}
                produtos)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={anyBusy || catalogData.page <= 1}
                  onClick={() =>
                    void fetchCatalog({ page: catalogData.page - 1 })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={
                    anyBusy || catalogData.page >= catalogData.totalPages
                  }
                  onClick={() =>
                    void fetchCatalog({ page: catalogData.page + 1 })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {removeTarget && (
        <RemoverAnuncioModal
          product={removeTarget}
          isRemoving={isRemoving}
          onCancel={() => {
            if (!isRemoving) setRemoveTarget(null);
          }}
          onConfirm={handleConfirmRemove}
        />
      )}
    </div>
  );
}
