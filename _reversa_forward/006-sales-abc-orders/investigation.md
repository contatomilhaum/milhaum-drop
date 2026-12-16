# Investigação Técnica: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`

## 1. Mapeamento do Código Existente

### 1.1 Rotas e UI Provisória
- `src/app/vendas/page.tsx` e `src/app/vendas/curva-abc/page.tsx` já existem protegidas por `requireShellSession()`, renderizando `AppShell` + `ModulePlaceholder` com os resumos do MVP.
- `src/components/auth/AppShell.tsx` já possui os itens de navegação `/vendas` (`Vendas`) e `/vendas/curva-abc` (`Curva ABC`) ativos na sidebar.

### 1.2 Contratos de Fronteira em Dropshipping
- `src/modules/dropshipping/types.ts` (linhas 206–249) define explicitamente:
  - `SupplierOrderGuardRequirement`: `requireActiveSubscription: true`, `requireCompleteProfileCpf: true`, `requireAtomicStockValidation: true`.
  - `SupplierOrderDraftInput`: `userId`, `supplierProductId`, `supplierVariantId`, `marketplaceOrderRef`, `quantity`, `recipientSummary`.
  - `SupplierOrderDispatchHook`: `onSupplierOrderCreated(...)`.
  - `SupplierStockReservationPort`: `reserveVariantStock(...) => Promise<{ reserved: boolean; remainingQuantity: number }>`.
- `src/modules/auth/profile.service.ts` (`ProfileService.assertActiveSubscription` / `getProfile`) e `User.accessTier` / `User.profileCompleted` / `User.cpf` fornecem os dados para checagem das travas `ACTIVE` e `CompletarPerfil`.

### 1.3 Anúncios Não Conectados em Gerenciamento
- `src/components/management/ListingsManagementClient.tsx` exibe anúncios com status `NOT_CONNECTED` (`"Não conectado"`) e `CONNECTED` (`"Conectado"`).
- `src/modules/management/listing.service.ts` gerencia `CatalogListing` e `CatalogListingItem` (suportando itens `OWN` com `internalProductId`/`productVariantId` e itens `DROPSHIPPING` com `dropshippingProductId`/`supplierVariantId`).

## 2. Alternativas Avaliadas

### 2.1 Armazenamento de Alíquota de Imposto
- **Opção A (Escolhida):** Criar tabelas `sales_user_settings` (alíquota padrão global por usuário) e `sales_connection_tax_overrides` (alíquota por `MarketplaceConnection`) no módulo `sales`.
  - *Prós:* Não toca no schema/DTOs de `auth` nem `marketplaces`; zero risco de quebrar testes das entregas `001` e `002`.
  - *Contras:* Exige uma consulta leve por `userId` ao calcular pedidos.
- **Opção B (Descartada):** Adicionar `defaultTaxRatePct` em `users` e `taxRatePct` em `marketplace_connections`.
  - *Motivo do descarte:* Obrigaria atualizar tipos e repositórios em memória de `auth` e `marketplaces`.

### 2.2 Aritmética Financeira e Rateio em Kits
- **Opção A (Escolhida):** Helpers puros operando em centavos inteiros (`toCents`, `fromCents`, `allocateCentsProportionally`), persistidos em `Decimal(12, 2)`.
  - *Prós:* Zero erro de arredondamento IEEE 754; soma dos itens sempre bate exatamente com `grossTotal` mesmo em kits com 3+ itens.
- **Opção B (Descartada):** Soma direta de floats JS ou dependência nova (`decimal.js`).
  - *Motivo do descarte:* Evita dependência nova mantendo precisão exata para 2 casas decimais.

### 2.3 Integração de Venda Manual
- **Opção A (Escolhida):** Endpoint `POST /api/management/listings/[id]/manual-sale` acionado apenas por anúncios `NOT_CONNECTED` em `/gerenciamento/anuncios`, criando `SalesOrder` (`originType = "MANUAL"`, `commission = 0`, `shippingFee = 0`).
  - *Prós:* Atende exatamente `RF-10`/`RN-08`, reaproveita a composição real do anúncio (`OWN` e/ou `DROPSHIPPING`) e permite testar a jornada completa até `Curva ABC` e `SupplierOrder` sem depender de APIs externas.

## 3. Arquivos Impactados (Rascunho para `legacy-impact.md`)

- **Novos:**
  - `src/modules/sales/{types,calculations,audit.service,sales.service,supplier-order.service,prisma-sales.repository,index}.ts`
  - `src/app/api/sales/orders/route.ts`
  - `src/app/api/sales/orders/[id]/eventual-costs/route.ts`
  - `src/app/api/sales/orders/[id]/eventual-costs/[costId]/route.ts`
  - `src/app/api/sales/orders/[id]/items/[itemId]/link/route.ts`
  - `src/app/api/sales/orders/[id]/items/[itemId]/supplier-order/route.ts`
  - `src/app/api/sales/sync/route.ts`
  - `src/app/api/sales/abc/route.ts`
  - `src/app/api/sales/tax-settings/route.ts`
  - `src/app/api/management/listings/[id]/manual-sale/route.ts`
  - `src/components/sales/{SalesOrdersClient,OrderCard,EventualCostModal,SupplierOrderModal,TaxSettingsModal,AbcCurveClient}.tsx`
  - `src/components/management/ManualSaleModal.tsx`
  - `prisma/migrations/0008_sales_abc_orders/migration.sql`
  - `tests/helpers/in-memory-sales-repository.ts`
  - `tests/unit/{sales-calculations,sales-service,sales-supplier-order}.test.ts`
  - `tests/integration/sales-api.test.ts`
- **Modificados:**
  - `prisma/schema.prisma` (novos enums e modelos de `sales` + relações inversas em `User`, `MarketplaceConnection`, `InternalProduct`, `CatalogListing`, `SupplierProduct`, `SupplierVariantInventory`)
  - `src/modules/dropshipping/prisma-dropshipping.repository.ts` (implementação de `reserveVariantStock` atômico)
  - `src/components/management/ListingsManagementClient.tsx` (botão `"Efetuar venda manual"` para `NOT_CONNECTED` + modal)
  - `src/app/vendas/page.tsx` e `src/app/vendas/curva-abc/page.tsx` (substituição do `ModulePlaceholder`)