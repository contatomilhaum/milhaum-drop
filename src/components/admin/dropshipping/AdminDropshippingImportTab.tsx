"use client";

import { useState } from "react";
import type { DropshippingImportPreviewResult } from "@/modules/admin/dropshipping.types";

interface AdminDropshippingImportTabProps {
  onImported: () => void;
}

export function AdminDropshippingImportTab({
  onImported,
}: AdminDropshippingImportTabProps) {
  const [preview, setPreview] =
    useState<DropshippingImportPreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleFileChange(file: File | null) {
    if (!file) return;
    setLoadingPreview(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPreview(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/dropshipping/import/preview", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Falha ao ler planilha.");
      }
      setPreview(json as DropshippingImportPreviewResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Falha ao ler planilha."
      );
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleConfirm() {
    if (!preview || preview.parsedProducts.length === 0 || confirming) return;
    setConfirming(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/dropshipping/import/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parsedProducts: preview.parsedProducts }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao confirmar importação.");
      }
      setSuccessMsg(
        `Importação concluída: ${json.createdProducts} produto(s) criado(s), ${json.updatedProducts} atualizado(s), ${json.createdVariants} variação(ões) criada(s) e ${json.updatedVariants} atualizada(s).`
      );
      setPreview(null);
      onImported();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao confirmar importação."
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Importar produtos por planilha
          </h2>
          <p className="text-xs text-slate-600">
            Envie arquivos .xlsx ou .csv (até 5 MB) para criar ou atualizar
            produtos e variações em massa com pré-visualização segura.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/dropshipping/import/template?format=xlsx"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Baixar modelo .xlsx
          </a>
          <a
            href="/api/admin/dropshipping/import/template?format=csv"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Baixar modelo .csv
          </a>
        </div>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-slate-900">
        <span className="text-sm font-semibold text-slate-800">
          {loadingPreview
            ? "Analisando planilha..."
            : "Clique para selecionar planilha (.xlsx ou .csv)"}
        </span>
        <span className="mt-1 text-xs text-slate-500">
          Tamanho máximo: 5 MB
        </span>
        <input
          type="file"
          accept=".xlsx,.csv"
          className="hidden"
          disabled={loadingPreview}
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
        />
      </label>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {errorMsg}
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        >
          {successMsg}
        </div>
      ) : null}

      {preview ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-xs">
            <div className="flex flex-wrap gap-3">
              <span className="font-semibold text-emerald-700">
                Criar: {preview.summary.createCount}
              </span>
              <span className="font-semibold text-blue-700">
                Atualizar: {preview.summary.updateCount}
              </span>
              <span className="font-semibold text-red-700">
                Erros: {preview.summary.errorCount}
              </span>
            </div>
            <button
              type="button"
              disabled={preview.parsedProducts.length === 0 || confirming}
              onClick={handleConfirm}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {confirming
                ? "Importando..."
                : `Confirmar (${preview.parsedProducts.length} produto(s))`}
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2">Linha</th>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2">Ação</th>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Título</th>
                  <th className="px-3 py-2">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.map((r) => (
                  <tr key={`${r.rowNumber}-${r.sku}`}>
                    <td className="px-3 py-2">{r.rowNumber}</td>
                    <td className="px-3 py-2">
                      {r.kind === "PRODUCT" ? "Produto" : "Variação"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          r.action === "CREATE"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.action === "UPDATE"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {r.action}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono">{r.sku}</td>
                    <td className="px-3 py-2">{r.title}</td>
                    <td className="px-3 py-2 text-red-700">{r.error ?? "OK"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
