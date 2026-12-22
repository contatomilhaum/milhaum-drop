"use client";

import { useState } from "react";
import type { AdminSupplierPixDto } from "@/modules/admin/dropshipping.types";

interface AdminSuppliersTabProps {
  suppliers: AdminSupplierPixDto[];
  onRefresh: () => void;
}

export function AdminSuppliersTab({
  suppliers,
  onRefresh,
}: AdminSuppliersTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState("");
  const [pixKey, setPixKey] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [logisticAddress, setLogisticAddress] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setBrandName("");
    setPixKey("");
    setMerchantName("");
    setLogisticAddress("");
    setActive(true);
  }

  function startEdit(s: AdminSupplierPixDto) {
    setEditingId(s.id);
    setBrandName(s.brandName);
    setPixKey(s.pixKey);
    setMerchantName(s.merchantName);
    setLogisticAddress(s.logisticAddress ?? "");
    setActive(s.active);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const url = editingId
        ? `/api/admin/dropshipping/suppliers/${editingId}`
        : "/api/admin/dropshipping/suppliers";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: brandName.trim(),
          pixKey: pixKey.trim(),
          merchantName: merchantName.trim(),
          logisticAddress: logisticAddress.trim() || null,
          active,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao salvar fornecedor.");
      }
      setSuccessMsg(
        editingId
          ? "Fornecedor atualizado com sucesso."
          : "Fornecedor cadastrado com sucesso."
      );
      resetForm();
      onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar fornecedor."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(s: AdminSupplierPixDto) {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/dropshipping/suppliers/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !s.active }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao alterar status.");
      }
      onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao alterar status."
      );
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? "Editar fornecedor" : "Cadastrar fornecedor"}
            </h2>
            <p className="text-xs text-slate-600">
              As chaves PIX cadastradas aqui são usadas automaticamente no
              despacho de pedidos ao fabricante.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancelar edição
            </button>
          ) : null}
        </div>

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

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nome do fornecedor / marca *
            </label>
            <input
              required
              maxLength={120}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Ex.: TermoSul"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Chave PIX *
            </label>
            <input
              required
              maxLength={140}
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder="E-mail, CNPJ, telefone ou chave aleatória"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nome do recebedor *
            </label>
            <input
              required
              maxLength={60}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="Ex.: TERMOSUL FABRICA"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Endereço logístico
            </label>
            <input
              maxLength={300}
              value={logisticAddress}
              onChange={(e) => setLogisticAddress(e.target.value)}
              placeholder="Rua, número, bairro, cidade/UF, CEP..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Fornecedor ativo
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving
              ? "Salvando..."
              : editingId
              ? "Atualizar fornecedor"
              : "Salvar fornecedor"}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {suppliers.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            Nenhum fornecedor cadastrado ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fornecedor / Marca</th>
                  <th className="px-4 py-3">Chave PIX</th>
                  <th className="px-4 py-3">Recebedor / Endereço logístico</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {s.brandName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {s.brandKey}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">
                      {s.pixKey}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{s.merchantName}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.logisticAddress || "Endereço logístico não informado"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(s)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggle(s)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {s.active ? "Inativar" : "Ativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
