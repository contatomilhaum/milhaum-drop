# Actions: Venda Manual por Variação e PIX/Documentos no Pedido ao Fabricante

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16`
> Roadmap: `_reversa_forward/007-sales-manual-variants-and-supplier-pix/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 10 |
| Paralelizáveis (`[//]`) | 7 |
| Maior cadeia de dependência | 4 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Instalar `qrcode` e `@types/qrcode` | - | `[//]` | `package.json` | 🟢 | [X] |
| T002 | Adicionar `SupplierBrandPixKey` e campos PIX/documentos em `SupplierOrder` no `prisma/schema.prisma` e gerar/aplicar migração `0009_supplier_order_pix_and_docs` | - | `[//]` | `prisma/migrations/0009_supplier_order_pix_and_docs/migration.sql` | 🟢 | [X] |
| T003 | Estender `image-validation.ts` e `object-storage.ts` para aceitar `PDF`, `PNG`, `JPG` e `WebP` na pasta `supplier-orders` | - | `[//]` | `src/lib/storage/object-storage.ts` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T004 | Atualizar `tests/unit/sales-service.test.ts` cobrindo seleção de variações e quantidades em anúncio multivariação | T002 | `[//]` | `tests/unit/sales-service.test.ts` | 🟢 | [X] |
| T005 | Atualizar `tests/unit/sales-supplier-order.test.ts` cobrindo QR Code PIX por marca, exigência de comprovante vs WhatsApp, etiqueta posterior e validação PDF | T002, T003 | `[//]` | `tests/unit/sales-supplier-order.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T006 | Criar gerador EMVCo BR Code e QR Code PIX (`src/modules/sales/pix.ts`) e atualizar contratos `SalesRepository`/`SupplierOrderService` | T001, T002 | - | `src/modules/sales/pix.ts` | 🟢 | [X] |
| T007 | Atualizar `SalesService.createManualSaleFromListing` e `ListingService` (`listingItemId`) para seleção de variações/quantidades | T002 | `[//]` | `src/modules/sales/sales.service.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T008 | Criar endpoints `/api/sales/.../supplier-pix`, `/api/sales/supplier-orders/upload` e `/api/sales/supplier-orders/[supplierOrderId]/documents` | T003, T006 | `[//]` | `src/app/api/sales/supplier-orders/upload/route.ts` | 🟢 | [X] |
| T009 | Atualizar `ManualSaleModal.tsx`, `SupplierOrderModal.tsx`, `OrderCard.tsx`, `SalesOrdersClient.tsx` e criar `SupplierOrderDocumentsModal.tsx` | T007, T008 | - | `src/components/sales/SupplierOrderModal.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T010 | Executar `typecheck`, suíte `vitest run` (`22` arquivos, `73` testes) e `next build` (`36/36` rotas) | T004, T005, T009 | - | `tests/integration/sales-api.test.ts` | 🟢 | [X] |

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Execução consolidada (`007`) | reversa |


## Emendas

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| E001 | Remover formulário de endereço do destinatário em `SupplierOrderModal` / `SupplierOrderService` e perguntar após venda manual de Dropshipping se deseja criar o pedido ao fabricante | - | - | `src/components/sales/SupplierOrderModal.tsx` | 🟢 | [X] |
