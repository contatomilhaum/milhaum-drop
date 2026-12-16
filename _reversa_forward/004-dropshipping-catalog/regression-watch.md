# Regression Watch: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Cenário: Greenfield (`prd.md` + `_reversa_sdd/sdd/dropshipping-catalog.md`; sem código legado pré-existente)

## 1. Watch principal (Regras 🟢 confirmadas do legado)

> Vazio — não há regras 🟢 extraídas de código pré-existente nesta rodada greenfield.

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|

## 2. Observações (sem peso de regressão até futura extração `/reversa`)

> Os itens abaixo refletem requisitos originados da spec SDD e dos esclarecimentos confirmados na sessão `2026-12-16`. Ganharão peso de regressão quando uma extração `/reversa` futura os confirmar como 🟢 sobre o código-fonte.

| ID | Origem (arquivo, seção) | Regra observada | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-01, RF-02) | A lista `"Meus Anúncios"` (`user_saved_catalog_items`) é estritamente isolada por `user_id`, com paginação fixa de `10` itens por página e busca por nome, fabricante ou `SKU` (incluindo `variant_sku`). | `presença` | Exposição de itens salvos entre usuários distintos ou paginação diferente de `10` em `"Meus Anúncios"`. |
| W002 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-02, RF-01, RF-06) | O Catálogo de Fabricantes opera sobre base própria (`supplier_products` e `supplier_variant_inventory`) com imagens segregadas no prefixo `dropshipping/` do `ObjectStorageProvider`, sem dependência runtime de API externa do WIX. | `presença` | Mistura de uploads de catálogo no prefixo `products/` ou chamada runtime síncrona ao WIX para listar catálogo. |
| W003 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-03, RF-07, RF-08) | A interface `/dropshipping` (`Catálogo` e `"Meus Anúncios"`) **não** possui botão `"Criar Pedido"`, oferecendo exclusivamente `"Criar Anúncio"` (além de `"Ver variações"` e `"Remover"`), enquanto o Registro Interno de pedidos ao fabricante é encaminhado para `Vendas > Meus Pedidos` (`005-sales-abc-orders`). | `ausência` | Botão ou fluxo direto de criação de pedido aparecendo nos cards de `/dropshipping`. |
| W004 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-04, RF-07) | Seleção de Dropshipping em `Gerenciamento > Anúncios` usa `dropshipping_product_ids` e `catalog_listing_items` (`source_type = DROPSHIPPING`) sem duplicar em `internal_products`, herdando descrição, marca, NCM, peso e dimensões quando `1` produto e mantendo galeria de até `8` imagens editável no Anúncio. | `presença` | Duplicação de produto de dropshipping em `internal_products` ou bloqueio `"Em breve"` ainda ativo em `ListingFormModal`. |
| W005 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-05) | Usuários em modo `DEMO` acessam livremente o Catálogo, `"Meus Anúncios"` e criação de Anúncios internos; a trava `ACTIVE` + `CompletarPerfil` permanece vinculada ao contrato de fronteira de `Vendas > Meus Pedidos` e publicação nos marketplaces. | `presença` | Bloqueio de usuários `DEMO` na navegação do catálogo ou adição em `"Meus Anúncios"`. |
| W006 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-06, RF-04) | Remoção de item em `"Meus Anúncios"` exige confirmação no modal `RemoverAnuncio`, recalcula a página (`N -> N - 1` ao remover o último item da página `N > 1`) e preserva Anúncios já criados em `catalog_listings`. | `presença` | Exclusão sem modal, página vazia após remoção do último item ou exclusão em cascata de `CatalogListing`. |
| W007 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-07, RF-03, RF-05) | Sanfona `"Ver variações"` exibe tabela `Variação`, `SKU` e `Estoque` destacando `"Esgotado"` em vermelho quando saldo igual a `0`, e botões assíncronos aplicam trava `"Aguarde..."` contra duplo clique. | `presença` | Variante zerada exibida como disponível ou botões permitindo submissões paralelas repetidas. |

## 3. Histórico de re-extrações

> Vazio — será preenchido quando `/reversa` for executado sobre o código implementado.

## 4. Arquivadas

> Vazio.
