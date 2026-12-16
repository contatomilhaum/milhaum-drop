# Adendo de Entrega: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16T10:37:00-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-16.

Superado pela re-extração de 2026-12-16.

## Resumo da entrega

Foi entregue o módulo **Dropshipping** do **milhaum** (`004-dropshipping-catalog`) ancorado em base própria no PostgreSQL e mídias segregadas no prefixo `dropshipping/` do `ObjectStorageProvider` (iniciando no Vercel Blob e desacoplado para migração futura ao Cloudflare R2). Em `/dropshipping`, o lojista navega pelo **Catálogo de Fabricantes**, gerencia sua curadoria pessoal **"Meus Anúncios"** (`10` itens por página, busca por nome/fabricante/SKU, sanfona `"Ver variações"` destacando `"Esgotado"` em vermelho, modal `RemoverAnuncio` com ajuste de página e trava anti-duplo clique `"Aguarde..."`) e aciona **"Criar Anúncio"** para montar Anúncios em `/gerenciamento/anuncios` via `dropshipping_product_ids` e `catalog_listing_items` (sem duplicar em Produtos Próprios, com herança editável de descrição, marca, NCM, peso e dimensões para 1 produto e soma de custos em kits mistos). Conforme decisão da sessão `2026-12-16`, não há criação de pedido ao fabricante diretamente na página do produto de Dropshipping, ficando o Registro Interno ao fabricante (com resumo copiável, trava `CompletarPerfil` e exigência `ACTIVE`) formalizado como contrato de fronteira para **`Vendas > Meus Pedidos`** (`005-sales-abc-orders`). Todas as **27 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4-escopo-in` | `componente-novo` | Módulo Dropshipping entregue em `/dropshipping` (Catálogo de Fabricantes, `"Meus Anúncios"`, sanfona de variações e atalho `"Criar Anúncio"` conectado a `Gerenciamento > Anúncios`), transferindo a geração de pedido ao fabricante da página de produto para o fluxo `Vendas > Meus Pedidos` (`RN-03`). |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#6-requisitos-funcionais` | `componente-novo` | Implementados catálogo em base própria (`RF-01`), `"Meus Anúncios"` isolado por usuário com busca e paginação de 10 itens (`RF-02`), sanfona `"Ver variações"` (`RF-03`), modal `RemoverAnuncio` com ajuste automático de página (`RF-04`), trava `"Aguarde..."` (`RF-05`), vínculo direto com `Gerenciamento > Anúncios` (`RF-07`) e fronteira sem botão `"Criar Pedido"` em `/dropshipping` (`RF-08`). |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#7-requisitos-não-funcionais` | `componente-novo` | Imagens do catálogo segregadas no prefixo `dropshipping/` do `ObjectStorageProvider` com validação anti-SSRF/magic bytes e trilha de auditoria `DropshippingAuditLog` com `anonymizeIp`; usuários `DEMO` e `ACTIVE` operam catálogo, `"Meus Anúncios"` e criação interna de anúncios (`RN-05`). |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#9-modelo-de-dados` | `componente-novo` | Migração `0006_dropshipping_catalog` aplicada criando `supplier_products`, `supplier_variant_inventory`, `user_saved_catalog_items`, `dropshipping_audit_logs` e enum `SupplierVariantAvailability`, além de `supplier_variant_id` e chaves estrangeiras em `catalog_listing_items`. |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | `#14-open-questions` | `componente-novo` | Questões `OQ-01` e `OQ-02` resolvidas na sessão `/reversa-clarify` de `2026-12-16`: base própria no PostgreSQL + Vercel Blob em `dropshipping/` (`OQ-01`), e remoção de pedido direto na página de Dropshipping com realocação do Registro Interno para `Vendas > Meus Pedidos` (`OQ-02`). |
| `_reversa_sdd/sdd/product-listing-management.md` | `#6-requisitos-funcionais` | `componente-novo` | Aba `Dropshipping` habilitada em `Gerenciamento > Anúncios` (`ListingFormModal`), consumindo `dropshipping_product_ids` e `CatalogListingItem` (`source_type = DROPSHIPPING`), suportando `?dropshippingProductId=`, herança `3a` (incluindo `description`) para 1 produto e kits mistos (`OWN` + `DROPSHIPPING`). |
| `_reversa_sdd/sdd/sales-abc-orders.md` | `#6-requisitos-funcionais` | `componente-novo` | Registrado contrato de fronteira (`SupplierOrderDraftInput`, `SupplierOrderGuardRequirement`, `SupplierOrderDispatchHook`, `SupplierStockReservationPort`) para que `Vendas > Meus Pedidos` (`005-sales-abc-orders`) implemente o Registro Interno de pedidos ao fabricante com trava `CompletarPerfil` e assinatura `ACTIVE`. |

## Regras sob vigilância

- `W001`, `W002`, `W003`, `W004`, `W005`, `W006`, `W007` *(observações greenfield sem peso de regressão até futura re-extração `/reversa`)* — detalhes em `_reversa_forward/004-dropshipping-catalog/regression-watch.md`.

## Fontes

- `_reversa_forward/004-dropshipping-catalog/legacy-impact.md`
- `_reversa_forward/004-dropshipping-catalog/regression-watch.md`
- `_reversa_forward/004-dropshipping-catalog/requirements.md`
- `_reversa_forward/004-dropshipping-catalog/progress.jsonl`


## Atualização 2026-12-16 — Emenda E001 ("Meus Favoritos" e Inversão dos Botões do Card)

- **Renomeação para `"Meus Favoritos"`:** A lista pessoal salva no módulo Dropshipping (`/dropshipping`) e a badge correspondente no seletor do `ListingFormModal` passaram a se chamar **`Meus Favoritos`** (em substituição a `"Meus Anúncios"`), evitando duplicidade conceitual com o módulo `Gerenciamento > Anúncios` (`003`).
- **Inversão dos botões em `SupplierProductCard.tsx`:**
  - O botão principal grande mantém o rótulo **`Adicionar aos anúncios`**, mas agora executa diretamente o fluxo de criação de anúncio (`/gerenciamento/anuncios?dropshippingProductId=<id>`).
  - O botão secundário passa a ser um ícone de **coração** (preenchido quando já salvo em `Meus Favoritos`, e apenas com bordas/vazio quando não salvo) responsável por adicionar ou remover o produto de **`Meus Favoritos`** (com confirmação via modal `RemoverAnuncioModal` ao remover da aba `Meus Favoritos`).
