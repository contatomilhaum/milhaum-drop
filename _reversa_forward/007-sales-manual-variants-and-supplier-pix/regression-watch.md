# Regression Watch: 007-sales-manual-variants-and-supplier-pix

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16`

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W003 | `_reversa_sdd/addenda/006-sales-abc-orders.md#resumo-da-entrega` (`RF-10`) | Venda manual em anúncio `!isKit` com múltiplas variações exige `selectedItems` e soma apenas o custo das variações e quantidades vendidas. | `presença` | Custo da venda somando todas as variações não vendidas do anúncio. |
| W004 | `_reversa_sdd/addenda/006-sales-abc-orders.md#resumo-da-entrega` (`RF-09`) | Criação de `SupplierOrder` gera PIX pela marca em `SupplierBrandPixKey` e exige comprovante de pagamento salvo quando `sendViaWhatsapp = true`; etiqueta permanece opcional e editável depois. | `presença` | Criação permitida sem comprovante e sem WhatsApp marcado, ou etiqueta bloqueando envio posterior. |

## Histórico de re-extrações
## Arquivadas