"use client";

import { useEffect, useState } from "react";
import type {
  AdminUserDetailDto,
  AdminUserPiiRevealDto,
} from "@/modules/admin/types";
import type { AccessTier, UserRole } from "@/modules/auth/types";

interface AdminUserDetailDrawerProps {
  userId: string;
  currentAdminId: string;
  onClose: () => void;
  onUpdated: () => void;
}

function formatDateTimePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatCpf(cpf: string | null): string {
  if (!cpf) return "Não informado";
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

function formatPhone(phone: string | null): string {
  if (!phone) return "Não informado";
  const d = phone.replace(/\D/g, "");
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return phone;
}

function formatBirthDate(iso: string | null): string {
  if (!iso) return "Não informado";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function AdminUserDetailDrawer({
  userId,
  currentAdminId,
  onClose,
  onUpdated,
}: AdminUserDetailDrawerProps) {
  const [detail, setDetail] = useState<AdminUserDetailDto | null>(null);
  const [revealedPii, setRevealedPii] = useState<AdminUserPiiRevealDto | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [revealing, setRevealing] = useState(false);
  const [savingTier, setSavingTier] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [confirmRoleChange, setConfirmRoleChange] = useState(false);
  const [nextTier, setNextTier] = useState<AccessTier>("DEMO");
  const [tierReason, setTierReason] = useState("");
  const [nextRole, setNextRole] = useState<UserRole>("USER");
  const [roleReason, setRoleReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      setRevealedPii(null);
      setConfirmRoleChange(false);
      try {
        const res = await fetch(`/api/admin/users/${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Erro ao carregar usuário.");
        }
        if (!active) return;
        const dto = json as AdminUserDetailDto;
        setDetail(dto);
        setNextTier(dto.accessTier);
        setNextRole(dto.role);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao carregar usuário."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleRevealPii() {
    if (revealing) return;
    setRevealing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/reveal-pii`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Não foi possível revelar dados.");
      }
      setRevealedPii(json as AdminUserPiiRevealDto);
      setSuccessMsg("Dados pessoais revelados e acesso registrado em auditoria.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível revelar dados."
      );
    } finally {
      setRevealing(false);
    }
  }

  async function handleSaveTier(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || savingTier) return;
    setSavingTier(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/access-tier`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessTier: nextTier,
          reason: tierReason.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erro ao atualizar nível de assinatura."
        );
      }
      setDetail({ ...detail, accessTier: json.accessTier, updatedAt: json.updatedAt });
      setTierReason("");
      setSuccessMsg(
        json.changed
          ? `Nível alterado de ${json.previousAccessTier} para ${json.accessTier}.`
          : "O usuário já estava nesse nível de assinatura."
      );
      onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao atualizar nível de assinatura."
      );
    } finally {
      setSavingTier(false);
    }
  }

  async function handleConfirmRoleSave() {
    if (!detail || savingRole) return;
    setSavingRole(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: nextRole,
          reason: roleReason.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erro ao atualizar papel.");
      }
      setDetail({ ...detail, role: json.role, updatedAt: json.updatedAt });
      setRoleReason("");
      setConfirmRoleChange(false);
      setSuccessMsg(
        json.changed
          ? `Papel alterado de ${json.previousRole} para ${json.role}.`
          : "O usuário já possuía esse papel."
      );
      onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao atualizar papel."
      );
    } finally {
      setSavingRole(false);
    }
  }

  const isSelf = detail?.id === currentAdminId;
  const selfDemotionAttempt = isSelf && nextRole === "USER" && detail?.role === "ADMIN";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-label="Detalhes do usuário"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Detalhes do usuário
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-slate-500">Carregando dados...</p>
          ) : !detail ? (
            <p className="text-sm text-red-600">
              {errorMsg ?? "Usuário não encontrado."}
            </p>
          ) : (
            <>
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

              <section className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      {detail.name}
                    </p>
                    <p className="text-xs text-slate-500">{detail.email}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        detail.accessTier === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {detail.accessTier}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        detail.role === "ADMIN"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {detail.role}
                    </span>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <dt className="text-slate-400">Cadastro</dt>
                    <dd className="font-medium text-slate-800">
                      {formatDateTimePtBr(detail.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Atualizado em</dt>
                    <dd className="font-medium text-slate-800">
                      {formatDateTimePtBr(detail.updatedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Autenticação</dt>
                    <dd className="font-medium text-slate-800">
                      {[
                        detail.hasPassword ? "Senha" : null,
                        detail.hasGoogle ? "Google" : null,
                      ]
                        .filter(Boolean)
                        .join(" + ") || "Não definido"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Perfil</dt>
                    <dd className="font-medium text-slate-800">
                      {detail.profileCompleted ? "Completo" : "Incompleto"} (
                      {detail.temCpf ? "com CPF" : "sem CPF"})
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-lg font-bold text-slate-900">
                      {detail.counts.marketplaceConnections}
                    </p>
                    <p className="text-[11px] text-slate-500">Lojas</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-lg font-bold text-slate-900">
                      {detail.counts.catalogListings}
                    </p>
                    <p className="text-[11px] text-slate-500">Anúncios</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-lg font-bold text-slate-900">
                      {detail.counts.supplierOrders}
                    </p>
                    <p className="text-[11px] text-slate-500">Pedidos fab.</p>
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Dados pessoais (PII)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Mascarados por padrão. Revelação registrada em auditoria.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRevealPii}
                    disabled={revealing}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                  >
                    {revealing
                      ? "Revelando..."
                      : revealedPii
                      ? "Revelar novamente"
                      : "Revelar dados"}
                  </button>
                </div>

                <dl className="grid gap-2 text-xs">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                    <dt className="text-slate-500">CPF</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {revealedPii
                        ? formatCpf(revealedPii.cpf)
                        : detail.piiMasked.cpf ?? "Não informado"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                    <dt className="text-slate-500">Telefone</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {revealedPii
                        ? formatPhone(revealedPii.phone)
                        : detail.piiMasked.phone ?? "Não informado"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                    <dt className="text-slate-500">Nascimento</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {revealedPii
                        ? formatBirthDate(revealedPii.birthDate)
                        : detail.piiMasked.birthDate ?? "Não informado"}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-slate-500">Endereço</dt>
                    <dd className="font-medium text-slate-900">
                      {revealedPii
                        ? revealedPii.address.street
                          ? `${revealedPii.address.street}, ${
                              revealedPii.address.number ?? "s/n"
                            }${
                              revealedPii.address.complement
                                ? ` - ${revealedPii.address.complement}`
                                : ""
                            }, ${revealedPii.address.neighborhood ?? ""} — ${
                              revealedPii.address.city ?? ""
                            }/${revealedPii.address.state ?? ""} (CEP ${
                              revealedPii.address.zip ?? ""
                            })`
                          : "Não informado"
                        : detail.piiMasked.address ?? "Não informado"}
                    </dd>
                  </div>
                </dl>
              </section>

              <form
                onSubmit={handleSaveTier}
                className="space-y-3 rounded-xl border border-slate-200 p-4"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Nível de assinatura (accessTier)
                </h3>
                <select
                  aria-label="Nível de assinatura"
                  value={nextTier}
                  onChange={(e) => setNextTier(e.target.value as AccessTier)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="DEMO">DEMO (Modo demonstração)</option>
                  <option value="ACTIVE">ACTIVE (Assinatura ativa)</option>
                </select>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={tierReason}
                  onChange={(e) => setTierReason(e.target.value)}
                  placeholder="Justificativa opcional (até 300 caracteres)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingTier}
                  className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingTier ? "Salvando..." : "Salvar nível de assinatura"}
                </button>
              </form>

              <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Papel de acesso (role)
                </h3>
                <select
                  aria-label="Papel do usuário"
                  value={nextRole}
                  onChange={(e) => {
                    setNextRole(e.target.value as UserRole);
                    setConfirmRoleChange(false);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="USER">USER (Vendedor padrão)</option>
                  <option value="ADMIN">ADMIN (Administrador)</option>
                </select>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={roleReason}
                  onChange={(e) => setRoleReason(e.target.value)}
                  placeholder="Justificativa opcional (até 300 caracteres)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />

                {selfDemotionAttempt ? (
                  <p className="text-xs text-amber-700">
                    Você não pode remover o próprio papel de administrador.
                  </p>
                ) : null}

                {!confirmRoleChange ? (
                  <button
                    type="button"
                    disabled={savingRole || selfDemotionAttempt}
                    onClick={() => setConfirmRoleChange(true)}
                    className="w-full rounded-lg border border-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Alterar papel
                  </button>
                ) : (
                  <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs text-amber-900">
                      Confirma alterar o papel de <strong>{detail.email}</strong>{" "}
                      para <strong>{nextRole}</strong>?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={savingRole}
                        onClick={handleConfirmRoleSave}
                        className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {savingRole ? "Confirmando..." : "Confirmar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRoleChange(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
