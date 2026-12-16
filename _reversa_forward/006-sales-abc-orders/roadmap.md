# Roadmap: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Requirements: `_reversa_forward/006-sales-abc-orders/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A entrega substitui os placeholders de `/vendas` e `/vendas/curva-abc` por um novo módulo modular `src/modules/sales/` (seguindo o padrão de `auth`, `marketplaces`, `management` e `dropshipping` em `_reversa_sdd/architecture.md`) e adiciona a ação `"Efetuar venda manual"` nos anúncios `NOT_CONNECTED` em `/gerenciamento/anuncios`. Toda aritmética monetária opera em centavos inteiros no domínio e persiste em `Decimal(12, 2)` no PostgreSQL, com congelamento histórico de custos (*snapshot*), exclusão de custos eventuais e alíquotas por conta em tabelas próprias de `sales` (sem alterar contratos de `auth` ou `marketplaces`). O fluxo de despacho ao fabricante em `/vendas` consome as fronteiras `SupplierOrder*` já definidas em `src/modules/dropshipping/types.ts`, exigindo `accessTier = "ACTIVE"`, `CompletarPerfil` (`CPF`) e reserva atômica de estoque.

## 2. Princípios aplicados

> Nota: Não existe arquivo `.reversa/principles.md` no projeto; aplicam-se os padrões estruturais documentados em `_reversa_sdd/architecture.md` e `_reversa_sdd/code-analysis.md`.

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Monólito Modular (`src/modules/*`) | Novo domínio isolado em `src/modules/sales/` montado por factory `createSalesModule()`, desacoplado por interface `SalesRepository`. | respeita |
| Fronteiras entre módulos | Consome `dropshipping` pelas interfaces `SupplierOrderGuardRequirement`, `SupplierStockReservationPort` e `SupplierOrderDispatchHook` sem acoplar regras internas de catálogo. | respeita |
| Segurança e isolamento por `userId` | Todas as páginas/rotas usam `requirePageSession` / `requireApiSession`, escopo restrito por `userId` e trilha de auditoria (`SalesAuditLog`). | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Isolar configurações de alíquota de imposto em `SalesUserSettings` e `SalesConnectionTaxOverride` dentro do módulo `sales`. | Evita modificar modelos, DTOs e repositórios de `auth` e `marketplaces`, reduzindo risco de regressão nas entregas `001` e `002`. | Adicionar colunas em `User` e `MarketplaceConnection` diretamente nos repositórios existentes. | 🟢 |
| D-02 | Executar toda aritmética monetária e de percentuais em centavos/basis points inteiros (`Math.round`) antes de persistir em `Decimal(12, 2)`. | Elimina desvios binários de ponto flutuante (IEEE 754) e garante fechamento exato no rateio de kits em vendas manuais. | Operar com `number` decimal em JS diretamente ou adicionar biblioteca externa de BigDecimal. | 🟢 |
| D-03 | Implementar `"Efetuar venda manual"` em `POST /api/management/listings/[id]/manual-sale` delegando a criação do pedido ao serviço de `sales`. | Valida posse e status `NOT_CONNECTED` do `CatalogListing` via `management`, mantendo persistência financeira e auditoria em `sales`. | Criar venda manual diretamente no formulário de `/vendas` sem vínculo obrigatório com anúncio. | 🟢 |
| D-04 | Separar `MarketplaceOrderSyncPort` com implementação inicial `NoopMarketplaceOrderSyncPort` + endpoint interno de ingestão idempotente. | Prepara integração futura de Mercado Livre, Shopee e TikTok Shop sem bloquear a operação imediata com vendas manuais e testes. | Implementar chamadas HTTP de pedidos reais nos 3 marketplaces antes da homologação das APIs. | 🟢 |
| D-05 | Efetuar reserva atômica de estoque de dropshipping via `updateMany` condicional (`quantity >= needed`) dentro de `prisma.$transaction`. | Impede estoque negativo sob concorrência no ambiente serverless da Vercel sem depender de locks distribuídos externos. | Leitura seguida de atualização sem predicado atômico no `WHERE`. | 🟢 |

## 4. Premissas

