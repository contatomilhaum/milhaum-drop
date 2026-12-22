import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import {
  MAX_IMAGE_BYTES,
  MAX_SPREADSHEET_BYTES,
  assertSafeImageUrl,
  type SupportedDocumentMime,
  type SupportedImageMime,
} from "./image-validation";

export {
  MAX_IMAGE_BYTES,
  MAX_SPREADSHEET_BYTES,
  type SupportedDocumentMime,
  type SupportedImageMime,
};

const MIME_EXTENSION_MAP: Record<SupportedDocumentMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export type StorageImageFolder = "products" | "dropshipping" | "supplier-orders";

export interface UploadImageInput {
  userId: string;
  fileName: string;
  mimeType: SupportedDocumentMime;
  buffer: Buffer;
  folder?: StorageImageFolder;
}

export interface UploadImageResult {
  url: string;
  key: string;
  sizeBytes: number;
  mimeType: SupportedDocumentMime;
}

export interface ObjectStorageProvider {
  uploadProductImage(input: UploadImageInput): Promise<UploadImageResult>;
}

/**
 * Valida URL externa ou caminho relativo seguro de upload local (`/uploads/...`).
 */
export function validateSafeImageUrl(rawUrl: string): string {
  try {
    return assertSafeImageUrl(rawUrl);
  } catch (err) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "imageUrl",
      message: err instanceof Error ? err.message : "URL de imagem inválida.",
    });
  }
}

/**
 * Detecta o MIME real da imagem pela assinatura binária (magic bytes).
 */
export function detectImageMimeFromMagicBytes(
  buffer: Buffer
): SupportedImageMime | null {
  if (buffer.byteLength < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

const ALLOWED_CLAIMED_RASTER_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/x-png",
  "image/webp",
  "application/octet-stream",
]);

export function validateProductImageBuffer(
  buffer: Buffer,
  claimedMimeType?: string | null
): SupportedImageMime {
  if (buffer.byteLength === 0) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message: "O arquivo de imagem está vazio.",
    });
  }

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message: "A imagem deve ter no máximo 5 MB.",
    });
  }

  const detected = detectImageMimeFromMagicBytes(buffer);
  if (!detected) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message: "Formato de imagem inválido. Envie arquivos JPG, PNG ou WebP.",
    });
  }

  if (claimedMimeType) {
    const normalizedClaim = claimedMimeType.split(";")[0]?.trim().toLowerCase();
    // Aceita arquivos raster reais mesmo quando salvos com extensão/MIME trocado (ex.: WebP salvo como .png/.jpg)
    if (normalizedClaim && !ALLOWED_CLAIMED_RASTER_MIMES.has(normalizedClaim)) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "O conteúdo do arquivo não corresponde ao tipo de imagem informado.",
      });
    }
  }

  return detected;
}

export function detectDocumentMimeFromMagicBytes(
  buffer: Buffer
): SupportedDocumentMime | null {
  if (
    buffer.byteLength >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }
  return detectImageMimeFromMagicBytes(buffer);
}

export function validateSupplierDocumentBuffer(
  buffer: Buffer,
  claimedMimeType?: string | null
): SupportedDocumentMime {
  if (buffer.byteLength === 0) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message: "O arquivo do documento está vazio.",
    });
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message: "O documento deve ter no máximo 5 MB.",
    });
  }

  const detected = detectDocumentMimeFromMagicBytes(buffer);
  if (!detected) {
    throw new AppError({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "file",
      message:
        "Formato de documento inválido. Envie arquivos PDF, PNG, JPG ou WebP.",
    });
  }

  if (claimedMimeType) {
    const normalizedClaim = claimedMimeType.split(";")[0]?.trim().toLowerCase();
    const allowed = new Set([
      ...ALLOWED_CLAIMED_RASTER_MIMES,
      "application/pdf",
    ]);
    if (normalizedClaim && !allowed.has(normalizedClaim)) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "O conteúdo do arquivo não corresponde a PDF ou imagem válida.",
      });
    }
  }

  return detected;
}

function buildSafeObjectKey(
  userId: string,
  mimeType: SupportedDocumentMime,
  folder: StorageImageFolder = "products"
): string {
  const safeFolder: StorageImageFolder =
    folder === "dropshipping" || folder === "supplier-orders"
      ? folder
      : "products";
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "") || "catalog";
  const ext = MIME_EXTENSION_MAP[mimeType];
  return `${safeFolder}/${safeUser}/${randomUUID()}.${ext}`;
}

export class VercelBlobStorageProvider implements ObjectStorageProvider {
  constructor(
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async uploadProductImage(input: UploadImageInput): Promise<UploadImageResult> {
    const key = buildSafeObjectKey(input.userId, input.mimeType, input.folder);
    const endpoint = `https://blob.vercel-storage.com/${key}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await this.fetchImpl(endpoint, {
        method: "PUT",
        headers: {
          authorization: `Bearer ${this.token}`,
          "content-type": input.mimeType,
          "x-api-version": "7",
          "x-add-random-suffix": "0",
          "x-content-type": input.mimeType,
        },
        body: new Uint8Array(input.buffer),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new AppError({
          status: 502,
          code: "STORAGE_UPLOAD_FAILED",
          message:
            "Não foi possível enviar a imagem para o armazenamento externo. Tente novamente ou informe uma URL externa.",
        });
      }

      const payload = (await response.json()) as { url?: string };
      if (!payload.url) {
        throw new AppError({
          status: 502,
          code: "STORAGE_UPLOAD_FAILED",
          message: "Resposta inválida do serviço de armazenamento de imagens.",
        });
      }

      return {
        url: payload.url,
        key,
        sizeBytes: input.buffer.byteLength,
        mimeType: input.mimeType,
      };
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError({
        status: 502,
        code: "STORAGE_UPLOAD_FAILED",
        message:
          "Tempo esgotado ou falha de comunicação ao enviar a imagem para o armazenamento externo.",
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

export class LocalDiskStorageProvider implements ObjectStorageProvider {
  constructor(private readonly baseDir = path.join(process.cwd(), "public")) {}

  async uploadProductImage(input: UploadImageInput): Promise<UploadImageResult> {
    const key = buildSafeObjectKey(input.userId, input.mimeType, input.folder);
    const fullPath = path.join(this.baseDir, "uploads", key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.buffer);

    return {
      url: `/uploads/${key}`,
      key,
      sizeBytes: input.buffer.byteLength,
      mimeType: input.mimeType,
    };
  }
}

export class UnconfiguredStorageProvider implements ObjectStorageProvider {
  async uploadProductImage(): Promise<UploadImageResult> {
    throw new AppError({
      status: 503,
      code: "STORAGE_NOT_CONFIGURED",
      message:
        "Upload direto indisponível porque o armazenamento externo de objetos não está configurado. Informe uma URL externa de imagem.",
    });
  }
}

export function createObjectStorageProvider(
  fetchImpl: typeof fetch = fetch
): ObjectStorageProvider {
  const env = getEnv();
  if (env.BLOB_READ_WRITE_TOKEN && env.BLOB_READ_WRITE_TOKEN.trim().length > 0) {
    return new VercelBlobStorageProvider(env.BLOB_READ_WRITE_TOKEN.trim(), fetchImpl);
  }
  if (env.NODE_ENV === "production") {
    return new UnconfiguredStorageProvider();
  }
  return new LocalDiskStorageProvider();
}
