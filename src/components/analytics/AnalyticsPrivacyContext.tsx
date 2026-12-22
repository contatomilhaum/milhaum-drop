"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { MarginHealthBadge } from "@/modules/sales/types";

const STORAGE_KEY = "milhaum:analytics:privacy";

interface AnalyticsPrivacyContextValue {
  hidden: boolean;
  toggleHidden: () => void;
}

const AnalyticsPrivacyContext = createContext<AnalyticsPrivacyContextValue>({
  hidden: false,
  toggleHidden: () => {},
});

export function AnalyticsPrivacyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved === "1") {
        setHidden(true);
      }
    } catch {
      // sessionStorage indisponível (navegação privada restrita)
    }
  }, []);

  const toggleHidden = useCallback(() => {
    setHidden((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignora erro de quota/storage
      }
      return next;
    });
  }, []);

  return (
    <AnalyticsPrivacyContext.Provider value={{ hidden, toggleHidden }}>
      {children}
    </AnalyticsPrivacyContext.Provider>
  );
}

export function useAnalyticsPrivacy() {
  return useContext(AnalyticsPrivacyContext);
}

export function PrivacyToggleButton() {
  const { hidden, toggleHidden } = useAnalyticsPrivacy();

  return (
    <button
      type="button"
      onClick={toggleHidden}
      aria-pressed={hidden}
      aria-label={hidden ? "Mostrar valores financeiros" : "Ocultar valores financeiros"}
      title={hidden ? "Mostrar valores" : "Ocultar valores"}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
    >
      {hidden ? (
        <svg
          className="h-4 w-4 text-slate-600"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.49" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
      ) : (
        <svg
          className="h-4 w-4 text-slate-600"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
      <span className="hidden sm:inline">
        {hidden ? "Mostrar valores" : "Ocultar valores"}
      </span>
    </button>
  );
}

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatMoney(value: number, hidden = false): string {
  if (hidden) return "R$ •••••";
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2).replace(".", ",")}%`;
}

export function formatInteger(value: number): string {
  return (Number.isFinite(value) ? Math.round(value) : 0).toLocaleString("pt-BR");
}

export function marginBadgeClass(badge: MarginHealthBadge): string {
  if (badge === "GREEN") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (badge === "YELLOW") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-rose-50 text-rose-700 border-rose-200";
}
