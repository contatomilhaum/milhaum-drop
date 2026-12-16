# Roadmap: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Requirements: `_reversa_forward/004-dropshipping-catalog/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature `004-dropshipping-catalog` estende a arquitetura modular do **milhaum** (Next.js 15 App Router + TypeScript + Tailwind CSS + PostgreSQL/Prisma) introduzindo o domínio isolado `src/modules/dropshipping/` e conectando-o ao módulo `src/modules/management/` já entregue em `003-product-listing-management`. O Catálogo de Fabricantes passa a residir em base de dados própria (`supplier_products` e `supplier_variant_inventory`) com imagens segregadas no prefixo `dropshipping/` do `ObjectStorageProvider` (iniciando no Vercel Blob, desacoplado para migração futura ao Cloudflare R2). Na interface `/dropshipping`, o lojista explora o Catálogo de Fabricantes, gerencia sua lista pessoal `"Meus Anúncios"` (busca, paginação de 10 itens, sanfona `"Ver variações"`, modal `RemoverAnuncio` e proteção `"Aguarde..."`) e aciona `"Criar Anúncio"`, habilitando o seletor de Dropshipping em `/gerenciamento/anuncios` com herança completa de atributos (`1` produto vs. `> 1` produtos em kit). Conforme definido em `4e`, não há criação de pedido diretamente na página do produto de Dropshipping; o Registro Interno de pedidos ao fabricante é especificado como contrato de fronteira para **`Vendas > Meus Pedidos`** (`005-sales-abc-orders`).

## 2. Princípios aplicados

> Nota: O projeto não possui `.reversa/principles.md` cadastrado. Aplicam-se as diretrizes consolidadas em `_reversa_sdd/handoff.md` e `AGENTS.md`.

