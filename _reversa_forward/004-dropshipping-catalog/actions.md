# Actions: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Roadmap: `_reversa_forward/004-dropshipping-catalog/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 27 |
| Paralelizáveis (`[//]`) | 18 |
| Maior cadeia de dependência | 10 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Estender `ObjectStorageProvider` com parâmetro `folder?: "products" \| "dropshipping"` (prefixo `dropshipping/`) e suportar `folder` em `/api/management/uploads/image` | - | `[//]` | `src/lib/storage/object-storage.ts` | 🟢 | [X] |
| T002 | Adicionar enum `SupplierVariantAvailability`, modelos (`SupplierProduct`, `SupplierVariantInventory`, `UserSavedCatalogItem`, `DropshippingAuditLog`), relações em `User` e `supplierVariantId`/FKs em `CatalogListingItem` no `prisma/schema.prisma` | - | `[//]` | `prisma/schema.prisma` | 🟢 | [X] |
| T003 | Criar tipos de domínio, DTOs públicos, validadores Zod e contratos de fronteira (`SupplierOrderDraftInput`, `SupplierOrderDispatchHook`, `SupplierCatalogProvider`) em `src/modules/dropshipping/types.ts` | - | `[//]` | `src/modules/dropshipping/types.ts` | 🟢 | [X] |
| T004 | Gerar arquivo de migração `0006_dropshipping_catalog` a partir do delta do schema | T002 | - | `prisma/migrations/0006_dropshipping_catalog/migration.sql` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Criar testes unitários de armazenamento no prefixo `dropshipping/` em `ObjectStorageProvider` | T001 | `[//]` | `tests/unit/dropshipping-storage.test.ts` | 🟢 | [X] |
| T006 | Criar testes unitários do módulo Dropshipping (catálogo, busca por nome/`SKU`, `"Meus Anúncios"` 10/página, remoção com recálculo de página, isolamento por usuário) | T003 | `[//]` | `tests/unit/dropshipping-catalog.test.ts` | 🟢 | [X] |
| T007 | Estender testes unitários de Anúncios cobrindo `dropshippingProducts`, kits mistos (`OWN` + `DROPSHIPPING`) e herança `3a` (1 vs. >1 produtos) | T003 | `[//]` | `tests/unit/management-listings.test.ts` | 🟢 | [X] |
| T008 | Criar `InMemoryDropshippingRepository` e testes de integração dos endpoints `/api/dropshipping/*` e `/api/management/listings*` com dropshipping | T003 | `[//]` | `tests/integration/dropshipping-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T009 | Implementar `DropshippingAuditService` usando `anonymizeIp` sem expor dados sensíveis | T003 | `[//]` | `src/modules/dropshipping/audit.service.ts` | 🟢 | [X] |
| T010 | Implementar catálogo inicial curado idempotente e utilitário de carga/ingestão de catálogo em `src/modules/dropshipping/catalog-seed.ts` | T002, T003 | `[//]` | `src/modules/dropshipping/catalog-seed.ts` | 🟢 | [X] |
| T011 | Implementar `PrismaDropshippingRepository` (catálogo, busca por nome/`SKU`, `"Meus Anúncios"`, toggle salvar/remover, auditoria e lookup por IDs) | T002, T003 | `[//]` | `src/modules/dropshipping/prisma-dropshipping.repository.ts` | 🟢 | [X] |
| T012 | Implementar `DropshippingCatalogService` (vitrine, `"Meus Anúncios"` 10/página, recálculo de página na remoção, variação/estoque e auditoria) | T006, T009, T010, T011 | - | `src/modules/dropshipping/catalog.service.ts` | 🟢 | [X] |
| T013 | Criar módulo de composição `src/modules/dropshipping/index.ts` exportando serviços, seed e contratos públicos | T012 | - | `src/modules/dropshipping/index.ts` | 🟢 | [X] |
| T014 | Atualizar `src/modules/management/types.ts`, `prisma-management.repository.ts`, `listing.service.ts` e `index.ts` para habilitar `dropshippingProducts`, herança `3a` e `linkedProducts` de dropshipping | T007, T011 | - | `src/modules/management/listing.service.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T015 | Criar Route Handler `GET /api/dropshipping/catalog` | T008, T013 | `[//]` | `src/app/api/dropshipping/catalog/route.ts` | 🟢 | [X] |
| T016 | Criar Route Handler `GET/POST /api/dropshipping/my-listings` | T008, T013 | `[//]` | `src/app/api/dropshipping/my-listings/route.ts` | 🟢 | [X] |
| T017 | Criar Route Handler `DELETE /api/dropshipping/my-listings/[supplierProductId]` | T008, T013 | `[//]` | `src/app/api/dropshipping/my-listings/[supplierProductId]/route.ts` | 🟢 | [X] |
| T018 | Atualizar Route Handlers `/api/management/listings` e `/api/management/listings/[id]` injetando lookup de Dropshipping no `createManagementModule` | T014 | `[//]` | `src/app/api/management/listings/route.ts` | 🟢 | [X] |
| T019 | Construir `SupplierProductCard.tsx` (imagem, custo, estoque agregado, sanfona `"Ver variações"` com `"Esgotado"` em vermelho, botão toggle / `"Criar Anúncio"` / `"Remover"` sem `"Criar Pedido"` e trava `"Aguarde..."`) | T015, T016, T017 | `[//]` | `src/components/dropshipping/SupplierProductCard.tsx` | 🟢 | [X] |
| T020 | Construir `RemoverAnuncioModal.tsx` para confirmação explícita antes de excluir item de `"Meus Anúncios"` | T017 | `[//]` | `src/components/dropshipping/RemoverAnuncioModal.tsx` | 🟢 | [X] |
| T021 | Construir `DropshippingHubClient.tsx` e atualizar `src/app/dropshipping/page.tsx` (abas `"Meus Anúncios"` e `"Catálogo de Fabricantes"`, busca `Enter`+`"Limpar"`, paginação 10/página com recálculo e estados vazios) | T019, T020 | - | `src/app/dropshipping/page.tsx` | 🟢 | [X] |
| T022 | Atualizar `ListingFormModal.tsx` para habilitar a aba `Dropshipping` (produtos de `"Meus Anúncios"` e catálogo, seleção de variações, herança `3a` e kit misto) com suporte a `preselectedDropshippingProductId` | T014, T018 | `[//]` | `src/components/management/ListingFormModal.tsx` | 🟢 | [X] |
| T023 | Atualizar `ListingsManagementClient.tsx` e `src/app/gerenciamento/anuncios/page.tsx` para carregar catálogo de Dropshipping e abrir o modal quando receber `?dropshippingProductId=` | T022 | - | `src/app/gerenciamento/anuncios/page.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T024 | Refinar responsividade (`360 px`–`1440 px`) na página `/dropshipping`, sanfona de variações e orientação clara de que pedidos ao fabricante ocorrem em `Vendas > Meus Pedidos` | T021, T023 | `[//]` | `src/components/dropshipping/DropshippingHubClient.tsx` | 🟡 | [X] |
| T025 | Aplicar migração `0006_dropshipping_catalog` no PostgreSQL (Neon) e validar `npx.cmd prisma migrate status` | T004 | `[//]` | `prisma/migrations/0006_dropshipping_catalog/migration.sql` | 🟢 | [X] |
| T026 | Executar suíte completa de verificação (`npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`) após última edição de código | T005, T006, T007, T008, T024, T025 | - | `tests/integration/dropshipping-api.test.ts` | 🟢 | [X] |
| T027 | Atualizar `onboarding.md` com resultados finais de verificação | T026 | - | `_reversa_forward/004-dropshipping-catalog/onboarding.md` | 🟢 | [X] |

## Emendas

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|---|---|---|---|---|---|---|
| E001 | Renomear `"Meus Anúncios"` para `"Meus Favoritos"` em `/dropshipping`, `ListingFormModal.tsx` e mensagens de `catalog.service.ts`, e inverter os botões do card: botão principal `"Adicionar aos anúncios"` criando anúncio em `/gerenciamento/anuncios` e botão coração (preenchido quando favoritado, contorno quando vazio) alternando `"Meus Favoritos"` | T027 | - | `src/components/dropshipping/SupplierProductCard.tsx` | 🟢 | [X] |

## Notas de execução

<!-- Reservado para /reversa-coding registrar observações de execução. -->

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-to-do` | reversa |
