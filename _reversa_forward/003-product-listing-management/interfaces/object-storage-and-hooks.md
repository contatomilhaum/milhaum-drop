# Contrato de Interface: Object Storage e Extensão de Publicação

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`

## 1. `ObjectStorageProvider` (`src/lib/storage/object-storage.ts`)

```ts
export interface UploadImageInput {
  userId: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  buffer: Buffer;
}

export interface UploadImageResult {
  url: string;
  key: string;
  sizeBytes: number;
  mimeType: string;
}

export interface ObjectStorageProvider {
  uploadProductImage(input: UploadImageInput): Promise<UploadImageResult>;
}
```

- **Implementação de Produção (`VercelBlobStorageProvider`):** usa `PUT https://blob.vercel-storage.com/products/<userId>/<uuid>.<ext>` com `Authorization: Bearer ${BLOB_READ_WRITE_TOKEN}`, `x-add-random-suffix: 0` e timeout de `15_000 ms`.
- **Fallback de Desenvolvimento (`LocalDiskStorageProvider`):** ativo apenas quando `NODE_ENV !== "production"` e `BLOB_READ_WRITE_TOKEN` não estiver definido; grava em `public/uploads/products/<userId>/<uuid>.<ext>` e retorna URL relativa `/uploads/products/...`.
- **Falha fechada em produção:** se `NODE_ENV === "production"` e `BLOB_READ_WRITE_TOKEN` estiver ausente, lança `AppError(503, "STORAGE_NOT_CONFIGURED")`.

## 2. `ListingPublicationHook` (`src/modules/management/types.ts`)

```ts
export interface ReadyListingSnapshot {
  listingId: string;
  userId: string;
  title: string;
  salePrice: string;
  stockQuantity: number;
  ownProductIds: string[];
  dropshippingProductIds: string[];
  brand: string | null;
  ncm: string | null;
  weightKg: string | null;
  heightCm: string | null;
  widthCm: string | null;
  lengthCm: string | null;
}

export interface ListingPublicationHook {
  onListingReadyForIntegration(snapshot: ReadyListingSnapshot): Promise<void>;
}
```

- **Implementação padrão nesta entrega (`NoopListingPublicationHook`):** registra o evento sem realizar chamadas HTTP para Mercado Livre, Shopee ou TikTok Shop (`3c`).
- **Consumidor futuro:** a entrega dedicada de publicação multi-canal implementará este contrato respeitando `ProfileService.assertActiveSubscription` (`ACTIVE`) e `MarketplaceTokenManager` de `002-marketplace-connections`.