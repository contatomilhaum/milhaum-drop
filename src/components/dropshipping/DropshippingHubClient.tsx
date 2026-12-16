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
  initialTab?: "CATALOG" | "MY_LISTINGS";
  initialCatalog: CatalogPaginatedResult<PublicSupplierProductDto>;
  initialMyListings: MyListingsPaginatedResult;
}

export function DropshippingHubClient({
  initialTab = "MY_LISTINGS",
  initialCatalog,
  initialMyListings,
}: DropshippingHubClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"CATALOG" | "MY_LISTINGS">(
    initialMyListings.totalAllSaved === 0 && initialTab === "MY_LISTINGS"
      ? "MY_LISTINGS"
      : initialTab
  );

  const [catalogData, setCatalogData] = useState(initialCatalog);
  const [myListingsData, setMyListingsData] = useState(initialMyListings);

  const [catalogQuery, setCatalogQuery] = useState("");
  const [myListingsQuery, setMyListingsQuery] = useState("");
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

  async function fetchMyListings(params: { q?: string; page?: number }) {
    const q = params.q ?? myListingsQuery;
    const page = params.page ?? myListingsData.page;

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
          text: "Não foi possível carregar seus itens em Meus Anúncios.",
        });
        return;
      }
      const next = (await res.json()) as MyListingsPaginatedResult;
      setMyListingsData(next);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao consultar Meus Anúncios.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleToggleCatalogSave(product: PublicSupplierProductDto) {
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
            "Não foi possível atualizar sua lista Meus Anúncios.",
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
          ? `"${product.title}" removido de Meus Anúncios.`
          : `"${product.title}" adicionado em Meus Anúncios.`,
      });

      // Atualiza Meus Anúncios em segundo plano para manter contagem sincronizada
      const myRes = await fetch(
        `/api/dropshipping/my-listings?${new URLSearchParams({
          q: myListingsQuery,
          page: String(myListingsData.page),
          pageSize: "10",
        }).toString()}`
      );
      if (myRes.ok) {
        const nextMy = (await myRes.json()) as MyListingsPaginatedResult;
        setMyListingsData(nextMy);
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Falha de comunicação ao atualizar Meus Anúncios.",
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
            errPayload?.message ?? "Não foi possível remover o item selecionado.",
        });
        return;
      }

      const removedTitle = removeTarget.title;
      const removedId = removeTarget.id;
      setRemoveTarget(null);

      // Se era o último item da página N > 1, o backend e o cliente ajustam para N - 1 (RF-04)
      const targetPage =
        myListingsData.items.length === 1 && myListingsData.page > 1
          ? myListingsData.page - 1
          : myListingsData.page;

      setCatalogData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === removedId
            ? { ...item, isSavedInMyListings: false }
            : item
        ),
      }));

      await fetchMyListings({ page: targetPage });
      setFeedback({
        type: "success",
        text: `"${removedTitle}" foi removido de Meus Anúncios.`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de rede ao remover o item de Meus Anúncios.",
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
    activeTab === "CATALOG" ? catalogQuery : myListingsQuery;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Dropshipping
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Catálogo de Fabricantes &amp; Meus Anúncios
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Escolha produtos dos fabricantes sem imobilizar estoque, confira
            variações em tempo real e clique em <strong>Criar Anúncio</strong>{" "}
            para montar seu anúncio. Pedidos aos fabricantes são registrados
            posteriormente em <strong>Vendas &gt; Meus Pedidos</strong>.
          </p>
        </div>
      </header>

      {/* Abas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("MY_LISTINGS");
            setFeedback(null);
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "MY_LISTINGS"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          Meus Anúncios ({myListingsData.totalAllSaved})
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
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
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
            void fetchMyListings({ q: myListingsQuery, page: 1 });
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
              setMyListingsQuery(e.target.value);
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
                setMyListingsQuery("");
                void fetchMyListings({ q: "", page: 1 });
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
      {activeTab === "MY_LISTINGS" ? (
        myListingsData.totalAllSaved === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Você ainda não possui anúncios na sua lista.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Explore os produtos dos fabricantes parceiros e salve seus
              preferidos para criar anúncios rapidamente.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("CATALOG")}
              className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Explorar Catálogo de Fabricantes
            </button>
          </div>
        ) : myListingsData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Nenhum anúncio encontrado com essa busca.
            </p>
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => {
                setMyListingsQuery("");
                void fetchMyListings({ q: "", page: 1 });
              }}
              className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Limpar busca
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myListingsData.items.map((product) => (
                <SupplierProductCard
                  key={product.id}
                  product={product}
                  mode="MY_LISTINGS"
                  isBusy={
                    isRemoving ||
                    isLoading ||
                    busyProductId === product.id
                  }
                  onRequestRemove={(item) => setRemoveTarget(item)}
                  onCreateAd={handleCreateAd}
                />
              ))}
            </div>

            {myListingsData.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <span className="text-slate-600">
                  Página <strong>{myListingsData.page}</strong> de{" "}
                  <strong>{myListingsData.totalPages}</strong> (
                  {myListingsData.total} itens)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={anyBusy || myListingsData.page <= 1}
                    onClick={() =>
                      void fetchMyListings({ page: myListingsData.page - 1 })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={
                      anyBusy ||
                      myListingsData.page >= myListingsData.totalPages
                    }
                    onClick={() =>
                      void fetchMyListings({ page: myListingsData.page + 1 })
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
                onToggleSave={handleToggleCatalogSave}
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
