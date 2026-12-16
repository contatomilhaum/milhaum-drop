# Legacy Impact: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Cenário: `legado` (âncora em `_reversa_sdd/architecture.md` e `_reversa_sdd/domain.md`)
> Política de edição (`.reversa/reversa-config.json`): `allowLegacyEdits: true`; `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Arquivos Afetados por Componente

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `prisma/schema.prisma` | `Banco de Dados` | `delta-de-dados` | HIGH | Adiciona `3` enums e `7` tabelas para pedidos de vendas, itens, custos eventuais, alíquotas, pedidos ao fabricante e auditoria. |
| `prisma/migrations/0008_sales_abc_orders/migration.sql` | `Banco de Dados` | `delta-de-dados` | HIGH | Migração incremental `0008` aplicada no PostgreSQL Neon sem alterar colunas existentes. |
| `src/modules/sales/*` (`types`, `calculations`, `audit.service`, `prisma-sales.repository`, `sales.service`, `supplier-order.service`, `index`) | `sales` (novo) | `componente-novo` | HIGH | Implementa domínio modular de Vendas, Curva ABC, alíquotas, venda manual e despacho de dropshipping. |
| `src/modules/dropshipping/prisma-dropshipping.repository.ts` | `dropshipping` | `delta-de-contrato-externo` | HIGH | Implementa `SupplierStockReservationPort.reserveVariantStock` com atualização atômica condicional em transação. |
| `src/app/api/sales/**` (`orders`, `sync`, `abc`, `tax-settings`, `eventual-costs`, `link`, `supplier-order`) | `sales` (API) | `delta-de-contrato-externo` | MEDIUM | Expõe contratos REST autenticados e isolados por `userId` para pedidos, Curva ABC, impostos e fornecedor. |
| `src/app/api/management/listings/[id]/manual-sale/route.ts` | `management` | `delta-de-contrato-externo` | MEDIUM | Novo endpoint para registrar venda manual exclusivamente de anúncios em estado `NOT_CONNECTED`. |
| `src/components/management/ManualSaleModal.tsx` & `ListingsManagementClient.tsx` | `management` (UI) | `regra-nova` | MEDIUM | Adiciona botão e modal `"Efetuar venda manual"` somente quando `CatalogListing.status === "NOT_CONNECTED"`. |
| `src/components/sales/*`, `src/app/vendas/page.tsx`, `src/app/vendas/curva-abc/page.tsx` | `sales` (UI) | `componente-novo` | MEDIUM | Substitui `ModulePlaceholder` por listagem de pedidos, demonstrativo financeiro, custo eventual, imposto, despacho dropshipping e Curva ABC. |
| `tests/helpers/in-memory-sales-repository.ts`, `tests/unit/sales-*.test.ts`, `tests/integration/sales-api.test.ts` | `Testes` | `componente-novo` | LOW | Adiciona `14` testes unitários e de integração cobrindo cálculos, venda manual, alíquotas, Curva ABC e travas dropshipping. |

## 2. Diff Conceitual por Componente

- **`sales` (novo módulo em `src/modules/sales/`):** Substitui o placeholder das rotas `/vendas` e `/vendas/curva-abc` com arquitetura modular idêntica aos 4 módulos pré-existentes (`createSalesModule()`, `SalesRepository`, `SalesService`, `SupplierOrderService`). Toda aritmética financeira utiliza centavos inteiros no serviço e `Decimal(12, 2)` no banco.
- **`management` (`CatalogListing` em `/gerenciamento/anuncios`):** Preserva intacta a máquina de estados `NOT_CONNECTED` / `CONNECTED` (`_reversa_sdd/state-machines.md#2-cataloglistingstatus-cataloglistingstatus`), acrescentando a ação `"Efetuar venda manual"` apenas para `NOT_CONNECTED`, sem simulação automática de vendas.
- **`dropshipping` (`SupplierOrder*`):** Concretiza no repositório Prisma o contrato `SupplierStockReservationPort` já definido em `src/modules/dropshipping/types.ts`, integrando as travas `accessTier === "ACTIVE"` e `profileCompleted && cpf` no contexto exclusivo de `Vendas > Meus Pedidos`.

## 3. Preservadas

- **`RN-AUTH-01` a `RN-AUTH-05` (`_reversa_sdd/domain.md#3-regras-de-negócio-principais`):** Cadastro `DEMO`, isolamento Google-only, força bruta, sessão deslizante e validação/unicidade de `CPF` permanecem intactos.
- **`RN-MKT-01` a `RN-MKT-03` (`_reversa_sdd/domain.md#3-regras-de-negócio-principais`):** OAuth exclusivo para `ACTIVE`, trava `RN-06` de loja única e refresh deduplicado permanecem intactos.
- **`RN-MGT-01` a `RN-MGT-04` (`_reversa_sdd/domain.md#3-regras-de-negócio-principais`):** Unicidade de SKUs, exclusão segura, composição de kits `1..N` e importação segura permanecem intactos.
- **`RN-DRP-01` a `RN-DRP-03` (`_reversa_sdd/domain.md#3-regras-de-negócio-principais`):** Vitrine `/dropshipping` e detalhe `/dropshipping/[id]` continuam sem criação direta de pedido ao fabricante, mantendo galeria unificada e paginação de `10` itens em `Meus Favoritos`.

## 4. Modificadas

- **Fronteira `SupplierOrder*` e `RN-DRP-01` (`_reversa_sdd/domain.md#5-lacunas-e-pontos-pendentes-lacuna` e `_reversa_sdd/catalogo-e-favoritos-dropshipping/design.md#riscos-e-lacunas`):** A lacuna pendente da fronteira `SupplierOrderFulfillmentBoundary` foi implementada em `Vendas > Meus Pedidos` (`SupplierOrderService`), mantendo `RN-DRP-01` (proibição de pedido direto na vitrine de dropshipping) e exigindo `accessTier === "ACTIVE"`, `profileCompleted && cpf` e reserva atômica de estoque.
- **Estado `CatalogListingStatus.NOT_CONNECTED` (`_reversa_sdd/state-machines.md#2-cataloglistingstatus-cataloglistingstatus`):** Anúncios não conectados passam a aceitar criação explícita de venda manual (`POST /api/management/listings/[id]/manual-sale`) sem alterar seu status `NOT_CONNECTED`.