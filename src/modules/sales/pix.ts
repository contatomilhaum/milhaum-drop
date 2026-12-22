import QRCode from "qrcode";

export interface BrandPixSeedEntry {
  brandKey: string;
  brandName: string;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
}

/**
 * Tabela referencial inicial de chaves PIX por marca de produto Dropshipping.
 */
export const INITIAL_BRAND_PIX_KEYS: BrandPixSeedEntry[] = [
  {
    brandKey: "termosul",
    brandName: "TermoSul",
    pixKey: "pix@termosul.com.br",
    merchantName: "TERMOSUL FABRICANTE",
    merchantCity: "PORTO ALEGRE",
  },
  {
    brandKey: "norteaudio",
    brandName: "NorteAudio",
    pixKey: "financeiro@norteaudio.com.br",
    merchantName: "NORTEAUDIO INDUSTRIAL",
    merchantCity: "SAO PAULO",
  },
  {
    brandKey: "casaflex",
    brandName: "CasaFlex",
    pixKey: "pix@casaflex.com.br",
    merchantName: "CASAFLEX UTILIDADES",
    merchantCity: "CURITIBA",
  },
  {
    brandKey: "luminitech",
    brandName: "LuminiTech",
    pixKey: "pagamentos@luminitech.com.br",
    merchantName: "LUMINITECH BRASIL",
    merchantCity: "CAMPINAS",
  },
  {
    brandKey: "sultech",
    brandName: "SulTech",
    pixKey: "pix@sultech.com.br",
    merchantName: "SULTECH FABRICA",
    merchantCity: "JOINVILLE",
  },
];

export const DEFAULT_FALLBACK_BRAND_PIX: BrandPixSeedEntry = {
  brandKey: "padrao",
  brandName: "Fabricante Parceiro",
  pixKey: "pix@milhaum.com.br",
  merchantName: "FABRICANTE DROPSHIP",
  merchantCity: "SAO PAULO",
};

export function normalizeBrandKey(brand: string | null | undefined): string {
  if (!brand) return "";
  return brand
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function sanitizeEmvText(raw: string, maxLen: number): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 .\-/]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .toUpperCase();
}

function sanitizeTxid(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, "").slice(0, 25);
  return cleaned.length > 0 ? cleaned : "***";
}

function formatTlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

export function computeCrc16Ccitt(payloadWithoutCrcValue: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadWithoutCrcValue.length; i += 1) {
    crc ^= payloadWithoutCrcValue.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera payload PIX EMVCo BR Code válido (padrão Banco Central) com CRC16.
 */
export function buildPixEmvPayload(params: {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txid: string;
}): string {
  const merchantAccountInfo =
    formatTlv("00", "br.gov.bcb.pix") + formatTlv("01", params.pixKey.trim());
  const merchantName = sanitizeEmvText(params.merchantName, 25) || "FABRICANTE";
  const merchantCity = sanitizeEmvText(params.merchantCity, 15) || "SAO PAULO";
  const txid = sanitizeTxid(params.txid);
  const additionalData = formatTlv("05", txid);

  const amountPart =
    params.amount > 0 ? formatTlv("54", params.amount.toFixed(2)) : "";

  const base =
    formatTlv("00", "01") +
    formatTlv("26", merchantAccountInfo) +
    formatTlv("52", "0000") +
    formatTlv("53", "986") +
    amountPart +
    formatTlv("58", "BR") +
    formatTlv("59", merchantName) +
    formatTlv("60", merchantCity) +
    formatTlv("62", additionalData) +
    "6304";

  return base + computeCrc16Ccitt(base);
}

export async function generatePixQrCodeDataUrl(
  pixPayload: string
): Promise<string> {
  return QRCode.toDataURL(pixPayload, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: "M",
  });
}
