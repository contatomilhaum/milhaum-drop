import { ANALYTICS_TIMEZONE, type AnalyticsPeriodKey } from "./types";

const BRT_OFFSET_MS = -3 * 60 * 60 * 1000;

const brtDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ANALYTICS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

/**
 * Formata um instante Date para `YYYY-MM-DD` no fuso `America/Sao_Paulo` (BRT).
 */
export function formatDateKeyBrt(date: Date): string {
  const parts = brtDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Formata um instante Date para `YYYY-MM` no fuso `America/Sao_Paulo` (BRT).
 */
export function formatMonthKeyBrt(date: Date): string {
  return formatDateKeyBrt(date).slice(0, 7);
}

/**
 * Formata uma chave `YYYY-MM-DD` para rótulo curto `DD/MM`.
 */
export function formatDateLabelPt(dateKey: string): string {
  const [, month, day] = dateKey.split("-");
  if (!month || !day) return dateKey;
  return `${day}/${month}`;
}

/**
 * Formata uma chave `YYYY-MM` para rótulo curto `Mes/AA` (ex.: `Dez/26`).
 */
export function formatMonthLabelPt(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  const monthIdx = Number(month) - 1;
  const shortMonth = MONTH_SHORT_PT[monthIdx] ?? month ?? monthKey;
  const shortYear = year ? year.slice(-2) : "";
  return shortYear ? `${shortMonth}/${shortYear}` : shortMonth;
}

/**
 * Converte uma data civil `YYYY-MM-DD` em `America/Sao_Paulo` para o instante
 * UTC de início do dia (`00:00:00.000-03:00`).
 */
export function startOfDayBrt(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcMidnight = Date.UTC(y || 1970, (m || 1) - 1, d || 1, 0, 0, 0, 0);
  return new Date(utcMidnight - BRT_OFFSET_MS);
}

/**
 * Converte uma data civil `YYYY-MM-DD` em `America/Sao_Paulo` para o instante
 * UTC de fim do dia (`23:59:59.999-03:00`).
 */
export function endOfDayBrt(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcEnd = Date.UTC(y || 1970, (m || 1) - 1, d || 1, 23, 59, 59, 999);
  return new Date(utcEnd - BRT_OFFSET_MS);
}

/**
 * Desloca uma chave `YYYY-MM-DD` em `deltaDays` dias civis (sem depender do fuso local).
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const shifted = new Date(
    Date.UTC(y || 1970, (m || 1) - 1, (d || 1) + deltaDays, 12, 0, 0, 0)
  );
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Gera todas as chaves `YYYY-MM-DD` inclusivas entre `fromKey` e `toKey`.
 */
export function enumerateDateKeys(fromKey: string, toKey: string): string[] {
  if (fromKey > toKey) return [];
  const result: string[] = [];
  let cursor = fromKey;
  let guard = 0;
  while (cursor <= toKey && guard < 1000) {
    result.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return result;
}

/**
 * Gera as últimas `monthsCount` chaves mensais (`YYYY-MM`) terminando no mês BRT atual.
 */
export function getRecentMonthKeysBrt(
  monthsCount: number,
  now: Date = new Date()
): Array<{ key: string; label: string }> {
  const currentMonthKey = formatMonthKeyBrt(now);
  const [curYear, curMonth] = currentMonthKey.split("-").map(Number);
  const result: Array<{ key: string; label: string }> = [];

  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const dt = new Date(
      Date.UTC(curYear || 1970, (curMonth || 1) - 1 - i, 1, 12, 0, 0, 0)
    );
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    result.push({ key, label: formatMonthLabelPt(key) });
  }

  return result;
}

export interface ResolvedAnalyticsRange {
  key: AnalyticsPeriodKey;
  fromKey: string;
  toKey: string;
  from: Date;
  to: Date;
  timezone: string;
}

/**
 * Resolve o intervalo de datas em `America/Sao_Paulo` para filtros analíticos.
 * Em janelas de `N` dias (`7d`, `15d`, `30d`, `90d`), inclui hoje e os `N - 1` dias anteriores.
 */
export function resolveAnalyticsPeriodRangeBrt(params: {
  period: AnalyticsPeriodKey;
  from?: string;
  to?: string;
  now?: Date;
}): ResolvedAnalyticsRange {
  const now = params.now ?? new Date();
  const todayKey = formatDateKeyBrt(now);

  if (params.period === "custom" && params.from && params.to) {
    const fromKey = params.from <= params.to ? params.from : params.to;
    const toKey = params.from <= params.to ? params.to : params.from;
    return {
      key: "custom",
      fromKey,
      toKey,
      from: startOfDayBrt(fromKey),
      to: endOfDayBrt(toKey),
      timezone: ANALYTICS_TIMEZONE,
    };
  }

  if (params.period === "this_month") {
    const fromKey = `${todayKey.slice(0, 7)}-01`;
    return {
      key: "this_month",
      fromKey,
      toKey: todayKey,
      from: startOfDayBrt(fromKey),
      to: endOfDayBrt(todayKey),
      timezone: ANALYTICS_TIMEZONE,
    };
  }

  const daysMap: Record<"7d" | "15d" | "30d" | "90d", number> = {
    "7d": 7,
    "15d": 15,
    "30d": 30,
    "90d": 90,
  };
  const key =
    params.period === "custom" ? "7d" : params.period;
  const days = daysMap[key];
  const fromKey = addDaysToDateKey(todayKey, -(days - 1));

  return {
    key,
    fromKey,
    toKey: todayKey,
    from: startOfDayBrt(fromKey),
    to: endOfDayBrt(todayKey),
    timezone: ANALYTICS_TIMEZONE,
  };
}
