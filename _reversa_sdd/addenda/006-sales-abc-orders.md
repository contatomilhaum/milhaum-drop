# Adendo de Entrega: Módulo Vendas — Meus Pedidos, Venda Manual e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16T17:02:30-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-16.

## Resumo da entrega

Foi entregue o módulo **Vendas** (`src/modules/sales/`, `/vendas` e `/vendas/curva-abc`) e o fluxo de **Venda Manual** em `/gerenciamento/anuncios` para o **milhaum**, substituindo os placeholders anteriores por listagem paginada de pedidos multicanal e manuais com decomposição financeira em centavos inteiros, custos eventuais com recálculo imediato, configuração de alíquota padrão de imposto por conta conectada com *fallback* global do usuário, associação de custo para itens não vinculados, modo de privacidade visual, classificação `Curva ABC` (`A` até `80%`, `B` até `95%`, `C` até `100%` sobre faturamento bruto acumulado, e `Z` para itens sem vendas excluindo pedidos cancelados/devolvidos), além do despacho de pedidos ao fabricante de dropshipping com travas `ACTIVE` + `CompletarPerfil` (`CPF`) e reserva atômica de estoque. Conforme decisão da sessão `2026-12-16`, não há geração de vendas simuladas automáticas: anúncios com status `NOT_CONNECTED` exibem a ação **"Efetuar venda manual"** solicitando somente o valor recebido da venda para viabilizar o teste ponta a ponta. Todas as **28 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#1-stack-tecnológica-e-topologia` | `componente-novo` | Passou a incluir o quinto módulo de domínio `sales` (`src/modules/sales/`) e suas telas/APIs substituindo os placeholders de `/vendas` e `/vendas/curva-abc` (ver `legacy-impact.md` da feature). |
| `_reversa_sdd/architecture.md` | `#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | Passou a conter `3` enums e `7` novas tabelas (`sales_orders`, `sales_order_items`, `order_eventual_costs`, `sales_user_settings`, `sales_connection_tax_overrides`, `supplier_orders`, `sales_audit_logs`) via migração `0008_sales_abc_orders`. |
| `_reversa_sdd/architecture.md` | `#4-dívidas-técnicas-e-pontos-de-atenção` | `delta-de-contrato-externo` | A dívida de placeholder em `/vendas` e `/vendas/curva-abc` e do consumidor `SupplierOrder*` foi resolvida por `SalesService`, `SupplierOrderService` e `PrismaDropshippingRepository.reserveVariantStock`; sincronização automática externa segue isolada atrás de `MarketplaceOrderSyncPort`. |
| `_reversa_sdd/domain.md` | `#3-regras-de-negócio-principais` | `regra-alterada` | `RN-DRP-01` permanece vedando pedido direto em `/dropshipping`, mas passa a ter seu fluxo de despacho ao fabricante concretizado em `/vendas` exigindo `ACTIVE`, `CPF` completo e reserva atômica de estoque. |
| `_reversa_sdd/domain.md` | `#3-regras-de-negócio-principais` | `regra-nova` | Passaram a vigorar `RN-01` a `RN-08` da feature (cálculo em centavos, *snapshot* de custo na venda, idempotência por `(connectionId, externalOrderId)`, exclusão de cancelados na Curva ABC, imposto por conta com *fallback* global e venda manual exclusiva para anúncios `NOT_CONNECTED`). |
| `_reversa_sdd/state-machines.md` | `#2-cataloglistingstatus-cataloglistingstatus` | `regra-nova` | Anúncios no estado `NOT_CONNECTED` passaram a aceitar a ação `"Efetuar venda manual"` (`POST /api/management/listings/[id]/manual-sale`), bloqueada com HTTP `409` em `CONNECTED` ou `ARCHIVED`. |
| `_reversa_sdd/code-analysis.md` | `#24-módulo-dropshipping-srcmodulesdropshipping` | `delta-de-contrato-externo` | `PrismaDropshippingRepository` passou a implementar `SupplierStockReservationPort.reserveVariantStock` com decremento atômico transacional consumido por `SupplierOrderService`. |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `componente-novo` | Rotas `/vendas`, `/vendas/curva-abc`, `/api/sales/**` e `/api/management/listings/[id]/manual-sale` passaram a operar com implementação ativa no lugar dos placeholders. |

## Regras sob vigilância

- `W001`, `W002` — detalhes completos em `_reversa_forward/006-sales-abc-orders/regression-watch.md`.

## Fontes

- `_reversa_forward/006-sales-abc-orders/legacy-impact.md`
- `_reversa_forward/006-sales-abc-orders/regression-watch.md`
- `_reversa_forward/006-sales-abc-orders/requirements.md`
- `_reversa_forward/006-sales-abc-orders/progress.jsonl`