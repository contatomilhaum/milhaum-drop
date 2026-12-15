# Adendo de Entrega: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15T14:43:00-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-15.

## Resumo da entrega

Foi entregue o módulo **Gerenciamento** (`Products` e `Listings`) do **milhaum** estruturado em duas etapas distintas conforme definido nos esclarecimentos da sessão `2026-12-15`: (1) cadastro manual e em lote (`.xlsx`/`.csv`) de **Produtos Internos** em `/gerenciamento/produtos` sem qualquer vínculo com marketplaces, com suporte a imagem por URL externa validada ou upload direto em object storage (JPG/PNG/WebP até 5 MB) e características padrão opcionais (`Marca`, `NCM`, `Peso`, `Dimensões`); e (2) montagem e gestão de **Anúncios** internos em `/gerenciamento/anuncios` (`CatalogListing`) compostos por lista de produtos próprios e estrutura de lista de produtos de dropshipping já modelada e preparada para `004-dropshipping-catalog`, aplicando herança automática editável para anúncios de 1 único produto e preenchimento manual para kits com mais de 1 produto. Os anúncios concluem em estado interno `DRAFT` / `READY_FOR_INTEGRATION` com ponto de extensão `ListingPublicationHook` pronto para a etapa dedicada de publicação nos marketplaces, mantendo o fluxo contrário de importação de anúncios externos fora do MVP. Todas as **34 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4-escopo-in` | `componente-novo` | Módulo Gerenciamento entregue em duas etapas separadas (`/gerenciamento/produtos` e `/gerenciamento/anuncios`), implementando `RF-01` a `RF-07` e deixando o fluxo contrário de associação/importação de anúncios já existentes nos marketplaces fora do escopo do MVP (`RN-04`). |
| `_reversa_sdd/sdd/product-listing-management.md` | `#6-requisitos-funcionais` | `componente-novo` | Implementados cadastro/edição/busca paginada (10/25/50) de Produtos (`RF-01`, `RF-02`), importação `.xlsx`/`.csv` com pré-validação linha a linha e escolha explícita `UPSERT` ou `SKIP` (`RF-03`), criação de Anúncios multi-produto com herança 1 vs. >1 (`RF-04`, `RF-05`), prontidão `READY_FOR_INTEGRATION` via `NoopListingPublicationHook` (`RF-06`) e exclusão segura (`RF-07`), substituindo a associação reversa original. |
| `_reversa_sdd/sdd/product-listing-management.md` | `#7-requisitos-não-funcionais` | `componente-novo` | Upload de imagens protegido por validação de magic bytes (`image/jpeg`, `image/png`, `image/webp` até 5 MB) em `VercelBlobStorageProvider` (com fallback local em `development`), URLs externas validadas contra SSRF, planilhas sanitizadas contra formula injection e auditoria sem exposição de dados sensíveis (`ManagementAuditLog`). |
| `_reversa_sdd/sdd/product-listing-management.md` | `#9-modelo-de-dados` | `componente-novo` | Migração `0003_product_listing_management` aplicada criando `internal_products` (com índice parcial único `internal_products_active_sku_uniq` e `deleted_at`), `catalog_listings` (com `own_product_ids` e `dropshipping_product_ids` substituindo `MarketplaceListing` nesta etapa), `catalog_listing_items` e `management_audit_logs`. |
| `_reversa_sdd/sdd/product-listing-management.md` | `#14-open-questions` | `componente-novo` | Questões `OQ-01` e `OQ-02` resolvidas na sessão `/reversa-clarify` de `2026-12-15`: herança editável no Produto e no Anúncio quando 1 produto e preenchimento manual no Anúncio quando >1 produto (`OQ-01`), e seletor explícito `UPSERT` vs. `SKIP` na pré-validação da planilha (`OQ-02`), além de upload em object storage e estrutura preparada para dropshipping (`004`). |

## Regras sob vigilância

- `W001`, `W002`, `W003`, `W004`, `W005`, `W006`, `W007`, `W008` *(observações greenfield sem peso de regressão até futura re-extração `/reversa`)* — detalhes em `_reversa_forward/003-product-listing-management/regression-watch.md`.

## Fontes

- `_reversa_forward/003-product-listing-management/legacy-impact.md`
- `_reversa_forward/003-product-listing-management/regression-watch.md`
- `_reversa_forward/003-product-listing-management/requirements.md`
- `_reversa_forward/003-product-listing-management/progress.jsonl`