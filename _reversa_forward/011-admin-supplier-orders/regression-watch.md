# Regression Watch: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`

## Itens em vigilância

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_forward/011-admin-supplier-orders/requirements.md` (`RN-04`) | Transições permitidas de `SupplierOrderStatus` são exclusivamente `CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT` e `PAID → CANCELED`; demais retornam HTTP `409 INVALID_STATUS_TRANSITION`. | `presença` | Pedido pulando `PAID` (`CREATED → SENT`) ou cancelamento de pedido já `SENT`. |
| W002 | `_reversa_forward/011-admin-supplier-orders/requirements.md` (`RN-05`) | Ao cancelar (`CREATED`/`PAID → CANCELED`), o estoque é devolvido exatamente uma vez na mesma transação quando `trackQuantity = true`, reativando `OUT_OF_STOCK → IN_STOCK` se `> 0`. | `presença` | Duplo estorno ou cancelamento sem devolução de estoque controlado. |

## Histórico de re-extrações

> Inicialmente vazio.

## Arquivadas

> Inicialmente vazio.
