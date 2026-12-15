"use client";

import { useState } from "react";
import type {
  DuplicateImportPolicy,
  SpreadsheetImportConfirmResult,
  SpreadsheetPreviewResult,
} from "@/modules/management/types";

interface ProductImportModalProps {
  onClose: () => void;
  onImported: (result: SpreadsheetImportConfirmResult) => void;
}

export function ProductImportModal({
  onClose,
  onImported,
}: ProductImportModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<SpreadsheetPreviewResult | null>(null);
  const [duplicatePolicy, setDuplicatePolicy] =
    useState<DuplicateImportPolicy>("UPSERT");
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handlePreview(file: File | null) {
    setSelectedFile(file);
    setPreview(null);
    setErrorMsg(null);
    if (!file || isLoadingPreview) return;

    setIsLoadingPreview(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/management/products/import/preview", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error?.message ?? "Não foi possível validar a planilha."
        );
        return;
      }
      setPreview(data as SpreadsheetPreviewResult);
    } catch {
      setErrorMsg("Erro de rede ao validar a planilha.");
    } finally {
      setIsLoadingPreview(false);
    }
  }

  async function handleConfirm() {
    if (!preview || preview.validRowsCount === 0 || isConfirming) return;
    setErrorMsg(null);
    setIsConfirming(true);
    try {
      const res = await fetch("/api/management/products/import/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duplicatePolicy,
          rows: preview.validRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error?.message ?? "Não foi possível concluir a importação."
        );
        return;
      }
      onImported(data as SpreadsheetImportConfirmResult);
    } catch {
      setErrorMsg("Falha de conexão ao importar os produtos.");
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Importar Produtos por Planilha
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Suporta arquivos <code>.xlsx</code> ou <code>.csv</code> de até 5 MB com validação linha a linha, incluindo variações por <code>sku_pai</code> e <code>variacao_atributos</code> (ex.: <code>Cor=Preto|Tamanho=M</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoadingPreview || isConfirming}
            className="rounded-lg px-2.5 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-medium">Baixar modelo oficial:</span>
            <a
              href="/api/management/products/import/template?format=xlsx"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-100"
            >
              Modelo .xlsx
            </a>
            <a
              href="/api/management/products/import/template?format=csv"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-100"
            >
              Modelo .csv
            </a>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Selecionar planilha (.xlsx ou .csv)
            </label>
            <input
              type="file"
              accept=".xlsx,.csv"
              disabled={isLoadingPreview || isConfirming}
              onChange={(e) => {
                void handlePreview(e.target.files?.[0] ?? null);
              }}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
            />
            {selectedFile && isLoadingPreview && (
              <p className="mt-2 text-xs text-slate-500">
                Validando linhas de {selectedFile.name}...
              </p>
            )}
          </div>

          {preview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Total lidas</p>
                  <p className="text-lg font-semibold text-slate-900">
                    {preview.totalRows}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-700">Novos SKUs</p>
                  <p className="text-lg font-semibold text-emerald-900">
                    {preview.newSkusCount}
                  </p>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                  <p className="text-xs text-sky-700">SKUs existentes</p>
                  <p className="text-lg font-semibold text-sky-900">
                    {preview.existingSkusCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs text-amber-800">Com erro</p>
                  <p className="text-lg font-semibold text-amber-900">
                    {preview.invalidRowsCount}
                  </p>
                </div>
              </div>

              {preview.errors.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-900">
                    Linhas com erro (não serão importadas):
                  </p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-amber-900">
                    {preview.errors.map((err) => (
                      <li key={`${err.rowNumber}-${err.internalSku ?? "none"}`}>
                        <strong>Linha {err.rowNumber}</strong>
                        {err.internalSku ? ` (${err.internalSku})` : ""}:{" "}
                        {err.errors.join("; ")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.existingSkusCount > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    Foram encontrados {preview.existingSkusCount} SKU(s) já cadastrados. Como deseja proceder?
                  </p>
                  <div className="mt-2.5 space-y-2 text-sm text-slate-700">
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        type="radio"
                        name="duplicatePolicy"
                        checked={duplicatePolicy === "UPSERT"}
                        onChange={() => setDuplicatePolicy("UPSERT")}
                        className="mt-1"
                      />
                      <span>
                        <strong>Atualizar produtos existentes</strong> (atualiza título, custos, imagem e características padrão)
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        type="radio"
                        name="duplicatePolicy"
                        checked={duplicatePolicy === "SKIP"}
                        onChange={() => setDuplicatePolicy("SKIP")}
                        className="mt-1"
                      />
                      <span>
                        <strong>Ignorar SKUs duplicados</strong> (importa somente os {preview.newSkusCount} novos SKUs)
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoadingPreview || isConfirming}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={
                !preview ||
                preview.validRowsCount === 0 ||
                isLoadingPreview ||
                isConfirming
              }
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isConfirming
                ? "Importando..."
                : `Confirmar importação (${preview?.validRowsCount ?? 0} válidas)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
