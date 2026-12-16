# Contrato Externo/HTTP: API de Dropshipping (`/api/dropshipping/*`)

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Autenticação: Obrigatória em todos os endpoints via cookie de sessão (`requireSession`). Usuários em modo `DEMO` e `ACTIVE` possuem acesso a estes endpoints (`RN-05`).

## 1. `GET /api/dropshipping/catalog`
Lista os produtos ativos do Catálogo de Fabricantes com paginação, busca por nome/`SKU` e marcação `isSavedInMyListings` para o usuário autenticado.

- **Query params:**
  - `q` (string, opcional): busca case-insensitive em `title`, `supplierName`, `supplierSku` e `variants.variantSku`
  - `page` (inteiro `>= 1`, padrão `1`)
  - `pageSize` (`10 | 25 | 50`, padrão `10`)
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "uuid",
      "supplierName": "Fabricante Alfa",
      "supplierSku": "FAB-001",
      "title": "Garrafa Térmica Inox 500ml",
      "description": "Texto opcional do fabricante",
      "mainImageUrl": "https://.../dropshipping/...",
      "imageUrls": ["https://.../dropshipping/..."],
      "baseCostPrice": 32.9,
      "brand": "Alfa",
      "ncm": "96170010",
      "weightKg": 0.35,
      "heightCm": 24,
      "widthCm": 8,
      "lengthCm": 8,
      "hasVariants": true,
      "variationAttributes": [{ "name": "Cor", "values": ["Preto", "Branco"] }],
      "stockQuantity": 28,
      "trackQuantity": true,
      "isSavedInMyListings": true,
      "variants": [
        {
          "id": "uuid",
          "variantSku": "FAB-001-PRT",
          "variantName": "Preto",
          "attributes": { "Cor": "Preto" },
          "costPrice": 32.9,
          "trackQuantity": true,
          "quantity": 28,
          "availabilityStatus": "IN_STOCK",
          "imageUrl": null
        }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 10,
  "totalPages": 1
}
```
- **Erros:** `401 UNAUTHENTICATED`.

## 2. `GET /api/dropshipping/my-listings`
Lista os produtos salvos pelo usuário autenticado em `"Meus Anúncios"` (`RN-01`, `RF-02`).

- **Query params:**
  - `q` (string, opcional): busca em `title`, `supplierName`, `supplierSku` e `variants.variantSku`
  - `page` (inteiro `>= 1`, padrão `1`)
  - `pageSize` (fixo em `10` por padrão para `"Meus Anúncios"`, aceitando `10` via query)
- **Response `200 OK`:** Mesmo payload paginado de `PublicSupplierProductDto` (`isSavedInMyListings: true`), mais campo `savedAt` ISO 8601 e `totalAllSaved` (total global sem filtro, útil para diferenciar estado vazio sem itens de estado vazio por busca).
- **Erros:** `401 UNAUTHENTICATED`.

## 3. `POST /api/dropshipping/my-listings`
Adiciona um produto ativo do Catálogo de Fabricantes à lista `"Meus Anúncios"` do usuário autenticado. Operação idempotente (`upsert` em `UserSavedCatalogItem`).

- **Request Body:**
```json
{
  "supplierProductId": "uuid"
}
```
- **Response `200 OK` / `201 Created`:**
```json
{
  "saved": true,
  "supplierProductId": "uuid",
  "item": { "...PublicSupplierProductDto..." }
}
```
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` (produto inexistente ou inativo).

## 4. `DELETE /api/dropshipping/my-listings/[supplierProductId]`
Remove o vínculo do produto em `"Meus Anúncios"` para o usuário autenticado (preservando Anúncios já montados em `catalog_listings`, conforme `RN-06`).

- **Response `200 OK`:**
```json
{
  "removed": true,
  "supplierProductId": "uuid"
}
```
- **Erros:** `400 VALIDATION_ERROR` (UUID inválido), `401 UNAUTHENTICATED`, `404 NOT_FOUND` (item não salvo na lista do usuário).
