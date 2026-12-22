# Adendo de Entrega: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22T16:32:05-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-22.

## Resumo da entrega

Foi entregue a área **Pedidos para Fabricantes** (`/admin/pedidos-fabricantes`), concluindo o painel **Administrador** completo do **milhaum** (junto de `009-admin-panel-users` e `010-admin-dropshipping-catalog`). A entrega adiciona o estado `PAID` ao enum `SupplierOrderStatus` (`CREATED | PAID | SENT | CANCELED`, migração `0012_supplier_order_status_paid`), estende `src/modules/admin/` com `AdminSupplierOrdersService` e `PrismaAdminSupplierOrdersRepository`, impõe em transação `Serializable` as transições válidas (`CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT` e `PAID → CANCELED`, com HTTP `409` nas demais), estorna automaticamente o estoque controlado (`OUT_OF_STOCK → IN_STOCK` se `> 0`) ao cancelar pedidos sem duplicidade, adiciona 3 Route Handlers em `/api/admin/supplier-orders/**` e entrega a tela com 5 contadores, filtros combináveis (busca, status, pendência documental e período BRT), destaque de **Envio via WhatsApp** e **Etiqueta pendente**, links seguros de comprovantes/etiqueta e botão **Copiar resumo**. Todas as **14 ações** previstas em `actions.md` foram concluídas, com `typecheck` limpo, `35/35` arquivos (`116/116` testes) verdes e `next build` aprovado.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/addenda/006-sales-abc-orders.md` | `#impacto-por-artefato-da-extração` | `delta-de-dados` | Enum `SupplierOrderStatus` passou a incluir `PAID` (`CREATED \| PAID \| SENT \| CANCELED`) e índice `(status, created_at)` em `supplier_orders` via migração `0012_supplier_order_status_paid`. |
| `_reversa_sdd/addenda/006-sales-abc-orders.md` | `#impacto-por-artefato-da-extração` | `regra-alterada` | Transições de `SupplierOrder` passaram a exigir `CREATED → PAID → SENT`, permitindo cancelamento somente de `CREATED` ou `PAID` com estorno automático de estoque quando `trackQuantity = true`. |
| `_reversa_sdd/architecture.md` | `#1-stack-tecnológica-e-topologia` | `componente-novo` | Módulo `src/modules/admin/` passou a incluir `supplierOrdersService` e `PrismaAdminSupplierOrdersRepository`. |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | Adicionados 3 Route Handlers REST em `/api/admin/supplier-orders/**` (`GET /`, `GET /[id]`, `PATCH /[id]/status`). |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `componente-novo` | Adicionada página `/admin/pedidos-fabricantes`, drawer de detalhe com **Copiar resumo**, sublink no menu **Administrador** e card ativo em `/admin`. |

## Regras sob vigilância

- `W001`, `W002` — detalhes completos em `_reversa_forward/011-admin-supplier-orders/regression-watch.md`.

## Fontes

- `_reversa_forward/011-admin-supplier-orders/legacy-impact.md`
- `_reversa_forward/011-admin-supplier-orders/regression-watch.md`
- `_reversa_forward/011-admin-supplier-orders/requirements.md`
- `_reversa_forward/011-admin-supplier-orders/progress.jsonl`