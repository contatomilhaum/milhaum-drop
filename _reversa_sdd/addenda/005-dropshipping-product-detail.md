# Adendo de Entrega: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16T15:37:00-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-16.

Superado pela re-extração de 2026-12-16.

## Resumo da entrega

Foi entregue a **Página Individual de Produto do Catálogo de Dropshipping** (`/dropshipping/[id]`) e o endpoint autenticado `GET /api/dropshipping/products/[id]` do **milhaum**, estendendo `004-dropshipping-catalog`. Conforme os esclarecimentos da sessão `2026-12-16`, os cards do Catálogo de Fabricantes e de `Meus Favoritos` passam a abrir `/dropshipping/[id]` na mesma aba (por clique na imagem, no título ou em `Ver detalhes →`) com botão `← Voltar para Catálogo`; todas as imagens (inclusive as das variações) foram unificadas na galeria principal do `SupplierProduct` (`mainImageUrl` e `imageUrls`), removendo a coluna `image_url` de `supplier_variant_inventory` (migração `0007_dropshipping_unified_gallery`); e a página exibe carrossel interativo com miniaturas e setas, botões **Baixar imagem original** e **Baixar todas**, descrição completa, ficha técnica/embalagem (`Marca`, `NCM`, `Peso (kg)`, `Altura/Largura/Comprimento Embalagem (cm)`), grade completa de variações, botão principal **Adicionar aos anúncios** e coração com alternância direta de **Meus Favoritos** (sem modal na página de detalhes). Todas as **20 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4-escopo-in` | `componente-novo` | Módulo Dropshipping ampliado com página individual dedicada `/dropshipping/[id]` acessível na mesma aba a partir de `/dropshipping`, com carrossel de imagens, download original, descrição integral, ficha técnica/embalagem e atalhos para `Meus Favoritos` e criação de Anúncio. |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#6-requisitos-funcionais` | `componente-novo` | Implementados acesso via cards na mesma aba com `Voltar para Catálogo` (`RF-01`), carrossel interativo de galeria unificada (`RF-02`), exibição completa de descrição e ficha técnica (`RF-03`), grade de variações sem imagem exclusiva por variante (`RF-04`), ações `"Adicionar aos anúncios"`, coração direto e download em tamanho original (`RF-05`) e estado amigável `404` (`RF-06`). |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#8-design-e-interface` | `componente-novo` | Link `"Ver detalhes"` previsto originalmente no card concretizado em `/dropshipping/[id]` (`ProductDetailClient` + `ProductImageCarousel`) mantendo responsividade de `360 px` a `1440 px` e ausência de pedido direto ao fabricante. |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#9-modelo-de-dados` | `componente-novo` | Migração `0007_dropshipping_unified_gallery` aplicada no PostgreSQL Neon consolidando quaisquer imagens de variantes em `supplier_products.image_urls` e removendo `image_url` de `supplier_variant_inventory` (`2b`). |
| `_reversa_sdd/sdd/product-listing-management.md` | `#6-requisitos-funcionais` | `componente-novo` | `ListingService` ajustado para resolver `imageUrl` de itens `DROPSHIPPING` diretamente da galeria principal do `SupplierProduct` (`mainImageUrl` / `imageUrls`), alinhado à remoção de imagem exclusiva por variação. |

## Regras sob vigilância

- `W001`, `W002`, `W003`, `W004` *(observações greenfield sem peso de regressão até futura re-extração `/reversa`)* — detalhes em `_reversa_forward/005-dropshipping-product-detail/regression-watch.md`.

## Fontes

- `_reversa_forward/005-dropshipping-product-detail/legacy-impact.md`
- `_reversa_forward/005-dropshipping-product-detail/regression-watch.md`
- `_reversa_forward/005-dropshipping-product-detail/requirements.md`
- `_reversa_forward/005-dropshipping-product-detail/progress.jsonl`
