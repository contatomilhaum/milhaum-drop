"use client";

import { useEffect, useState } from "react";
import type { SalesTaxSettingsDto } from "@/modules/sales/types";

interface TaxSettingsModalProps {
  onClose: () => void;
  onSaved: (settings: SalesTaxSettingsDto) => void;
}

export function TaxSettingsModal({ onClose, onSaved }: TaxSettingsModalProps) {
  const [loading, setLoading] = useState(true);
  const [defaultRate, setDefaultRate] = useState("0");
  const [overrides, setOverrides] = useState<
    Array<{
      connectionId: string;
      marketplace: string;
      label: string;
      value: string;
    }>
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/sales/tax-settings");
        if (!res.ok) return;
        const data = (await res.json()) as SalesTaxSettingsDto;
        if (!active) return;
        setDefaultRate(String(data.defaultTaxRatePct).replace(".", ","));
        setOverrides(
          data.connectionOverrides.map((o) => ({
            connectionId: o.connectionId,
            marketplace: o.marketplace,
            label: o.label,
            value:
              o.taxRatePct === null
                ? ""
                : String(o.taxRatePct).replace(".", ","),
          }))
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setErrorMessage(null);

    const parsedDefault = Number(defaultRate.replace(",", "."));
    if (
      !Number.isFinite(parsedDefault) ||
      parsedDefault < 0 ||
      parsedDefault > 100
    ) {
      setErrorMessage("A alíquota padrão deve estar entre 0% e 100%.");
      return;
    }

    const mappedOverrides: Array<{
      connectionId: string;
      taxRatePct: number | null;
    }> = [];
    for (const o of overrides) {
      const trimmed = o.value.trim();
      if (!trimmed) {
        mappedOverrides.push({
          connectionId: o.connectionId,
          taxRatePct: null,
        });
      } else {
        const val = Number(trimmed.replace(",", "."));
        if (!Number.isFinite(val) || val < 0 || val > 100) {
          setErrorMessage(
            `Alíquota inválida na conta "${o.label}" (use 0% a 100%).`
          );
          return;
        }
        mappedOverrides.push({
          connectionId: o.connectionId,
          taxRatePct: val,
        });
      }
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/sales/tax-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultTaxRatePct: parsedDefault,
          connectionOverrides: mappedOverrides,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível salvar as alíquotas."
        );
        return;
      }
      onSaved(body as SalesTaxSettingsDto);
    } catch {
      setErrorMessage("Erro de rede ao salvar alíquotas.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tax-settings-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="tax-settings-title"
              className="text-lg font-semibold text-slate-900"
            >
              Alíquota padrão de imposto (%)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Aplicada automaticamente em novos pedidos e vendas manuais.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Carregando...</p>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Padrão global do usuário (%) — usado em vendas manuais e fallback
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            {overrides.length > 0 ? (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Sobrescrita por conta conectada (opcional)
                </p>
                {overrides.map((item, idx) => (
                  <div
                    key={item.connectionId}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="truncate text-xs text-slate-700">
                      {item.label} ({item.marketplace})
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Usar padrão"
                      value={item.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOverrides((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, value: val } : row
                          )
                        );
                      }}
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right text-xs text-slate-900"
                    />
                  </div>
                ))}
              </div>
            ) : null}

            {errorMessage ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMessage}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {isSaving ? "Salvando..." : "Salvar alíquotas"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
