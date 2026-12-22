# Contrato HTTP: API Administrativa de Dropshipping (`/api/admin/dropshipping/**`)

> Identificador: `010-admin-dropshipping-catalog`
> Autenticação: `requireAdminApiSession()` em **todos** os endpoints (`401` sem sessão, `403` + auditoria para `USER`).

## 1. Catálogo de Produtos
- **`GET /api/admin/dropshipping/products`** — lista paginada (`q`, `status=ALL|ACTIVE|INACTIVE`, `availability=ALL|IN_STOCK|OUT_OF_STOCK`, `page>=1`, `pageSize=10|20|50`), incluindo `counts: { supplierOrders, listingItems, savedFavorites }` por item.
- **`POST /api/admin/dropshipping/products`** — cria produto + variações em transação única (`201 Created`). Conflito de SKU → `409 SKU_ALREADY_EXISTS`.
- **`GET /api/admin/dropshipping/products/[id]`** — retorna detalhe completo + `counts` (`404 PRODUCT_NOT_FOUND`).
- **`PATCH /api/admin/dropshipping/products/[id]`** — edita produto e reconcilia variações por `id` (bloqueia remoção de variação com pedido vinculado com `409 VARIANT_HAS_ORDERS`).
- **`PATCH /api/admin/dropshipping/products/[id]/active`** — body `{ active: boolean }` — alterna status rapidamente.
- **`DELETE /api/admin/dropshipping/products/[id]`** — exclui fisicamente **somente** se `supplierOrders === 0 && listingItems === 0 && savedFavorites === 0`. Caso contrário, `409 PRODUCT_HAS_LINKS` com `{ counts }`.

## 2. Upload de Imagem
- **`POST /api/admin/dropshipping/uploads/image`** — `multipart/form-data` com campo `file` (`JPG`/`PNG`/`WebP`, `<= 5 MB`, magic bytes validados), grava na pasta `"dropshipping"` e registra `ADMIN_DROPSHIPPING_IMAGE_UPLOADED`. Retorna `{ url, key, sizeBytes, mimeType }`.

## 3. Importação em Massa
- **`GET /api/admin/dropshipping/import/template?format=xlsx|csv`** — retorna download do modelo oficial com exemplos e proteção contra Formula Injection.
- **`POST /api/admin/dropshipping/import/preview`** — `multipart/form-data` com `file` (`.xlsx`/`.csv`, `<= 5 MB`). Retorna `{ rows, summary: { createCount, updateCount, errorCount }, errors }`.
- **`POST /api/admin/dropshipping/import/confirm`** — body `{ rows: ParsedRow[] }` — executa upsert transacional de produtos e variações (`supplierSku` / `variantSku`) sem apagar variações vinculadas a pedidos. Retorna `{ createdProducts, updatedProducts, createdVariants, updatedVariants }`.

## 4. Fornecedores e Chaves PIX (`Cadastrar fornecedor`)
- **`GET /api/admin/dropshipping/suppliers`** — lista todos os fornecedores (`brandKey`, `brandName`, `pixKey`, `merchantName`, `merchantCity`, `active`, `createdAt`, `updatedAt`).
- **`POST /api/admin/dropshipping/suppliers`** — cria fornecedor; deriva `brandKey = normalizeBrandKey(brandName)`. Duplicado → `409 BRAND_KEY_ALREADY_EXISTS`.
- **`PATCH /api/admin/dropshipping/suppliers/[id]`** — edita fornecedor/chave PIX ou alterna `active`.
