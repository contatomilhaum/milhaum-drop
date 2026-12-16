# Construtor de Anúncios — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Units `gestao-de-produtos-proprios` e `catalogo-e-favoritos-dropshipping` disponíveis no banco (`InternalProduct`, `SupplierProduct`)
- [ ] Tabelas `catalog_listings`, `catalog_listing_items` e `management_audit_logs` migradas

## Tarefas

- [ ] T-01, Definir schemas e tipos de composição híbrida `OWN` + `DROPSHIPPING` e limite de 8 imagens
  - Origem no legado: `src/modules/management/types.ts`
  - Critério de pronto: `createListingSchema` valida canais, imagens (<= 8) e discriminador `sourceType`
  - Confiança: 🟢

- [ ] T-02, Implementar `ListingService` (`loadAndValidateOwnItems`, `loadAndValidateDropshippingItems`, custos de kit, CRUD e `setConnectionStatus`)
  - Origem no legado: `src/modules/management/listing.service.ts:46-940`
  - Critério de pronto: Soma ponderada de custos funcionando em kits e herança aplicada em anúncios de 1 item
  - Confiança: 🟢

- [ ] T-03, Expor Route Handlers `/api/management/listings/**` e UI `/gerenciamento/anuncios` com suporte a `?dropshippingProductId=`
  - Origem no legado: `src/app/api/management/listings/**`, `src/components/management/ListingsManagementClient.tsx`, `ListingFormModal.tsx`
  - Critério de pronto: Modal cria anúncios mistos, conecta/desconecta status local e abre pré-preenchido via URL de dropshipping
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Anúncio simples herdando dados de produto próprio e cálculo de custo
- [ ] TT-02, Anúncio em kit combinando `OWN` + `DROPSHIPPING` e rejeição de > 8 imagens
- [ ] TT-03, Transição de status `NOT_CONNECTED` → `CONNECTED` via `setConnectionStatus`

## Ordem Sugerida
1. T-01 e T-02 estruturam validação e regra de composição no serviço.
2. T-03 expõe endpoints HTTP e fluxo visual no front-end.

## Lacunas Pendentes (🔴)
- Implementação de `ListingPublicationHook` real integrada ao `MarketplaceTokenManager` (publicação multicanal).
