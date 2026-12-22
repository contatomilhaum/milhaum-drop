# Regression Watch: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`

## Itens em vigilância

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_forward/010-admin-dropshipping-catalog/requirements.md` (`RN-06`, `RF-07`) | Exclusão física em `DELETE /api/admin/dropshipping/products/[id]` só é permitida quando `supplierOrders === 0 && listingItems === 0 && savedFavorites === 0`; caso contrário retorna HTTP `409 PRODUCT_HAS_LINKS`. | `presença` | Produto com anúncio, favorito ou pedido vinculado sendo removido fisicamente. |
| W002 | `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-DRP-02`) | Galeria unificada limitada a `8` imagens válidas (JPG/PNG/WebP `<= 5 MB`), sem imagem exclusiva por variação. | `presença` | Aceitação de `9+` imagens ou reintrodução de `imageUrl` em variação. |
| W003 | `_reversa_forward/010-admin-dropshipping-catalog/requirements.md` (`RN-07`, `RN-08`) | `supplier_brand_pix_keys` usa `normalizeBrandKey` e nunca grava chave PIX completa em `admin_audit_logs.metadata` (apenas `pixKeyMasked`). | `presença` | Chave PIX completa aparecendo em `admin_audit_logs` ou falha de match com o módulo de Vendas. |

## Histórico de re-extrações

> Inicialmente vazio.

## Arquivadas

> Inicialmente vazio.
