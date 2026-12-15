"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function RecuperarSenhaContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
    tokenExpired?: boolean;
  } | null>(null);

  async function handleRequestReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: "error",
          message:
            data?.error?.message ?? "Não foi possível processar sua solicitação.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message:
          data?.message ??
          "Se o e-mail estiver cadastrado, você receberá instruções em instantes.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão. Tente novamente em instantes.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting || !token) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: "error",
          message:
            data?.error?.message ?? "Link inválido ou expirado.",
          tokenExpired: response.status === 410,
        });
        return;
      }
      setFeedback({
        type: "success",
        message:
          data?.message ??
          "Senha redefinida com sucesso. Você já pode fazer login.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao redefinir a senha.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900">
          {token ? "Definir nova senha" : "Recuperar senha"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {token
            ? "Escolha uma nova senha com no mínimo 8 caracteres."
            : "Informe seu e-mail para receber o link de redefinição (válido por 30 minutos)."}
        </p>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <p>{feedback.message}</p>
          {feedback.tokenExpired ? (
            <Link
              href="/recuperar-senha"
              className="mt-2 inline-block font-semibold underline"
            >
              Solicitar novo link de recuperação
            </Link>
          ) : null}
        </div>
      ) : null}

      {token ? (
        <form onSubmit={handleConfirmReset} className="space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Nova senha
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Mínimo de 8 caracteres"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Salvando..." : "Redefinir senha"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              E-mail cadastrado
            </label>
            <input
              id="reset-email"
              type="email"
              required
              autoComplete="email"
              placeholder="voce@suaempresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Enviando..." : "Enviar instruções"}
          </button>
        </form>
      )}

      <div className="mt-6 text-center text-sm">
        <Link
          href="/login"
          className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
        >
          Voltar para o login
        </Link>
      </div>
    </div>
  );
}

export default function RecuperarSenhaPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <Suspense fallback={<div className="text-sm text-slate-500">Carregando...</div>}>
        <RecuperarSenhaContent />
      </Suspense>
    </main>
  );
}
