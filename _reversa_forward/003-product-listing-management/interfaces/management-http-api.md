# Contrato de Interface: API HTTP `/api/management/*`

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Tipo: HTTP REST (JSON, Multipart FormData, Download `.xlsx`/`.csv`)
> Autenticação: Cookie de sessão `HttpOnly` obrigatório (`requireApiSession`) em todas as rotas; isolamento estrito por `user.id`.

## 1. Endpoints de Produtos (Etapa 1)

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/api/management/products?q=&page=1&pageSize=10` | Lista produtos ativos do usuário com busca por `internalSku` ou `title` e paginação (`10`, `25`, `50`). |
| `POST` | `/api/management/products` | Cria Produto Interno (`internalSku`, `title`, `costPrice` obrigatórios; `extraCost`, `imageUrl`, `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm` opcionais). Retorna `201`. |
| `PATCH` | `/api/management/products/[id]` | Atualiza Produto Interno do usuário; valida unicidade de `internalSku` (`409 PRODUCT_SKU_CONFLICT`). |
| `DELETE` | `/api/management/products/[id]` | Exclui logicamente (`deletedAt`). Se vinculado a Anúncios ativos e `confirmUnlink !== true`, retorna `409 PRODUCT_LINKED_TO_LISTINGS` com contagem; com `confirmUnlink: true`, desvincula em transação e realiza soft delete. |

## 2. Endpoints de Planilha e Mídia

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/api/management/products/import/template?format=xlsx\|csv` | Gera e devolve arquivo modelo oficial com cabeçalhos padrão e sanitização anti-formula injection. |
| `POST` | `/api/management/products/import/preview` | Recebe `multipart/form-data` com campo `file` (`.xlsx` ou `.csv`, `<= 5 MB`). Valida cabeçalhos, linhas, formatos numéricos e detecta SKUs já existentes sem gravar dados. |
| `POST` | `/api/management/products/import/confirm` | Recebe linhas validadas (ou arquivo + `duplicatePolicy`: `"UPSERT" \| "SKIP"`). Executa criação/atualização transacional e retorna `{ createdCount, updatedCount, skippedCount }`. |
| `POST` | `/api/management/uploads/image` | Recebe `multipart/form-data` com campo `file` (`image/jpeg`, `image/png`, `image/webp`, `<= 5 MB`, validado por magic bytes) e envia ao `ObjectStorageProvider`, retornando `201 { url, sizeBytes, mimeType }`. |

### Erros padronizados
- `400 VALIDATION_ERROR`: campos inválidos, URL insegura, arquivo maior que 5 MB, extensão/magic bytes não suportados ou planilha malformada.
- `401 UNAUTHORIZED`: sessão ausente ou expirada.
- `404 PRODUCT_NOT_FOUND` / `LISTING_NOT_FOUND`: registro inexistente ou pertencente a outro usuário.
- `409 PRODUCT_SKU_CONFLICT`: `SKU Interno` já cadastrado pelo usuário.
- `409 PRODUCT_LINKED_TO_LISTINGS`: exclusão de produto vinculado a anúncios sem `confirmUnlink: true`.
- `503 STORAGE_NOT_CONFIGURED` / `502 STORAGE_UPLOAD_FAILED`: falha ou ausência de configuração do storage externo em produção.

## 3. Endpoints de Anúncios (Etapa 2)

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/api/management/listings?q=&status=&page=1&pageSize=10` | Lista Anúncios ativos do usuário com produtos vinculados resumidos, custo total calculado e status (`NOT_CONNECTED` / `CONNECTED`). |
| `POST` | `/api/management/listings` | Cria Anúncio em estado inicial `NOT_CONNECTED` com `ownProducts` (`dropshippingProductIds: []` validado). Aplica herança automática se `totalItems === 1` e valida campos do kit quando `totalItems > 1`. |
| `PATCH` | `/api/management/listings/[id]` | Atualiza Anúncio e lista de produtos vinculados; reavalia regra de herança 1 vs. N produtos. |
| `POST` | `/api/management/listings/[id]/connect` | Valida completude do Anúncio (título, preço de venda, estoque >= 0, ao menos 1 produto) e altera `status` entre `NOT_CONNECTED` e `CONNECTED` (mockup desta entrega acionando `ListingPublicationHook`). |
| `DELETE` | `/api/management/listings/[id]` | Exclui logicamente (`deletedAt`) o Anúncio mantendo produtos intactos. |