# Regression Watch: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Cenário: Greenfield (`prd.md` + `_reversa_sdd/sdd/product-listing-management.md`; sem código legado pré-existente)

## 1. Watch principal (Regras 🟢 confirmadas do legado)

> Vazio — não há regras 🟢 extraídas de código pré-existente nesta rodada greenfield.

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|

## 2. Observações (sem peso de regressão até futura extração `/reversa`)

> Os itens abaixo refletem requisitos originados da spec SDD e dos esclarecimentos confirmados na sessão `2026-12-15`. Ganharão peso de regressão quando uma extração `/reversa` futura os confirmar como 🟢 sobre o código-fonte.

| ID | Origem (arquivo, seção) | Regra observada | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-01, RF-01, RF-02) | Etapa 1 (`InternalProduct` e `/gerenciamento/produtos`) não possui colunas, seletores nem vínculos com marketplaces; apenas `internalSku`, `title` e `costPrice >= 0` são obrigatórios. | `ausência` | Campo ou coluna obrigatória de marketplace aparecendo no cadastro/tabela de Produtos. |
| W002 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-05, RF-02) | `internal_sku` é único por `user_id` entre produtos ativos (`deleted_at IS NULL` via `internal_products_active_sku_uniq`), permitindo reutilizar SKU após exclusão segura. | `presença` | Dois produtos ativos do mesmo usuário com mesmo `internal_sku` ou erro ao recadastrar SKU excluído. |
| W003 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-02, RF-04) | `CatalogListing` modela explicitamente `own_product_ids` e `dropshipping_product_ids` sincronizados com `catalog_listing_items`; seleção de dropshipping permanece preparada/bloqueada até `004-dropshipping-catalog`. | `presença` | Remoção das colunas/listas de produtos ou aceitação sem validação de IDs inexistentes de dropshipping antes da `004`. |
| W004 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-03, RF-05) | Anúncio com 1 único produto vinculado herda automaticamente `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm` (e `imageUrl` quando ausente), permitindo edição no Produto ou Anúncio; com > 1 produto, libera preenchimento manual e calcula `totalProductCost` somado. | `presença` | Anúncio unitário nascendo sem atributos do produto ou kit herdando dados de um único item arbitrário. |
| W005 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-06, RF-03) | Importação `.xlsx`/`.csv` (<= 5 MB) neutraliza prefixos de formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`), reporta erros linha a linha sem gravar no `/import/preview` e aplica escolha explícita `UPSERT` ou `SKIP` no `/import/confirm`. | `presença` | Gravação parcial durante preview ou sobrescrita silenciosa de SKUs existentes sem escolha explícita. |
| W006 | `_reversa_forward/003-product-listing-management/requirements.md#5` (RF-02, RNF Segurança) | Upload de imagem valida magic bytes (`image/jpeg`, `image/png`, `image/webp`) e limite de 5 MB, e URLs externas bloqueiam protocolos não HTTP/HTTPS e hosts locais/privados (anti-SSRF). | `presença` | Upload aceitando SVG/HTML disfarçado ou URL aceitando `javascript:` / `127.0.0.1`. |
| W007 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-04, RF-06) | Anúncio conclui com status inicial `NOT_CONNECTED` (`Não conectado`) e botão mockup `Conectar` (`POST /api/management/listings/[id]/connect` alterando para `CONNECTED` / `Conectado`) com `NoopListingPublicationHook`, sem disparar chamadas externas às APIs dos marketplaces nem expor fluxo contrário de importação no MVP. | `ausência` | Retorno de `DRAFT`/`READY_FOR_INTEGRATION`, requisição HTTP externa de publicação em `/api/management/listings*` ou modal de importação reversa nesta entrega. |
| W008 | `_reversa_forward/003-product-listing-management/requirements.md#4` (RN-07, RF-07) | Exclusão de Produto vinculado a Anúncios ativos exige `confirmUnlink: true` (`409 PRODUCT_LINKED_TO_LISTINGS` caso ausente) e usa soft delete (`deletedAt`), preservando integridade referencial e histórico futuro. | `presença` | Exclusão silenciosa sem aviso quando vinculado a anúncio ou `DELETE` físico destruindo referência. |
| W009 | `_reversa_forward/003-product-listing-management/requirements.md#9` (Reabertura `1a`, `3c`) | Produtos suportam `variationAttributes` e variantes (`ProductVariant` com `variant_sku` único via `product_variants_active_sku_uniq`, custo/extra opcional herdando do pai e importação em lote via `sku_pai` + `variacao_atributos`). | `presença` | Colisão de SKU entre produtos e variações ou ausência de suporte a `sku_pai` na importação. |
| W010 | `_reversa_forward/003-product-listing-management/requirements.md#9` (Reabertura `2a`, Kit multi-variação) | Na escolha de produtos do Anúncio, o Produto nunca desaparece da lista ao ser adicionado, permitindo montar Kits com o mesmo produto em variações distintas, ou anúncios unitários com preço de venda e estoque por variação. | `presença` | Produto sumindo da lista de escolha após adicionado 1 vez ou impossibilidade de repetir o mesmo produto em variações diferentes no Kit. |
| W011 | `_reversa_forward/003-product-listing-management/requirements.md#9` (Reabertura `4b`, `5a`) | Anúncios aceitam galeria ordenada de até 8 imagens (`image_urls`) sem herdar imagem do Produto, e os campos de dimensões exibem `Altura Embalagem (cm)`, `Largura Embalagem (cm)` e `Comprimento Embalagem (cm)`. | `presença` | Limite diferente de 8 imagens, herança automática de foto do produto ou rótulos sem `Embalagem`. |
| W012 | `_reversa_forward/003-product-listing-management/requirements.md#5` (`RF-06`) | Todo Anúncio é criado diretamente como `NOT_CONNECTED` (`Não conectado`), sem estados `Rascunho` ou `Pronto para integrar`; a ação `Conectar` opera em mockup alternando para `CONNECTED` (`Conectado`) até a entrega do fluxo de publicação real. | `presença` | Exibição de `Rascunho`, `Pronto para integrar` ou botão `Marcar pronto` na interface/API. |

## 3. Histórico de re-extrações

> Vazio — será preenchido quando `/reversa` for executado sobre o código implementado.

## 4. Arquivadas

> Vazio.