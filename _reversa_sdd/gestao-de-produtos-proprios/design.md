# Gestão de Produtos Próprios — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `gestao-de-produtos-proprios` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/management/products` | `?q=&page=&pageSize=` | `PaginatedResult<PublicInternalProductDto>` | 200, 400, 401 |
| POST | `/api/management/products` | `createProductSchema` | `{ product }` | 201, 400, 401, 409 |
| PUT | `/api/management/products/[id]` | `updateProductSchema` | `{ product }` | 200, 400, 401, 404, 409 |
| DELETE | `/api/management/products/[id]` | `?confirmUnlink=true` | `{ deletedId, unlinkedListingsCount }` | 200, 401, 404, 409 |
| GET | `/api/management/products/import/template` | `?format=xlsx\|csv` | Arquivo binário/texto | 200, 400, 401 |
| POST | `/api/management/products/import/preview` | `multipart/form-data` (`file`) | `SpreadsheetPreviewResult` | 200, 400, 401 |
| POST | `/api/management/products/import/confirm` | `confirmImportSchema` | `SpreadsheetImportConfirmResult` | 200, 400, 401 |
| POST | `/api/management/uploads/image` | `multipart/form-data` (`file`, `folder?`) | `UploadImageResult` | 200, 400, 401, 502 |

## Fluxo Principal
1. **CRUD de Produtos (`product.service.ts`):** `createProduct` / `updateProduct` normalizam `variants` ou derivam via `buildVariantsFromAxes`, executam `validateProductAndVariantSkus` consultando `findActiveProductsBySkus` e `findActiveVariantsBySkus`, gravam no repositório e auditam em `ManagementAuditLog`. 🟢
2. **Importação via Planilha (`product-import.service.ts`):** `previewImport` detecta extensão `.csv`/`.xlsx`, mapeia colunas via `HEADER_ALIASES`, valida cada linha via `importRowSchema`, identifica duplicidades no banco (`existsForUser`) e devolve `validRows` + `errors`. `confirmImport` aplica `applyBulkProductImport` em transação única conforme `duplicatePolicy`. 🟢
3. **Upload de Imagens (`uploads/image/route.ts` + `object-storage.ts`):** Valida tamanho (<= 5 MB) e assinatura binária (`validateProductImageBuffer`), define prefixo (`products/` ou `dropshipping/`) em `buildSafeObjectKey` e envia via `VercelBlobStorageProvider` (quando `BLOB_READ_WRITE_TOKEN` existe) ou `LocalDiskStorageProvider` (`public/uploads/...`). 🟢

## Fluxos Alternativos
- **Exclusão com anúncios vinculados:** Sem `confirmUnlink=true`, lança `PRODUCT_LINKED_TO_LISTINGS` (HTTP 409); com `confirmUnlink=true`, `softDeleteProductAndUnlink` marca `deletedAt` e limpa vínculos em `CatalogListingItem`. 🟢
- **Storage externo indisponível:** Timeout (15s) ou HTTP != 2xx no Vercel Blob retorna HTTP 502 `STORAGE_UPLOAD_FAILED` orientando uso de URL externa. 🟢

## Dependências
- `exceljs` (`4.4.0`) — criação de template `.xlsx` e leitura de planilhas enviadas.
- `VercelBlobStorageProvider` / `LocalDiskStorageProvider` — persistência de imagens.
- `PrismaManagementRepository` — consultas de SKU ativo e persistência transacional.

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| `buildVariantsFromAxes` no servidor garante geração consistente mesmo via API direta | `src/modules/management/product.service.ts:25-55,159-170,244-250` | 🟢 |
| Soft-delete por `deletedAt` preserva histórico e permite reuso futuro de SKU | `prisma/schema.prisma`, `product.service.ts:323` | 🟢 |
| Validação por magic bytes independe da extensão do arquivo enviado | `src/lib/storage/object-storage.ts` | 🟢 |

## Estado Interno
- `InternalProduct`: `internalSku`, `costPrice`, `extraCost`, `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm`, `variationAttributes` (JSON), `deletedAt`. 🟢
- `ProductVariant`: `variantSku`, `label`, `attributes` (JSON), `costPrice`, `extraCost`, `imageUrl`. 🟢

## Observabilidade
- Eventos em `ManagementAuditLog`: `PRODUCT_CREATED`, `PRODUCT_UPDATED`, `PRODUCT_DELETED`, `PRODUCTS_IMPORTED`, `IMAGE_UPLOADED`. 🟢

## Riscos e Lacunas
- 🟡 Ausência de fila assíncrona em `confirmImport`: planilhas extremamente grandes executam na mesma requisição serverless.
