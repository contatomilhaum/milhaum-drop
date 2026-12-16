# Catálogo e Favoritos de Dropshipping — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Tabelas `supplier_products`, `supplier_variant_inventory`, `user_saved_catalog_items` e `dropshipping_audit_logs` migradas (`0006` e `0007`)
- [ ] Pasta `dropshipping` suportada em `ObjectStorageProvider`

## Tarefas

- [ ] T-01, Modelar schema de catálogo de fabricantes sem `image_url` por variação (`main_image_url` + `image_urls` unificados) e tabela `user_saved_catalog_items`
  - Origem no legado: `prisma/schema.prisma`, migrations `0006` e `0007`
  - Critério de pronto: Variações armazenam SKU/atributos/disponibilidade e todas as fotos residem em `SupplierProduct.mainImageUrl` e `SupplierProduct.imageUrls`
  - Confiança: 🟢

- [ ] T-02, Implementar `DropshippingCatalogService` e `catalog-seed.ts`
  - Origem no legado: `src/modules/dropshipping/catalog.service.ts`, `catalog-seed.ts`, `prisma-dropshipping.repository.ts`
  - Critério de pronto: Catálogo global, Meus Favoritos (10/página + clamping), detalhe individual e consulta para `ListingBuilder` operando
  - Confiança: 🟢

- [ ] T-03, Expor APIs `/api/dropshipping/{catalog,my-listings,my-listings/[supplierProductId],products/[id]}`
  - Origem no legado: `src/app/api/dropshipping/**`
  - Critério de pronto: Endpoints autenticados retornando DTOs validados e tratando 400/404 adequadamente
  - Confiança: 🟢

- [ ] T-04, Implementar UI `/dropshipping` (abas "Catálogo Geral" e "Meus Favoritos", botão `"Adicionar aos anúncios"` + coração) e `/dropshipping/[id]` (`ProductImageCarousel` + download original)
  - Origem no legado: `src/app/dropshipping/**`, `src/components/dropshipping/*`
  - Critério de pronto: Navegação na mesma aba, retorno `"← Voltar para Catálogo"` e download em resolução original funcionais
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Toggle "Meus Favoritos", paginação fixa em 10/página e clamping após remoção
- [ ] TT-02, `getProductDetail` retornando galeria unificada para item ativo e HTTP 404 para inativo
- [ ] TT-03, Exposição correta de produtos de dropshipping para criação de anúncio no módulo `management`

## Ordem Sugerida
1. T-01 consolida o modelo de dados unificado.
2. T-02 e T-03 constroem serviço, seed e endpoints.
3. T-04 entrega o hub de catálogo, favoritos e página de detalhes.

## Lacunas Pendentes (🔴)
- Implementação da integração `SupplierOrderFulfillmentBoundary` no módulo futuro `Vendas > Meus Pedidos`.
