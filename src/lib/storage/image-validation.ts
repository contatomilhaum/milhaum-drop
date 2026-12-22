export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024; // 5 MB

export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";
export type SupportedDocumentMime = SupportedImageMime | "application/pdf";

const PRIVATE_OR_LOCAL_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./,
];

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !lower ||
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  if (PRIVATE_OR_LOCAL_IPV4_PATTERNS.some((re) => re.test(lower))) {
    return true;
  }

  if (
    lower === "::1" ||
    lower === "::" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("::ffff:127.") ||
    lower.startsWith("::ffff:10.") ||
    lower.startsWith("::ffff:192.168.")
  ) {
    return true;
  }

  return false;
}

/**
 * Valida URL externa ou caminho relativo seguro de upload local (`/uploads/...`).
 */
export function assertSafeImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("URL da imagem não pode ser vazia.");
  }

  if (trimmed.length > 2048) {
    throw new Error("URL da imagem excede o limite de 2048 caracteres.");
  }

  if (
    trimmed.startsWith("/uploads/products/") ||
    trimmed.startsWith("/uploads/dropshipping/") ||
    trimmed.startsWith("/uploads/supplier-orders/")
  ) {
    if (trimmed.includes("..") || trimmed.includes("\\")) {
      throw new Error("Caminho de arquivo inválido.");
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Informe uma URL de imagem válida (http ou https).");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("A URL da imagem deve usar protocolo http ou https.");
  }

  if (parsed.username || parsed.password || isBlockedHost(parsed.hostname)) {
    throw new Error("Host da URL de imagem não permitido.");
  }

  return parsed.toString();
}
