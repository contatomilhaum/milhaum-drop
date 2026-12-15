import { MarketplaceTransientError } from "./types";

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_RETRY_DELAYS_MS = [250, 750];
const MAX_RETRY_AFTER_MS = 5_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const seconds = Number(headerValue.trim());
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), MAX_RETRY_AFTER_MS);
  }
  return null;
}

/**
 * Executa chamadas HTTP aos marketplaces com timeout de 10 s, até 2 retries para erros
 * transitórios (5xx/rede/timeout) e respeito a Retry-After em HTTP 429.
 */
export async function fetchWithMarketplaceResilience(
  url: string,
  init: RequestInit,
  options?: {
    timeoutMs?: number;
    retryDelaysMs?: number[];
  }
): Promise<Response> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retryDelays = options?.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const maxAttempts = 1 + retryDelays.length;

  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (response.status === 429) {
        const retryAfterMs =
          parseRetryAfterMs(response.headers.get("Retry-After")) ??
          retryDelays[attempt] ??
          1000;
        if (attempt < maxAttempts - 1) {
          await sleep(retryAfterMs);
          continue;
        }
        throw new MarketplaceTransientError({
          message:
            "Marketplace atingiu o limite temporário de requisições. Tente novamente em instantes.",
          status: 429,
          retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
        });
      }

      if (response.status >= 500 && attempt < maxAttempts - 1) {
        await sleep(retryDelays[attempt]);
        continue;
      }

      if (response.status >= 500) {
        throw new MarketplaceTransientError({
          message:
            "Marketplace temporariamente indisponível. Tente novamente em instantes.",
          status: response.status,
        });
      }

      return response;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof MarketplaceTransientError) {
        throw err;
      }
      lastError = err;
      if (attempt < maxAttempts - 1) {
        await sleep(retryDelays[attempt]);
        continue;
      }
    }
  }

  throw new MarketplaceTransientError({
    message:
      lastError instanceof Error && lastError.name === "AbortError"
        ? "Tempo limite excedido ao comunicar com o marketplace."
        : "Não foi possível comunicar com o marketplace no momento.",
    status: 504,
  });
}
