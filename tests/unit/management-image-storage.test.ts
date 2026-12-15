import { afterEach, describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTests } from "@/lib/env";
import {
  MAX_IMAGE_BYTES,
  UnconfiguredStorageProvider,
  VercelBlobStorageProvider,
  createObjectStorageProvider,
  detectImageMimeFromMagicBytes,
  validateProductImageBuffer,
  validateSafeImageUrl,
} from "@/lib/storage/object-storage";

describe("Validação de imagem, magic bytes, anti-SSRF e ObjectStorageProvider (RF-02, 5b)", () => {
  afterEach(() => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    vi.unstubAllEnvs();
    resetEnvCacheForTests();
  });

  it("detecta corretamente JPEG, PNG e WebP pelos magic bytes e rejeita payload falso", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from("RIFF1234WEBP", "ascii");
    const fakeSvg = Buffer.from("<svg><script>alert(1)</script></svg>", "utf8");

    expect(detectImageMimeFromMagicBytes(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(webp)).toBe("image/webp");
    expect(detectImageMimeFromMagicBytes(fakeSvg)).toBeNull();

    expect(() => validateProductImageBuffer(fakeSvg, "image/png")).toThrow(
      /Formato de imagem inválido/i
    );
    // WebP/PNG salvo com extensão .jpg ou .png é aceito usando o MIME real detectado pelos magic bytes
    expect(validateProductImageBuffer(png, "image/jpeg")).toBe("image/png");
    expect(validateProductImageBuffer(webp, "image/png")).toBe("image/webp");
    expect(() => validateProductImageBuffer(png, "image/svg+xml")).toThrow(
      /não corresponde/i
    );
  });

  it("rejeita imagens acima de 5 MB e arquivos vazios", () => {
    const oversized = Buffer.alloc(MAX_IMAGE_BYTES + 1, 0xff);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;

    expect(() => validateProductImageBuffer(Buffer.alloc(0))).toThrow(/vazio/i);
    expect(() => validateProductImageBuffer(oversized, "image/jpeg")).toThrow(
      /5 MB/i
    );
  });

  it("valida URLs externas seguras e bloqueia localhost/IP privado/javascript", () => {
    expect(validateSafeImageUrl("https://cdn.exemplo.com/foto.jpg")).toBe(
      "https://cdn.exemplo.com/foto.jpg"
    );
    expect(validateSafeImageUrl("/uploads/products/u1/abc.png")).toBe(
      "/uploads/products/u1/abc.png"
    );
    expect(() => validateSafeImageUrl("javascript:alert(1)")).toThrow(/http/i);
    expect(() => validateSafeImageUrl("http://127.0.0.1/secret.png")).toThrow(
      /não permitido/i
    );
    expect(() => validateSafeImageUrl("http://169.254.169.254/latest")).toThrow(
      /não permitido/i
    );
    expect(() => validateSafeImageUrl("http://localhost:3000/a.png")).toThrow(
      /não permitido/i
    );
  });

  it("envia imagem ao VercelBlobStorageProvider quando token está configurado e falha fechado em produção sem token", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({ url: "https://blob.vercel-storage.com/products/u1/img.png" }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const provider = new VercelBlobStorageProvider("vercel_blob_rw_test", mockFetch);
    const result = await provider.uploadProductImage({
      userId: "u1",
      fileName: "foto.png",
      mimeType: "image/png",
      buffer: png,
    });

    expect(result.url).toBe("https://blob.vercel-storage.com/products/u1/img.png");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    vi.stubEnv("NODE_ENV", "production");
    resetEnvCacheForTests();
    const prodProvider = createObjectStorageProvider();
    expect(prodProvider).toBeInstanceOf(UnconfiguredStorageProvider);
    await expect(
      prodProvider.uploadProductImage({
        userId: "u1",
        fileName: "foto.png",
        mimeType: "image/png",
        buffer: png,
      })
    ).rejects.toThrow(/não está configurado/i);
  });
});