> Nenhuma premissa pendente: todas as dúvidas do `requirements.md` foram resolvidas na sessão `/reversa-clarify` de `2026-12-16` e integradas antes do plano.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| `n/a` — todas as lacunas resolvidas em `§9` | `§10. Lacunas` | `n/a` |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| `sales` (`src/modules/sales/`) | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | componente-novo | Novo módulo de domínio com `SalesService`, `SupplierOrderService`, cálculos financeiros em centavos, `Curva ABC` e `PrismaSalesRepository`. |
| `management` (`ListingService` + `/gerenciamento/anuncios`) | `_reversa_sdd/code-analysis.md#23-módulo-management-srcmodulesmanagement` | contrato-novo | Adiciona ação `"Efetuar venda manual"` exclusiva para `CatalogListing` em estado `NOT_CONNECTED` (`POST /api/management/listings/[id]/manual-sale`). |
| `dropshipping` (`SupplierOrder*` + `DropshippingRepository`) | `_reversa_sdd/code-analysis.md#24-módulo-dropshipping-srcmodulesdropshipping` | contrato-alterado | Concretiza `PrismaSupplierStockReservationPort` e `NoopSupplierOrderDispatchHook` consumidos pelo `SupplierOrderService` em `sales`. |
| `AppShell` + rotas `/vendas` e `/vendas/curva-abc` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | componente-novo | Substitui `ModulePlaceholder` em `/vendas` e `/vendas/curva-abc` pelas interfaces completas de pedidos, custos eventuais, alíquotas, despacho dropshipping e Curva ABC. |

## 6. Delta no modelo de dados

- Resumo das mudanças: Adição dos enums `SalesOrderOrigin` (`MARKETPLACE`, `MANUAL`), `SalesOrderStatus` (`PENDING`, `PAID`, `CANCELED`, `REFUNDED`) e `SupplierOrderStatus` (`CREATED`, `SENT`, `CANCELED`), além de `6` novas tabelas (`sales_orders`, `sales_order_items`, `order_eventual_costs`, `sales_user_settings`, `sales_connection_tax_overrides`, `supplier_orders` e `sales_audit_logs` — totalizando `7` modelos novos) via migração `0008_sales_abc_orders`.
- Detalhe completo em: `_reversa_forward/006-sales-abc-orders/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API de Pedidos, Custos Eventuais, Vínculo e Sync | HTTP | `_reversa_forward/006-sales-abc-orders/interfaces/sales-orders-api.md` |
| API de Venda Manual em Anúncios Não Conectados | HTTP | `_reversa_forward/006-sales-abc-orders/interfaces/sales-manual-sale-api.md` |
| API de Curva ABC e Alíquotas de Imposto | HTTP | `_reversa_forward/006-sales-abc-orders/interfaces/sales-abc-and-tax-api.md` |
| API de Despacho de Pedido ao Fabricante (Dropshipping) | HTTP | `_reversa_forward/006-sales-abc-orders/interfaces/dropshipping-supplier-orders-api.md` |

## 8. Plano de migração

1. Adicionar novos enums e modelos em `prisma/schema.prisma` preservando todas as 18 tabelas existentes sem alteração destrutiva.
2. Gerar migração incremental `prisma/migrations/0008_sales_abc_orders/migration.sql` com índices compostos para `(user_id, order_created_at)` e `(user_id, origin_type, marketplace)`.
3. Aplicar migração no banco PostgreSQL (Neon) via `npx.cmd prisma migrate deploy` e validar `npx.cmd prisma migrate status`.
4. Nenhum *backfill* necessário para tabelas novas; pedidos passam a ser criados a partir de vendas manuais ou ingestão/sincronização.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Divergência de centavos ao ratear venda manual de anúncio em kit (`items.length > 1`) | médio | média | Implementar alocação proporcional com ajuste do resto em centavos no último item para que `sum(items.totalPrice) === order.grossTotal`. |
| Concorrência ao reservar estoque de variação de dropshipping em pedidos simultâneos | alto | baixa | Usar `updateMany` condicional atômico (`quantity >= needed`) em transação no PostgreSQL e retorno `409 SUPPLIER_OUT_OF_STOCK`. |
| Degradação de latência na Curva ABC com até 5.000 pedidos | médio | baixa | Criar índice `(user_id, status, order_created_at)` e agregar em consulta única filtrada por período/conta. |
| Regressão em `/gerenciamento/anuncios` ao adicionar botão `"Efetuar venda manual"` | médio | baixa | Manter `ListingService.setConnectionStatus` e fluxos de edição intactos, cobrindo `NOT_CONNECTED` vs `CONNECTED` em testes unitários e de integração. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm.cmd run typecheck`, `npm.cmd test` e `npm.cmd run build` aprovados após a última edição
- [ ] Migração `0008_sales_abc_orders` aplicada e validada com `prisma migrate status`
- [ ] `regression-watch.md` gerado e `onboarding.md` atualizado com evidências

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-plan` | reversa |