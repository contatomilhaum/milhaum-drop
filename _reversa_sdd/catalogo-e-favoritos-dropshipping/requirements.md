# Catálogo e Favoritos de Dropshipping

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `catalogo-e-favoritos-dropshipping` entrega.

## Visão Geral
Disponibiliza o catálogo global de produtos de fabricantes (`SupplierProduct`), página individual detalhada com carrossel unificado de imagens e download em resolução original (`/dropshipping/[id]`), curadoria pessoal do seller em **"Meus Favoritos"** (`UserSavedCatalogItem`) e atalho direto para criar anúncios no módulo de gerenciamento.

## Responsabilidades
- Exibir o catálogo global de produtos ativos de dropshipping com busca por texto e marcação por usuário (`isSavedInMyListings`, `savedAt`) em `GET /api/dropshipping/catalog`. 🟢
- Exibir a página individual de detalhes (`/dropshipping/[id]`, `GET /api/dropshipping/products/[id]`) na mesma aba com botão `"Voltar para Catálogo"`, carrossel de imagens unificado, download da imagem atual/todas em tamanho original, descrição completa, dimensões e variações. 🟢
- Gerenciar a lista pessoal **"Meus Favoritos"** (`GET/POST /api/dropshipping/my-listings`, `DELETE /api/dropshipping/my-listings/[supplierProductId]`) paginada fixamente em 10 itens por página. 🟢
- Acionar criação de anúncio (`/gerenciamento/anuncios?dropshippingProductId=<id>`) diretamente do card e da página de detalhes, sem gerar pedido direto no catálogo. 🟢
- Definir contratos de fronteira (`SupplierOrder*`, `SupplierOrderFulfillmentBoundary`) preparando a integração futura com `Vendas > Meus Pedidos`. 🟢

## Regras de Negócio
- **Nomenclatura e inversão de botões (commit `15be512`):** A lista pessoal chama-se **"Meus Favoritos"**; nos cards e detalhes, o botão principal de ação executa `"Adicionar aos anúncios"` (redirecionando para criação de `CatalogListing`), enquanto o botão secundário em formato de coração (preenchido/vazio) faz toggle de favorito (`UserSavedCatalogItem`). 🟢
- **Sem pedido direto no catálogo:** O fluxo não permite gerar pedido direto pela tela do produto de dropshipping; pedidos vinculados a fornecedores pertencerão ao Registro Interno (`Vendas > Meus Pedidos`). 🟢
- **Galeria unificada sem imagem exclusiva por variação:** Desde a migration `0007`, todas as imagens ficam armazenadas em `SupplierProduct.mainImageUrl` e `SupplierProduct.imageUrls` (pasta `dropshipping/` no storage), sem `imageUrl` próprio em `SupplierVariantInventory`. 🟢
- **Paginação e clamping de favoritos:** A aba `"Meus Favoritos"` fixa `pageSize = 10` e aplica ajuste automático de página (`clamp`) quando remoções deixam a página atual vazia. 🟢
- **Acesso somente a produtos ativos:** `getProductDetail` e ações de favoritar bloqueiam produtos inativos (`active = false`) com HTTP 404. 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listagem do catálogo global com busca (`q`) e indicador `isSavedInMyListings` | Must | Retorna itens ativos (`catalog-seed` idempotente) com preço e status por usuário |
| RF-02 | Gestão de "Meus Favoritos" (adicionar, remover e listar 10/página) | Must | Toggle idempotente/seguro em `UserSavedCatalogItem` com clamping de página |
| RF-03 | Página de detalhes `/dropshipping/[id]` na mesma aba com carrossel unificado | Must | Exibe galeria, botão `"Voltar para Catálogo"`, variações e ações de favorito/anúncio |
| RF-04 | Download das imagens do carrossel em tamanho original (`handleDownloadCurrent` / `All`) | Should | Faz fetch em blob (ou abre em nova aba se CORS impedir) com nome `<sku>-<idx>.<ext>` |
| RF-05 | Integração com construtor de anúncios (`listAvailableForListingBuilder` e deep-link) | Must | Fornece produtos ativos ao `ListingFormModal` e abre criação via `?dropshippingProductId=` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Usabilidade / Resiliência | Fallback de abertura em nova aba caso CORS impeça download direto em `blob` | `src/components/dropshipping/ProductImageCarousel.tsx:27-47` | 🟢 |
| Segurança / Privacidade | `referrerPolicy="no-referrer"` nas imagens externas do catálogo e autenticação obrigatória nas rotas | `ProductImageCarousel.tsx:119`, `src/app/api/dropshipping/**` | 🟢 |
| Integridade | Pasta isolada `dropshipping/` no storage para suportar futura migração de catálogo | `src/lib/storage/object-storage.ts:21,161-165` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um seller visualizando o catálogo em /dropshipping
Quando clicar na imagem, título ou link do produto
Então navega na mesma aba para /dropshipping/<id> com botão "← Voltar para Catálogo"

Dado um produto ativo em /dropshipping/<id> com 3 imagens em mainImageUrl/imageUrls
Quando o usuário clicar em baixar imagem atual ou baixar todas
Então o navegador dispara download do arquivo original (ou abre em nova aba como fallback CORS)

Dado um usuário na página 2 de "Meus Favoritos" com apenas 1 item restante nessa página
Quando remover esse último item via DELETE /api/dropshipping/my-listings/:supplierProductId
Então a consulta subsequente ajusta a página para 1 evitando lista vazia indevida

Dado um produto de dropshipping
Quando o usuário clicar no botão principal "Adicionar aos anúncios"
Então é direcionado para /gerenciamento/anuncios?dropshippingProductId=<id> sem gerar pedido
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Catálogo global + Detalhes `/dropshipping/[id]` + Atalho para Anúncios (RF-01, RF-03, RF-05) | Must | Fluxo central descoberto nas entregas `004` e `005` |
| Curadoria "Meus Favoritos" com paginação 10/página (RF-02) | Must | Funcionalidade core de seleção do seller |
| Download das imagens originais no carrossel (RF-04) | Should | Facilita criação externa de criativos com fallback automático |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/dropshipping/catalog.service.ts` | `DropshippingCatalogService` | 🟢 |
| `src/modules/dropshipping/types.ts` | Contratos `SupplierProduct*`, `SupplierOrder*` | 🟢 |
| `src/modules/dropshipping/catalog-seed.ts` | Seed idempotente inicial | 🟢 |
| `src/modules/dropshipping/prisma-dropshipping.repository.ts` | `PrismaDropshippingRepository` | 🟢 |
| `src/app/dropshipping/[id]/page.tsx` | Página SSR de detalhes com `requireShellSession` | 🟢 |
| `src/components/dropshipping/ProductImageCarousel.tsx` | `ProductImageCarousel`, `downloadSingleOriginalImage` | 🟢 |
