"use client";

import Link from "next/link";
import { useState } from "react";
import type { ProfileDetailDto } from "@/modules/auth/types";
import { CompletarPerfilModal } from "./CompletarPerfilModal";

interface DashboardHomeClientProps {
  initialProfile: ProfileDetailDto;
}

export function DashboardHomeClient({
  initialProfile,
}: DashboardHomeClientProps) {
  const [profile, setProfile] = useState(initialProfile);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    type: "warning" | "success";
    message: string;
  } | null>(null);

  function handleOperationalAction(actionLabel: string) {
    if (profile.accessTier === "DEMO") {
      setStatusNotice({
        type: "warning",
        message: `Modo demonstração ativo: assine um plano para liberar "${actionLabel}".`,
      });
      return;
    }

    setStatusNotice({
      type: "success",
      message: `Ação "${actionLabel}" autorizada pela sua assinatura ativa.`,
    });
  }

  async function handleDropshippingOrderGate() {
    const response = await fetch("/api/profile/completeness");
    if (!response.ok) return;
    const completeness = (await response.json()) as {
      profileCompleted: boolean;
      temCpf: boolean;
    };

    if (!completeness.profileCompleted || !completeness.temCpf) {
      setModalOpen(true);
      return;
    }

    handleOperationalAction("Enviar pedido ao fabricante");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {profile.accessTier === "DEMO" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            Você está navegando no milhaum em modo demonstração
          </p>
          <p className="mt-1 text-amber-800">
            Explore livremente o painel e complete seu cadastro. Para conectar
            lojas (Mercado Livre, Shopee, TikTok Shop), publicar anúncios ou
            operar pedidos reais, será necessário ativar uma assinatura.
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Olá, {profile.name}
          </h1>
          <p className="text-sm text-slate-600">
            Status cadastral:{" "}
            <span
              className={`font-semibold ${
                profile.profileCompleted
                  ? "text-emerald-700"
                  : "text-amber-700"
              }`}
            >
              {profile.profileCompleted
                ? "Perfil completo (pronto para dropshipping)"
                : "Perfil básico (CPF/endereço pendentes para dropshipping)"}
            </span>
          </p>
        </div>

        <Link
          href="/perfil"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Gerenciar meu perfil
        </Link>
      </div>

      {statusNotice ? (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            statusNotice.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {statusNotice.message}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">
            Conexões de Marketplaces
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Mercado Livre, Shopee e TikTok Shop conectados por conta.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/configuracoes/integracoes"
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Gerenciar integrações
            </Link>
            {profile.accessTier === "DEMO" ? (
              <button
                type="button"
                onClick={() =>
                  handleOperationalAction("Conectar loja de marketplace")
                }
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Testar trava DEMO
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">
            Catálogo Dropshipping
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Verificação cadastral obrigatória (`CompletarPerfil`) antes de
            enviar pedidos ao fabricante.
          </p>
          <button
            type="button"
            onClick={handleDropshippingOrderGate}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Testar trava de pedido Dropshipping
          </button>
        </div>
      </section>

      <CompletarPerfilModal
        isOpen={modalOpen}
        initialProfile={profile}
        onClose={() => setModalOpen(false)}
        onCompleted={(updated) => {
          setProfile(updated);
          setModalOpen(false);
          handleOperationalAction("Enviar pedido ao fabricante");
        }}
      />
    </div>
  );
}
