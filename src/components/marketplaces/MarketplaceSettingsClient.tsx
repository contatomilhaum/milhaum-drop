"use client";

import { useMemo, useState } from "react";
import {
  channelDisplayLabel,
  channelToSlug,
  type MarketplaceChannel,
  type MarketplaceChannelSlug,
  type MarketplaceConnectionStatus,
  type MarketplaceOverviewDto,
  type PublicMarketplaceConnectionDto,
} from "@/modules/marketplaces/types";
import { MarketplaceFilterBar } from "./MarketplaceFilterBar";

interface MarketplaceSettingsClientProps {
  initialOverview: MarketplaceOverviewDto;
  oauthFeedback?: {
    oauth?: string;
    channel?: string;
    code?: string;
    reconnected?: string;
  };
}

const STATUS_BADGE: Record<
  MarketplaceConnectionStatus,
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Ativa",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  SYNCING: {
    label: "Sincronizando",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  REAUTH_REQUIRED: {
    label: "Requer Reconexão",
    className: "border-amber-200 bg-amber-50 text-amber-900",
  },
  DISCONNECTED: {
    label: "Desconectada",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

function formatCallbackNotice(
  feedback?: MarketplaceSettingsClientProps["oauthFeedback"]
): { type: "success" | "warning" | "error"; message: string } | null {
  if (!feedback?.oauth) return null;

  if (feedback.oauth === "success") {
    return {
      type: "success",
      message:
        feedback.reconnected === "1"
          ? "Conta reconectada com sucesso! Seus vínculos e histórico permanecem preservados."
          : "Conta conectada com sucesso! Ela já está disponível nos seletores globais.",
    };
  }

  if (feedback.oauth === "cancelled") {
    return {
      type: "warning",
      message:
        "Autorização cancelada no marketplace. Nenhuma conta foi conectada.",
    };
  }

  switch (feedback.code) {
    case "INVALID_OAUTH_STATE":
      return {
        type: "error",
        message:
          "A solicitação OAuth expirou ou ficou inválida. Tente conectar novamente.",
      };
    case "STORE_ALREADY_CONNECTED":
      return {
        type: "error",
        message:
          "Esta loja já está conectada em outra conta do milhaum. Desconecte-a da conta anterior ou contate o suporte.",
      };
    case "SUBSCRIPTION_REQUIRED":
      return {
        type: "warning",
        message:
          "Sua conta está em modo demonstração. Ative uma assinatura para conectar lojas.",
      };
    default:
      return {
        type: "error",
        message:
          "Não foi possível concluir a autorização no marketplace. Tente novamente em instantes.",
      };
  }
}

export function MarketplaceSettingsClient({
  initialOverview,
  oauthFeedback,
}: MarketplaceSettingsClientProps) {
  const [overview, setOverview] = useState(initialOverview);
  const [notice, setNotice] = useState(() => formatCallbackNotice(oauthFeedback));
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");

  const [disconnectTarget, setDisconnectTarget] =
    useState<PublicMarketplaceConnectionDto | null>(null);

  const [filterMarketplace, setFilterMarketplace] = useState<
    MarketplaceChannel | "ALL"
  >("ALL");
  const [filterConnectionId, setFilterConnectionId] = useState<string | "ALL">(
    "ALL"
  );

  const filteredConnections = useMemo(() => {
    return overview.connections.filter((c) => {
      if (filterMarketplace !== "ALL" && c.marketplace !== filterMarketplace) {
        return false;
      }
      if (filterConnectionId !== "ALL" && c.id !== filterConnectionId) {
        return false;
      }
      return true;
    });
  }, [overview.connections, filterMarketplace, filterConnectionId]);

  async function reloadOverview() {
    const res = await fetch("/api/marketplaces");
    if (!res.ok) return;
    const data = (await res.json()) as MarketplaceOverviewDto;
    setOverview(data);
  }

  async function handleStartOAuth(
    slug: MarketplaceChannelSlug,
    reconnectConnectionId?: string
  ) {
    const lockKey = reconnectConnectionId
      ? `reconnect:${reconnectConnectionId}`
      : `connect:${slug}`;
    if (busyAction) return;
    setBusyAction(lockKey);
    setNotice(null);

    try {
      const res = await fetch(`/api/marketplaces/${slug}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          reconnectConnectionId ? { reconnectConnectionId } : {}
        ),
      });

      const payload = (await res.json()) as {
        authorizeUrl?: string;
        error?: { message?: string; code?: string };
      };

      if (!res.ok || !payload.authorizeUrl) {
        setNotice({
          type: payload.error?.code === "SUBSCRIPTION_REQUIRED" ? "warning" : "error",
          message:
            payload.error?.message ??
            "Não foi possível iniciar a conexão com o marketplace.",
        });
        setBusyAction(null);
        return;
      }

      window.location.assign(payload.authorizeUrl);
    } catch {
      setNotice({
        type: "error",
        message: "Erro de rede ao iniciar conexão. Tente novamente.",
      });
      setBusyAction(null);
    }
  }

  async function handleSaveLabel(connectionId: string) {
    if (busyAction) return;
    setBusyAction(`label:${connectionId}`);
    setNotice(null);

    try {
      const res = await fetch(`/api/marketplaces/connections/${connectionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customLabel: editingLabel.trim() || null,
        }),
      });

      const payload = (await res.json()) as {
        connection?: PublicMarketplaceConnectionDto;
        error?: { message?: string };
      };

      if (!res.ok || !payload.connection) {
        setNotice({
          type: "error",
          message:
            payload.error?.message ?? "Não foi possível atualizar o apelido.",
        });
        return;
      }

      setEditingId(null);
      setNotice({
        type: "success",
        message: "Apelido da loja atualizado.",
      });
      await reloadOverview();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRefreshToken(connectionId: string) {
    if (busyAction) return;
    setBusyAction(`refresh:${connectionId}`);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/marketplaces/connections/${connectionId}/refresh`,
        { method: "POST" }
      );
      const payload = (await res.json()) as {
        error?: { message?: string };
      };

      if (!res.ok) {
        setNotice({
          type: "warning",
          message:
            payload.error?.message ??
            "Não foi possível renovar o token da loja.",
        });
      } else {
        setNotice({
          type: "success",
          message: "Credencial renovada e validada com o marketplace.",
        });
      }
      await reloadOverview();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmDisconnect() {
    if (!disconnectTarget || busyAction) return;
    const id = disconnectTarget.id;
    setBusyAction(`disconnect:${id}`);
    setNotice(null);

    try {
      const res = await fetch(`/api/marketplaces/connections/${id}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });

      const payload = (await res.json()) as {
        error?: { message?: string };
      };

      if (!res.ok) {
        setNotice({
          type: "error",
          message:
            payload.error?.message ?? "Não foi possível desconectar a loja.",
        });
        return;
      }

      setDisconnectTarget(null);
      setNotice({
        type: "success",
        message:
          "Loja desconectada. Os tokens foram removidos e o histórico foi preservado.",
      });
      await reloadOverview();
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Configurações · Marketplaces
          </h1>
          <p className="text-sm text-slate-600">
            Conecte múltiplas contas de Mercado Livre, Shopee e TikTok Shop no
            nível de loja para alimentar anúncios, pedidos e análises.
          </p>
        </div>
      </div>

      {overview.accessTier === "DEMO" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            Modo demonstração ativo — conexões bloqueadas
          </p>
          <p className="mt-1 text-amber-800">
            Você pode visualizar os canais suportados e a estrutura de gestão,
            mas é necessário possuir assinatura ativa para conectar ou reconectar
            suas lojas reais.
          </p>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : notice.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <section aria-labelledby="canais-suportados-heading" className="space-y-3">
        <h2
          id="canais-suportados-heading"
          className="text-sm font-semibold uppercase tracking-wide text-slate-500"
        >
          Conectar nova conta
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {overview.channels.map((ch) => {
            const isLoading = busyAction === `connect:${ch.slug}`;
            const unavailable = !ch.enabled || !ch.configured;
            return (
              <div
                key={ch.channel}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{ch.label}</h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                        !ch.enabled
                          ? "border-slate-200 bg-slate-100 text-slate-600"
                          : !ch.configured
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {!ch.enabled
                        ? "Desabilitado"
                        : !ch.configured
                        ? "Credenciais pendentes"
                        : "Pronto"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    Autorização oficial via OAuth 2.0 por loja. Suporta
                    múltiplas contas independentes.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={Boolean(busyAction) || unavailable}
                  onClick={() => handleStartOAuth(ch.slug)}
                  className="mt-4 w-full rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLoading
                    ? "Conectando..."
                    : overview.accessTier === "DEMO"
                    ? "Conectar (requer assinatura)"
                    : `Conectar ${ch.label}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="contas-conectadas-heading" className="space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="contas-conectadas-heading"
              className="text-base font-semibold text-slate-900"
            >
              Contas conectadas ({overview.connections.length})
            </h2>
            <p className="text-xs text-slate-500">
              Prévia dos seletores globais que alimentam Vendas, Analítico e
              Gerenciamento.
            </p>
          </div>
          <MarketplaceFilterBar
            connections={overview.connections}
            selectedMarketplace={filterMarketplace}
            selectedConnectionId={filterConnectionId}
            onMarketplaceChange={setFilterMarketplace}
            onConnectionChange={setFilterConnectionId}
          />
        </div>

        {filteredConnections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-800">
              {overview.connections.length === 0
                ? "Nenhuma loja conectada ainda. Conecte Mercado Livre, Shopee ou TikTok Shop para centralizar suas vendas."
                : "Nenhuma conta corresponde aos filtros selecionados."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredConnections.map((conn) => {
              const badge = STATUS_BADGE[conn.status];
              const isEditing = editingId === conn.id;
              const slug = channelToSlug(conn.marketplace);

              return (
                <article
                  key={conn.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {channelDisplayLabel(conn.marketplace)}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={60}
                            value={editingLabel}
                            onChange={(e) => setEditingLabel(e.target.value)}
                            placeholder={conn.storeName}
                            aria-label="Apelido da loja"
                            className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleSaveLabel(conn.id)}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {busyAction === `label:${conn.id}`
                              ? "Salvando..."
                              : "Salvar"}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <h3 className="truncate text-base font-semibold text-slate-900">
                          {conn.displayName}
                        </h3>
                      )}

                      <p className="text-xs text-slate-500">
                        Loja oficial: {conn.storeName} · ID externo:{" "}
                        <span className="font-mono">{conn.externalSellerId}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Última sincronização:{" "}
                        {conn.lastSyncAt
                          ? new Date(conn.lastSyncAt).toLocaleString("pt-BR")
                          : "Aguardando módulos de sincronização"}
                      </p>
                      {conn.lastError ? (
                        <p className="text-xs font-medium text-amber-800">
                          Aviso: {conn.lastError}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!isEditing ? (
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => {
                            setEditingId(conn.id);
                            setEditingLabel(conn.customLabel ?? "");
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Editar apelido
                        </button>
                      ) : null}

                      {conn.status === "ACTIVE" ? (
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleRefreshToken(conn.id)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {busyAction === `refresh:${conn.id}`
                            ? "Validando..."
                            : "Renovar token"}
                        </button>
                      ) : null}

                      {conn.status === "REAUTH_REQUIRED" ||
                      conn.status === "DISCONNECTED" ? (
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleStartOAuth(slug, conn.id)}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {busyAction === `reconnect:${conn.id}`
                            ? "Conectando..."
                            : "Reconectar"}
                        </button>
                      ) : null}

                      {conn.status !== "DISCONNECTED" ? (
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => setDisconnectTarget(conn)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Desconectar
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {disconnectTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2
              id="disconnect-dialog-title"
              className="text-lg font-bold text-slate-900"
            >
              Desconectar {disconnectTarget.displayName}?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Os tokens de acesso e renovação serão removidos imediatamente e
              novas sincronizações serão interrompidas. O histórico de vendas já
              sincronizado continuará preservado nos relatórios.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => setDisconnectTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleConfirmDisconnect}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busyAction === `disconnect:${disconnectTarget.id}`
                  ? "Desconectando..."
                  : "Confirmar desconexão"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
