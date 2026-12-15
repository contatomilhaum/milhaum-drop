"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type AuthMode = "login" | "register";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_cancelled:
    "Você cancelou o login com Google. Tente novamente ou entre com e-mail e senha.",
  google_oauth_unavailable:
    "Login com Google indisponível no momento. Utilize e-mail e senha.",
  google_state_mismatch:
    "Não foi possível validar a sessão do Google. Tente novamente.",
  google_auth_failed:
    "Falha ao autenticar com o Google. Tente novamente ou entre com e-mail e senha.",
};

interface AuthEntryFormProps {
  initialMode: AuthMode;
  oauthErrorCode?: string | null;
}

export function AuthEntryForm({
  initialMode,
  oauthErrorCode,
}: AuthEntryFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    oauthErrorCode
      ? GOOGLE_ERROR_MESSAGES[oauthErrorCode] ??
          "Não foi possível entrar com o Google."
      : null
  );
  const [fieldError, setFieldError] = useState<{
    field?: string;
    message?: string;
  }>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setFieldError({});
    setIsSubmitting(true);

    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { name, email, password }
          : { email, password };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        const msg =
          data?.error?.message ??
          "Não foi possível autenticar. Verifique os dados.";
        if (data?.error?.field) {
          setFieldError({ field: data.error.field, message: msg });
        } else {
          setErrorMessage(msg);
        }
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMessage(
        "Erro de conexão ao tentar autenticar. Verifique sua internet e tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-lg font-bold text-emerald-400">
          M
        </div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
          {mode === "login" ? "Entrar no milhaum" : "Criar conta no milhaum"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === "login"
            ? "Acompanhe suas vendas, margens e pedidos em um só lugar."
            : "Comece em segundos e explore o painel em modo demonstração."}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Modo de acesso"
        className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => {
            setMode("login");
            setErrorMessage(null);
            setFieldError({});
          }}
          className={`rounded-md py-2 text-sm font-medium transition ${
            mode === "login"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => {
            setMode("register");
            setErrorMessage(null);
            setFieldError({});
          }}
          className={`rounded-md py-2 text-sm font-medium transition ${
            mode === "register"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Criar conta
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {errorMessage}
        </div>
      ) : null}

      <a
        href="/api/auth/google"
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        Continuar com Google
      </a>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
          ou com e-mail
        </span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" ? (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Nome completo
            </label>
            <input
              id="auth-name"
              name="name"
              type="text"
              required
              autoComplete="name"
              placeholder="Arthur Silva"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
            {fieldError.field === "name" ? (
              <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            E-mail
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="voce@suaempresa.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />
          {fieldError.field === "email" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-slate-700"
            >
              Senha
            </label>
            {mode === "login" ? (
              <Link
                href="/recuperar-senha"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
              >
                Esqueci minha senha
              </Link>
            ) : null}
          </div>
          <input
            id="auth-password"
            name="password"
            type="password"
            required
            minLength={mode === "register" ? 8 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            placeholder={
              mode === "register" ? "Mínimo de 8 caracteres" : "Sua senha"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />
          {fieldError.field === "password" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Autenticando..."
            : mode === "login"
              ? "Entrar"
              : "Criar conta gratuita"}
        </button>
      </form>
    </div>
  );
}
