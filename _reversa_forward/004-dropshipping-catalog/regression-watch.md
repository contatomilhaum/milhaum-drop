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
| W001 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-01, RF-02) | A lista `"Meus Favoritos"` (`user_saved_catalog_items`, renomeada de `"Meus Anúncios"` na Emenda `E001`) é estritamente isolada por `user_id`, com paginação fixa de `10` itens por página e busca por nome, fabricante ou `SKU` (incluindo `variant_sku`). | `presença` | Exposição de itens salvos entre usuários distintos ou paginação diferente de `10` em `"Meus Favoritos"`. |
| W002 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-02, RF-01, RF-06) | O Catálogo de Fabricantes opera sobre base própria (`supplier_products` e `supplier_variant_inventory`) com imagens segregadas no prefixo `dropshipping/` do `ObjectStorageProvider`, sem dependência runtime de API externa do WIX. | `presença` | Mistura de uploads de catálogo no prefixo `products/` ou chamada runtime síncrona ao WIX para listar catálogo. |
| W003 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-03, RF-07, RF-08, Emenda `E001`, `005`) | A interface `/dropshipping` (`Catálogo` e `"Meus Favoritos"`) **não** possui botão `"Criar Pedido"`, oferecendo `"Adicionar aos anúncios"` (botão principal), toggle coração (`Meus Favoritos`) e `"Ver detalhes"` para `/dropshipping/[id]`, enquanto o Registro Interno de pedidos ao fabricante é encaminhado para `Vendas > Meus Pedidos` (`005-sales-abc-orders`). | `ausência` | Botão ou fluxo direto de criação de pedido aparecendo nos cards de `/dropshipping`. |
| W004 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-04, RF-07) | Seleção de Dropshipping em `Gerenciamento > Anúncios` usa `dropshipping_product_ids` e `catalog_listing_items` (`source_type = DROPSHIPPING`) sem duplicar em `internal_products`, herdando descrição, marca, NCM, peso e dimensões quando `1` produto e mantendo galeria de até `8` imagens editável no Anúncio. | `presença` | Duplicação de produto de dropshipping em `internal_products` ou bloqueio `"Em breve"` ainda ativo em `ListingFormModal`. |
| W005 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-05, Emenda `E001`) | Usuários em modo `DEMO` acessam livremente o Catálogo, `"Meus Favoritos"` e criação de Anúncios internos; a trava `ACTIVE` + `CompletarPerfil` permanece vinculada ao contrato de fronteira de `Vendas > Meus Pedidos` e publicação nos marketplaces. | `presença` | Bloqueio de usuários `DEMO` na navegação do catálogo ou adição em `"Meus Favoritos"`. |
| W006 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-06, RF-04) | Remoção de item na aba `"Meus Favoritos"` exige confirmação no modal `RemoverAnuncioModal`, recalcula a página (`N -> N - 1` ao remover o último item da página `N > 1`) e preserva Anúncios já criados em `catalog_listings`. | `presença` | Exclusão sem modal na aba `"Meus Favoritos"`, página vazia após remoção do último item ou exclusão em cascata de `CatalogListing`. |
| W007 | `_reversa_forward/004-dropshipping-catalog/requirements.md#4` (RN-07, RF-03, RF-05) | Sanfona `"Ver variações"` exibe tabela `Variação`, `SKU` e `Estoque` destacando `"Esgotado"` em vermelho quando saldo igual a `0`, e botões assíncronos aplicam trava `"Aguarde..."` contra duplo clique. | `presença` | Variante zerada exibida como disponível ou botões permitindo submissões paralelas repetidas. |

## 3. Histórico de re-extrações

### Triagem humana 2026-12-16 15:59

| ID | Ação / Veredito | Observação |
|----|-----------------|------------|
| W001 | 🟢 verde (ajustada) | Redação atualizada para `"Meus Favoritos"` conforme Emenda `E001` (`15be512`). |
| W003 | 🟢 verde (ajustada) | Redação alinhada à Emenda `E001` (`"Adicionar aos anúncios"` + coração) e `005` (`"Ver detalhes"`), mantendo ausência de `"Criar Pedido"`. |
| W005 | 🟢 verde (ajustada) | Redação atualizada para `"Meus Favoritos"` conforme Emenda `E001`. |
| W006 | 🟢 verde (ajustada) | Alinhada referência da aba `"Meus Favoritos"` e componente `RemoverAnuncioModal`. |

### Re-extração 2026-12-16 15:54

| ID | Veredito | Observação |
|----|----------|------------|
| W001 | 🟡 amarelo | Isolamento por `user_id`, paginação fixa de 10/página e busca confirmados; rótulo `"Meus Anúncios"` foi intencionalmente renomeado para `"Meus Favoritos"` pela Emenda `E001` (`15be512`). |
| W002 | 🟢 verde | Confirmado em `_reversa_sdd/catalogo-e-favoritos-dropshipping/requirements.md` (`supplier_products`, pasta `dropshipping/` em `ObjectStorageProvider`, sem runtime WIX). |
| W003 | 🟡 amarelo | Ausência de botão `"Criar Pedido"` preservada; ações do card evoluíram intencionalmente em `E001` e `005` para `"Adicionar aos anúncios"`, botão coração (favoritos) e link `"Ver detalhes"`. |
| W004 | 🟢 verde | Confirmado em `construtor-de-anuncios/requirements.md` (`source_type = DROPSHIPPING`, sem duplicar em `internal_products`, herança e <= 8 imagens). |
| W005 | 🟡 amarelo | Acesso livre de `DEMO` ao catálogo, lista salva e anúncios internos preservado; denominação da lista atualizada para `"Meus Favoritos"` pela Emenda `E001`. |
| W006 | 🟢 verde | Confirmado em `catalogo-e-favoritos-dropshipping/requirements.md` (`RemoverAnuncioModal` na aba favoritos, clamping `N -> N - 1` e preservação de anúncios). |
| W007 | 🟢 verde | Confirmado em `catalogo-e-favoritos-dropshipping/design.md` (exibição de variações/estoque e trava `isBusy`). |

## 4. Arquivadas

> Vazio.