| Princípio | Como a feature se relaciona | Status |
|---|---|---|
| Separação em camadas (`src/app/` → `src/modules/` → `src/lib/`) | Regras de catálogo, `"Meus Anúncios"`, contagem de variações, resolução de custos/atributos de dropshipping e auditoria vivem em `src/modules/dropshipping/` e `src/modules/management/`, mantendo Route Handlers e Server Components finos. | respeita |
| Isolamento Client/Server (`handoff.md#2`) | Tipos públicos, validadores Zod e formatadores compartilhados ficam em `src/modules/dropshipping/types.ts` sem importar módulos `node:*`. | respeita |
| Desacoplamento de Object Storage (`src/lib/storage/object-storage.ts`) | Imagens de Dropshipping utilizam prefixo/pasta dedicado (`dropshipping/`) via parâmetro `folder` no `ObjectStorageProvider`, preservando a interface para futura troca Vercel Blob → Cloudflare R2. | respeita |
| Fronteira de escopo (`requirements.md#4` `RN-03`) | Página `/dropshipping` exibe apenas `"Criar Anúncio"`, `"Ver variações"` e `"Remover"` (sem `"Criar Pedido"`); contrato de Registro Interno ao fabricante fica documentado para `Vendas > Meus Pedidos` (`005-sales-abc-orders`). | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|---|---|---|---|---|
| D-01 | Criar domínio isolado `src/modules/dropshipping/` (`CatalogService`, `DropshippingAuditService`, `PrismaDropshippingRepository`, `catalog-seed.ts` e `InMemoryDropshippingRepository` para testes) | Segue o padrão consolidado de `auth/`, `marketplaces/` e `management/`, garantindo testabilidade pura sem banco ativo. | Misturar catálogo de fabricantes dentro de `src/modules/management/` ou Route Handlers | 🟢 |
| D-02 | Estender `ObjectStorageProvider` (`src/lib/storage/object-storage.ts`) com opção `folder?: "products" | "dropshipping"` (padrão `"products"`) gerando chaves `dropshipping/<scope>/<uuid>.<ext>` | Cumpre `1a` segregando mídias de Dropshipping no Vercel Blob e mantendo a abstração pronta para plugar um `CloudflareR2StorageProvider` (S3-compatível) ao escalar além do limite gratuito. | Salvar imagens no mesmo prefixo `products/`; acoplar SDK específico na camada de catálogo | 🟢 |
| D-03 | Habilitar `dropshippingProducts` (e `dropshippingProductIds`) em `src/modules/management/types.ts`, `listing.service.ts` e `prisma-management.repository.ts`, estendendo `CatalogListingItem` com `supplierVariantId` | Reaproveita integralmente a arquitetura `CatalogListing` + `CatalogListingItem` preparada em `003`, suportando anúncios somente de dropshipping, somente próprios ou kits mistos com seleção por variação/preço/estoque. | Duplicar itens de Dropshipping em `InternalProduct` (`internal_products`); criar tabela de anúncios paralela para dropshipping | 🟢 |
| D-04 | Estender `resolveListingAttributes` em `src/modules/management/types.ts` para aceitar fonte unificada (próprio ou dropshipping) herdando `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm` e `description` quando `1` único produto (`3a`) | Mantém determinismo único no domínio para regra `1` vs. `> 1` produtos, permitindo edição no Anúncio e preservando a galeria de até `8` imagens do Anúncio separada/editável (`4b`). | Implementar lógica de herança separada apenas no frontend; forçar cópia obrigatória das imagens para a galeria | 🟢 |
| D-05 | Navegação `/dropshipping` → `/gerenciamento/anuncios?dropshippingProductId=<id>` via botão `"Criar Anúncio"` em `"Meus Anúncios"` | Aproveita a tela completa de montagem de Anúncios existente em `003`, abrindo `ListingFormModal` automaticamente na aba `Dropshipping` com o item pré-selecionado. | Construir segundo formulário de Anúncio duplicado dentro de `/dropshipping` | 🟢 |
| D-06 | Criar catálogo inicial curado e idempotente (`ensureCatalogSeeded` / `catalog-seed.ts`) + utilitário de carga/ingestão de catálogo (suportando importação JSON/planilha e upload de imagens para `dropshipping/`) | Garante que o módulo `/dropshipping` funcione imediatamente após migração `0006` e oferece caminho direto para migrar o catálogo e os 1,4 GB de imagens do WIX (otimizadas para WebP/JPG) para o banco + Vercel Blob. | Deixar tabela vazia exigindo SQL manual; acoplar dependência runtime em API do WIX | 🟢 |
| D-07 | Definir contratos de fronteira `SupplierOrderDraftInput`, `SupplierOrderDispatchHook` e `SupplierStockReservationPort` em `src/modules/dropshipping/types.ts` sem expor UI de pedido em `/dropshipping` | Materializa `4e` e `5a`: garante alinhamento de tipos e regras (`CompletarPerfil` + `ACTIVE` + estoque atômico) para que `005-sales-abc-orders` implemente `Vendas > Meus Pedidos` sem retrabalho. | Implementar botão `"Criar Pedido"` em `/dropshipping` contra a decisão `4e`; deixar `005` sem contrato tipado | 🟢 |

## 4. Premissas

> Todas as lacunas `[DÚVIDA]` de `requirements.md` foram esclarecidas na sessão `2026-12-16`.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|---|---|---|
| Nenhuma premissa aberta originada de `[DÚVIDA]` | `## 10. Lacunas` (zerada) | n/a |
| A carga massiva dos ~1,4 GB de fotos existentes no WIX será executada via script/utilitário de ingestão usando o prefixo `dropshipping/` do `ObjectStorageProvider` (preferencialmente otimizadas em WebP para caber com folga no Vercel Blob antes de migrar para Cloudflare R2 ao escalar) | `## 9. Esclarecimentos` (`1a`) | Caso exceda 1 GB no Vercel Blob sem otimização prévia, requer upgrade de cota na Vercel ou troca do `ObjectStorageProvider` para Cloudflare R2. |
| A interface e o fluxo operacional do Registro Interno de pedidos ao fabricante (`Vendas > Meus Pedidos`) serão entregues na feature sequencial `005-sales-abc-orders` | `## 9. Esclarecimentos` (`4e` e `5a`) | Baixo: se o usuário desejar antecipar a tela de pedidos isolada antes de `Vendas`, ela pode ser aberta como extensão imediata consumindo os contratos já definidos aqui. |

