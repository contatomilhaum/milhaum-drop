# Contrato HTTP: Detalhes do Produto Dropshipping (`/api/dropshipping/products/[id]`)

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`
> Autenticação: Obrigatória (`requireApiSession`, acessível em `DEMO` e `ACTIVE`).

## 1. `GET /api/dropshipping/products/[id]`

Retorna os detalhes completos de um produto ativo do Catálogo de Fabricantes (`active = true`), incluindo sua galeria consolidada (`mainImageUrl` e `imageUrls`), ficha técnica/embalagem, variações (sem `imageUrl` por variação) e se o produto está salvo em `Meus Favoritos` do usuário autenticado.

- **Path param:** `id` (UUID do `SupplierProduct`)
- **Response `200 OK`:**
```json
{
  "product": {
    "id": "uuid",
    "supplierName": "Fabricante TermoSul",
    "supplierSku": "TSL-GAR-500",
    "title": "Garrafa Térmica Inox Parede Dupla 500ml",
    "description": "Descrição completa...",
    "mainImageUrl": "/uploads/dropshipping/samples/tsl-gar-1.png",
    "imageUrls": [
      "/uploads/dropshipping/samples/tsl-gar-1.png",
      "/uploads/dropshipping/samples/tsl-gar-2.png"
    ],
    "baseCostPrice": 32.9,
    "brand": "TermoSul",
    "ncm": "96170010",
    "weightKg": 0.34,
    "heightCm": 25,
    "widthCm": 8,
    "lengthCm": 8,
    "hasVariants": true,
    "variationAttributes": [{ "name": "Cor", "values": ["Preto Fosco", "Branco Neve", "Azul Marinho"] }],
    "stockQuantity": 42,
    "trackQuantity": true,
    "stockSummaryLabel": "42 un. (2/3 variações)",
    "inStock": true,
    "isSavedInMyListings": false,
    "savedAt": null,
    "variants": [
      {
        "id": "uuid",
        "variantName": "Preto Fosco",
        "variantSku": "TSL-GAR-500-PRT",
        "attributes": { "Cor": "Preto Fosco" },
        "costPrice": 32.9,
        "trackQuantity": true,
        "quantity": 28,
        "availabilityStatus": "IN_STOCK",
        "stockDisplay": "28",
        "inStock": true
      }
    ]
  }
}
```
- **Erros:**
  - `400 VALIDATION_ERROR`: `id` não é um UUID válido.
  - `401 UNAUTHENTICATED`: sessão ausente ou expirada.
  - `404 SUPPLIER_PRODUCT_NOT_FOUND`: produto não existe ou está inativo (`active = false`).

## 2. Atualização nos DTOs existentes (`GET /api/dropshipping/catalog` e `/api/dropshipping/my-listings`)

- Conforme decisão `2b`, os objetos dentro de `variants[]` não retornam mais `imageUrl`; todas as imagens do produto (incluindo fotos das variações) são consolidadas em `mainImageUrl` e `imageUrls` do objeto pai (`PublicSupplierProductDto`).
