# Regression Watch: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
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
| W001 | `_reversa_forward/005-dropshipping-product-detail/requirements.md#4` (RN-01, RF-06) | `/dropshipping/[id]` e `GET /api/dropshipping/products/[id]` exigem sessão autenticada (`DEMO` ou `ACTIVE`), validam UUID e exibem estado amigável `404` com `"Voltar para Catálogo"` para itens inexistentes ou `active = false`. | `presença` | Exibição de produto inativo ou erro 500 ao informar UUID inválido na rota. |
| W002 | `_reversa_forward/005-dropshipping-product-detail/requirements.md#4` (RN-02, RF-02, RF-04) | Imagens de variações ficam consolidadas em `supplier_products.image_urls` / `main_image_url`, sem coluna nem campo `imageUrl` exclusivo em `SupplierVariantInventory`. | `ausência` | Retorno de `imageUrl` exclusivo por variação no modelo de dados ou tabela da UI de Dropshipping. |
| W003 | `_reversa_forward/005-dropshipping-product-detail/requirements.md#4` (RN-03, RN-04, RF-05) | Na página `/dropshipping/[id]`, o botão principal `"Adicionar aos anúncios"` direciona para `/gerenciamento/anuncios?dropshippingProductId=[id]`, o botão coração alterna diretamente `Meus Favoritos` sem modal e o carrossel inclui botão para baixar imagens em tamanho original, sem botão de pedido ao fabricante. | `presença` | Abertura de modal ao clicar no coração dentro de `/dropshipping/[id]`, ausência do download original ou surgimento de botão `"Criar Pedido"`. |
| W004 | `_reversa_forward/005-dropshipping-product-detail/requirements.md#5` (RF-01, RF-03) | Cards de `/dropshipping` abrem `/dropshipping/[id]` na mesma aba com botão `"Voltar para Catálogo"`, exibindo descrição completa, `Marca`, `NCM`, `Peso (kg)` e `Altura/Largura/Comprimento Embalagem (cm)` sem truncamento. | `presença` | Abertura forçada em nova aba nos cards ou descrição cortada com `line-clamp` na página individual. |

## 3. Histórico de re-extrações

### Re-extração 2026-12-16 15:54

| ID | Veredito | Observação |
|----|----------|------------|
| W001 | 🟢 verde | Confirmado em `_reversa_sdd/catalogo-e-favoritos-dropshipping/requirements.md` (`/dropshipping/[id]`, `GET /api/dropshipping/products/[id]`, filtro `active = true` e `404` amigável). |
| W002 | 🟢 verde | Confirmado em `_reversa_sdd/domain.md#RN-DRP-02` e `architecture.md#2` (migration `0007`, imagens em `mainImageUrl`/`imageUrls` sem `imageUrl` por variação). |
| W003 | 🟢 verde | Confirmado em `catalogo-e-favoritos-dropshipping/design.md` (`?dropshippingProductId=`, coração direto sem modal na página individual e `ProductImageCarousel` com download original). |
| W004 | 🟢 verde | Confirmado em `catalogo-e-favoritos-dropshipping/requirements.md` (abertura na mesma aba, `"← Voltar para Catálogo"`, descrição completa e ficha técnica/embalagem). |

## 4. Arquivadas

> Vazio.
