import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  LocalDiskStorageProvider,
  VercelBlobStorageProvider,
} from "@/lib/storage/object-storage";

describe("ObjectStorageProvider — pasta separada dropshipping/ (1a)", () => {
  it("gera chave no prefixo dropshipping/ no VercelBlobStorageProvider sem misturar com products/", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const requestedUrls: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      return new Response(JSON.stringify({ url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const provider = new VercelBlobStorageProvider("vercel_blob_rw_test", mockFetch);

    const ownRes = await provider.uploadProductImage({
      userId: "u-1",
      fileName: "proprio.png",
      mimeType: "image/png",
      buffer: png,
    });
    expect(ownRes.key.startsWith("products/u-1/")).toBe(true);

    const dropRes = await provider.uploadProductImage({
      userId: "catalog-fab",
      fileName: "fornecedor.png",
      mimeType: "image/png",
      buffer: png,
      folder: "dropshipping",
    });
    expect(dropRes.key.startsWith("dropshipping/catalog-fab/")).toBe(true);
    expect(requestedUrls[1]).toContain("/dropshipping/catalog-fab/");
  });

  it("grava em public/uploads/dropshipping/ no fallback local de desenvolvimento", async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "milhaum-drop-"));
    try {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
      const localProvider = new LocalDiskStorageProvider(tmpDir);
      const res = await localProvider.uploadProductImage({
        userId: "supplier-1",
        fileName: "foto.png",
        mimeType: "image/png",
        buffer: png,
        folder: "dropshipping",
      });
      expect(res.key.startsWith("dropshipping/supplier-1/")).toBe(true);
      expect(res.url).toBe(`/uploads/${res.key}`);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
