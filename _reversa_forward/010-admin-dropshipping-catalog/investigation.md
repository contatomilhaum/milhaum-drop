# Investigation: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`

## 1. Descobertas no legado

1. **`supplier_brand_pix_keys` já existe** (migração `0009_supplier_order_pix_and_docs`), com campos `id`, `brandKey` (`unique`), `brandName`, `pixKey`, `merchantName`, `merchantCity`, `active`, `createdAt`, `updatedAt`.
2. **`normalizeBrandKey` já existe** em `src/modules/sales/pix.ts` e é usado por `PrismaSalesRepository` ao buscar a chave PIX de uma marca durante o despacho ao fabricante.
3. **`ObjectStorageProvider`** em `src/lib/storage/object-storage.ts` já suporta a pasta `"dropshipping"` (`StorageImageFolder`), `validateProductImageBuffer` (magic bytes JPG/PNG/WebP), `MAX_IMAGE_BYTES` (`5 MB`) e `MAX_SPREADSHEET_BYTES` (`5 MB`).
4. **`src/modules/management/types.ts`** já exporta `sanitizeSpreadsheetTextCell` e `escapeFormulaCellForExport` para proteção contra Formula Injection.
5. **Reconciliação de FK em `SupplierProduct`:**
   - `SupplierOrder.supplierProduct` / `supplierVariant`: `onDelete: Restrict`.
   - `CatalogListingItem.dropshippingProduct`: `onDelete: SetNull`.
   - `UserSavedCatalogItem.supplierProduct`: `onDelete: Cascade`.
   - Por decisão `1b` (`RN-06`), bloqueamos exclusão física sempre que **qualquer** uma dessas 3 contagens for `> 0`.

## 2. Alternativas avaliadas

- **Criar nova tabela `suppliers` vs reutilizar `supplier_brand_pix_keys`:** Escolhida a reutilização de `supplier_brand_pix_keys`, garantindo integração instantânea e zero duplicidade com o módulo `sales`.
- **Importação direta vs duas etapas (`preview` → `confirm`):** Escolhida duas etapas, alinhada ao padrão de qualidade e segurança já estabelecido em `management`.
- **Upload compartilhado `/api/management/uploads/image` vs endpoint dedicado `/api/admin/dropshipping/uploads/image`:** Escolhido endpoint dedicado protegido por `requireAdminApiSession`, evitando que usuários `USER` façam upload para o namespace global `dropshipping/`.

## 3. Helpers novos sugeridos

- `maskPixKey(raw: string): string` em `src/modules/admin/supplier-pix.service.ts` (preserva apenas últimos 4 caracteres em e-mail/telefone/chave aleatória/CNPJ/CPF para uso exclusivo em `admin_audit_logs.metadata`).
- `parseCsvRows(text: string): string[][]` e parser `ExcelJS` reutilizando a convenção do `ProductImportService`.
