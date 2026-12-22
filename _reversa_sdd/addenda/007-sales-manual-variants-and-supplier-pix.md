# Adendo de Entrega: Venda Manual por Variação e PIX/Documentos no Pedido ao Fabricante

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16T17:35:00-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-16.

## Resumo da entrega

Foram entregues as evoluções da fase `007` sobre o módulo **Vendas** e **Gerenciamento > Anúncios**: (1) o formulário e o serviço de `"Efetuar venda manual"` passam a solicitar seleção explícita da(s) variação(ões) vendida(s) e sua(s) quantidade(s) em anúncios não-kit multivariação (e quantidade em item único/kit), corrigindo a soma indevida do custo de todas as variações; (2) foi criada a tabela referencial `supplier_brand_pix_keys` baseada na marca (`brand`) do produto de dropshipping com seed inicial e geração de **QR Code PIX + PIX Copia e Cola** no padrão EMVCo; e (3) o fluxo `"Criar pedido ao fabricante"` passou a aceitar upload de `PDF`, `PNG`, `JPG` e `WebP` até `5 MB` exigindo comprovante de pagamento (ou marcação do checkbox `"Desejo enviar documentos pelo WhatsApp"`), mantendo a etiqueta de despacho opcional e enviável posteriormente na tela/modal dedicada em `/vendas`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | Passou a incluir `supplier_brand_pix_keys` e campos de PIX/documentos em `supplier_orders` (migração `0009_supplier_order_pix_and_docs`). |
| `_reversa_sdd/domain.md` | `#3-regras-de-negócio-principais` | `regra-alterada` | Venda manual (`RF-10`) passou a computar apenas variações e quantidades selecionadas; despacho ao fabricante (`RF-09`) passou a gerar QR Code PIX por marca e exigir comprovante ou WhatsApp. |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `componente-novo` | Adicionados endpoints `/api/sales/orders/[id]/items/[itemId]/supplier-pix`, `/api/sales/supplier-orders/upload` e `/api/sales/supplier-orders/[supplierOrderId]/documents`. |

## Regras sob vigilância

- `W003`, `W004` — detalhes em `_reversa_forward/007-sales-manual-variants-and-supplier-pix/regression-watch.md`.

## Fontes

- `_reversa_forward/007-sales-manual-variants-and-supplier-pix/legacy-impact.md`
- `_reversa_forward/007-sales-manual-variants-and-supplier-pix/regression-watch.md`
- `_reversa_forward/007-sales-manual-variants-and-supplier-pix/requirements.md`


## Atualização 2026-12-22 (Emenda E001)

- Removido o formulário `"DADOS DE ENTREGA AO DESTINATÁRIO"` de `SupplierOrderModal.tsx` e tornado `recipientSummary` opcional em `supplierOrderCreateSchema` / `SupplierOrderService`, pois os dados do destinatário são repassados via etiqueta de despacho.
- Adicionada confirmação imediata em `ManualSaleModal.tsx` e `ListingsManagementClient.tsx` ao finalizar `"Efetuar venda manual"` de anúncios com produto `DROPSHIPPING`, perguntando se o usuário deseja também criar o pedido ao Fabricante na sequência.