## 5. Delta arquitetural

> Projeto greenfield com entregas `001-user-authentication`, `002-marketplace-connections` e `003-product-listing-management` já consolidadas (`_reversa_sdd/addenda/001..003`). Lista apenas os deltas desta feature.

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|---|---|---|---|
| Domínio `dropshipping` | `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` | componente-novo | Novo módulo `src/modules/dropshipping/` com `CatalogService`, `DropshippingAuditService`, `PrismaDropshippingRepository`, `catalog-seed.ts` e contratos de fronteira para `Vendas > Meus Pedidos`. |
| Armazenamento de objetos (`ObjectStorageProvider`) | `src/lib/storage/object-storage.ts` | contrato-alterado | Adição do parâmetro opcional `folder?: "products" \| "dropshipping"` em `UploadImageInput` e `buildSafeObjectKey` segregando mídias de dropshipping em `dropshipping/`. |
| Domínio `management` (`ListingService` & `types.ts`) | `src/modules/management/listing.service.ts` e `types.ts` | contrato-alterado | Liberação de `dropshippingProducts`/`dropshippingProductIds`, cálculo unificado de custos/herança `1` vs. `> 1` produtos e suporte a itens de dropshipping em `CatalogListingItem`. |
| Persistência e Migração `0006` | `prisma/schema.prisma` e `_reversa_sdd/sdd/dropshipping-catalog.md#9` | contrato-alterado | Adição de `SupplierProduct`, `SupplierVariantInventory`, `UserSavedCatalogItem`, `DropshippingAuditLog`, enum `SupplierVariantAvailability` e coluna `supplier_variant_id` + FKs em `CatalogListingItem`. |
| Contratos HTTP `/api/dropshipping/*` e `/api/management/listings*` | `_reversa_sdd/sdd/dropshipping-catalog.md#61` | contrato-novo | Novos Route Handlers para Catálogo (`/api/dropshipping/catalog`) e `"Meus Anúncios"` (`/api/dropshipping/my-listings` e `[supplierProductId]`), além da atualização dos Route Handlers `/api/management/listings*` e `/api/management/uploads/image` (suporte opcional a `folder`). |
| Página `/dropshipping` | `src/app/dropshipping/page.tsx` | regra-alterada | Substituição do `ModulePlaceholder` por `DropshippingHubClient` com abas `"Meus Anúncios"` e `"Catálogo de Fabricantes"`, sanfona `"Ver variações"`, modal `RemoverAnuncio`, atalho `"Criar Anúncio"` e trava anti-duplo clique. |
| Página `/gerenciamento/anuncios` e `ListingFormModal` | `src/components/management/ListingFormModal.tsx` | regra-alterada | Remoção do estado bloqueado `"Dropshipping (Em breve)"`, listagem pesquisável de produtos de dropshipping (com suporte a `?dropshippingProductId=` vindo do atalho `"Criar Anúncio"`), seleção de variações e herança `3a`. |
| Pedido direto na página de Dropshipping (`RF-05`/`RF-06` original) | `_reversa_sdd/sdd/dropshipping-catalog.md#61` | componente-extinto | Removido botão `"Criar Pedido"` de `/dropshipping`; o Registro Interno de pedidos ao fabricante é realocado para o contrato de fronteira de `Vendas > Meus Pedidos` (`005-sales-abc-orders`). |

## 6. Delta no modelo de dados

