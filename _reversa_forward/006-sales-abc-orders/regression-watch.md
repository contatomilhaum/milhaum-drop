# Regression Watch: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Origem: regras 🟢 modificadas ou acopladas identificadas em `_reversa_forward/006-sales-abc-orders/legacy-impact.md`

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-DRP-01`) e `_reversa_sdd/catalogo-e-favoritos-dropshipping/design.md#riscos-e-lacunas` | Pedido ao fabricante de dropshipping ocorre apenas em `/vendas` (`SupplierOrderService`) exigindo `accessTier === "ACTIVE"`, `profileCompleted && cpf` e reserva atômica em `SupplierVariantInventory`/`SupplierProduct`; vitrine `/dropshipping` permanece sem botão de pedido direto. | `presença` | Despacho permitido para conta `DEMO`, sem `CPF`, sem decremento atômico de estoque, ou retorno de botão de pedido direto em `/dropshipping`. |
| W002 | `_reversa_sdd/state-machines.md#2-cataloglistingstatus-cataloglistingstatus` | A ação `"Efetuar venda manual"` (`POST /api/management/listings/[id]/manual-sale`) é permitida exclusivamente quando `CatalogListing.status === "NOT_CONNECTED"` e bloqueada com HTTP `409` para `CONNECTED` ou `ARCHIVED`. | `presença` | Botão exibido em anúncios `CONNECTED` ou criação de venda manual aceita para anúncio já conectado. |

## Observações

> Regras novas ou originalmente classificadas como 🟡/🔴 implementadas nesta entrega (sem peso de regressão até confirmação em futura re-extração `/reversa`).

- `RF-01` / `RN-03`: Persistência local de pedidos com `MarketplaceOrderSyncPort` extensível, idempotência por `(userId, connectionId, externalOrderId)` e ausência de geração automática de vendas simuladas.
- `RF-02` / `RF-03` / `RF-04` / `RF-05` (`RN-01`, `RN-02`): Listagem paginada (`20`/pág.) em `/vendas`, filtros avançados, demonstrativo expandido, inclusão/remoção de custo eventual em centavos inteiros, proteção contra divisão por zero (`0,00%`) e alerta `"Custo não associado"`.
- `RF-06` (`RN-07`): Alíquota de imposto configurável (`0%`–`100%`) por conta conectada com fallback na alíquota padrão global do usuário (inclusive para vendas manuais).
- `RF-07` (`RN-05`, `RN-07`): Curva ABC em `/vendas/curva-abc` classificada sobre faturamento bruto acumulado (`A <= 80%`, `B <= 95%`, `C <= 100%`, `Z = 0` vendas), excluindo pedidos `CANCELED` e `REFUNDED` dos totais padrão.
- `RF-08`: Alternância de privacidade visual (ocultar valores monetários) e layout responsivo PWA a partir de `360 px`.

## Histórico de re-extrações

<!-- Preenchido pelo agente reverso em futura execução de /reversa. -->

## Arquivadas

<!-- Watch items arquivados após estabilização em re-extrações futuras. -->