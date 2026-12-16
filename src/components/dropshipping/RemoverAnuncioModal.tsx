"use client";

import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";

interface RemoverAnuncioModalProps {
  product: PublicSupplierProductDto;
  isRemoving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RemoverAnuncioModal({
  product,
  isRemoving,
  onCancel,
  onConfirm,
}: RemoverAnuncioModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="remover-favorito-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2
          id="remover-favorito-title"
          className="text-base font-bold text-slate-900"
        >
          Remover de Meus Favoritos
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Deseja remover{" "}
          <strong className="text-slate-900">{product.title}</strong> (
          <span className="font-mono text-xs">{product.supplierSku}</span>) da
          sua lista pessoal <strong>Meus Favoritos</strong>?
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Anúncios que você já criou em Gerenciamento continuarão intactos, e
          você poderá favoritar este item novamente pelo Catálogo de
          Fabricantes quando quiser.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={isRemoving}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isRemoving}
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRemoving ? "Aguarde..." : "Confirmar remoção"}
          </button>
        </div>
      </div>
    </div>
  );
}