- **Resumo das mudanças:** Criação do enum `SupplierVariantAvailability` (`IN_STOCK`, `OUT_OF_STOCK`) e das tabelas `supplier_products` (incluindo descrição, marca, `NCM`, peso, dimensões de embalagem e `image_urls` para herança `3a`), `supplier_variant_inventory` (variações com `variant_sku` único, custo e quantidade), `user_saved_catalog_items` (`UNIQUE(user_id, supplier_product_id)`) e `dropshipping_audit_logs`, além da adição de `supplier_variant_id` e chaves estrangeiras em `catalog_listing_items` (sem remoção de dados existentes).
- **Detalhe completo em:** `_reversa_forward/004-dropshipping-catalog/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|---|---|---|
| Endpoints HTTP `/api/dropshipping/*` (Catálogo e `"Meus Anúncios"`) | HTTP (REST JSON) | `_reversa_forward/004-dropshipping-catalog/interfaces/dropshipping-http-api.md` |
| Contrato estendido de Anúncios (`/api/management/listings*`), `ObjectStorageProvider` (`dropshipping/`) e fronteira `Vendas > Meus Pedidos` | HTTP + Contrato interno de extensão | `_reversa_forward/004-dropshipping-catalog/interfaces/management-and-storage-delta.md` |

## 8. Plano de migração

1. Atualizar `prisma/schema.prisma` com o enum `SupplierVariantAvailability`, os 4 novos modelos (`SupplierProduct`, `SupplierVariantInventory`, `UserSavedCatalogItem`, `DropshippingAuditLog`), as relações em `User` e a coluna/FK `supplier_variant_id` + `dropshippingProduct` em `CatalogListingItem`.
2. Gerar e aplicar a migração `0006_dropshipping_catalog` no PostgreSQL (Neon) via `npx.cmd prisma migrate deploy` (ou `migrate dev` em desenvolvimento gerando SQL versionado).
3. Executar seed idempotente do Catálogo de Fabricantes (`ensureCatalogSeeded` via script ou carga inicial controlada) para disponibilizar itens iniciais com variações no Catálogo.
4. Disponibilizar helper/script CLI idempotente de ingestão de catálogo para futura migração dos dados e dos `1,4 GB` de imagens do WIX diretamente para o prefixo `dropshipping/` do `ObjectStorageProvider` (Vercel Blob).
5. Nenhuma migração destrutiva ocorre em `catalog_listings` ou `catalog_listing_items` já existentes (`dropshipping_product_ids` continua compatível e `supplier_variant_id` nasce nullable).

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|---|---|---|---|
| Quebra de regressão nos Anúncios somente de Produtos Próprios (`003`) ao alterar `createListingSchema` | alto | média | Manter compatibilidade com `ownProducts` existentes, validar `(ownProducts.length + dropshippingProducts.length) >= 1` no `superRefine` e executar toda a suíte existente (`management-listings.test.ts` e `management-api.test.ts`). |
| Divergência visual ou de estado ao remover o último item da página `N > 1` em `"Meus Anúncios"` | médio | média | Implementar ajuste determinístico no servidor e no cliente: se a remoção esvazia a página `N > 1`, recarregar `page = N - 1` mantendo filtros ativos. |
| Cliques repetidos gerando duplicidade ou erro visual ao alternar favorito / remover / abrir `"Criar Anúncio"` | médio | média | Aplicar estado `pendingActions` bloqueando todos os botões interativos do card/lista com rótulo `"Aguarde..."` (`RF-05`) e garantir `upsert`/`onConflict` idempotente no `POST /api/dropshipping/my-listings`. |
| Estouro da cota gratuita de 1 GB do Vercel Blob ao migrar os `1,4 GB` do WIX | médio | alta | Segregar chave em `dropshipping/` no `ObjectStorageProvider` (facilitando auditoria e migração futura para Cloudflare R2) e documentar no `onboarding.md` a otimização para WebP antes do upload em lote. |
| Usuários tentando acessar `/dropshipping` buscando botão antigo `"Criar Pedido"` | baixo | baixa | Exibir orientação clara no subtítulo da página indicando que pedidos ao fabricante são registrados pelo fluxo **Vendas > Meus Pedidos** após a venda, mantendo em `/dropshipping` foco total em curadoria e `"Criar Anúncio"`. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm.cmd run typecheck`, `npm.cmd test` e `npm.cmd run build` verdes após a última edição
- [ ] Migração `0006_dropshipping_catalog` aplicada e validada com `npx.cmd prisma migrate status` no PostgreSQL (Neon)
- [ ] `legacy-impact.md` e `regression-watch.md` gerados pelo `/reversa-coding`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-16 | Versão inicial gerada por `/reversa-plan` | reversa |
