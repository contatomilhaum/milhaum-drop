# Legacy Impact: 007-sales-manual-variants-and-supplier-pix

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16`
> Cenário: `legado`
> Política de edição (`.reversa/reversa-config.json`): `allowLegacyEdits: true`; `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", ...]`

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `package.json` / `package-lock.json` | `Dependências` | `componente-novo` | LOW | Adiciona `qrcode` e `@types/qrcode` para geração local de QR Code PIX. |
| `prisma/schema.prisma` & `0009_supplier_order_pix_and_docs` | `Banco de Dados` | `delta-de-dados` | HIGH | Cria `supplier_brand_pix_keys` e amplia `supplier_orders` com PIX e URLs de documentos. |
| `src/lib/storage/{image-validation,object-storage}.ts` | `Infraestrutura` | `delta-de-contrato-externo` | MEDIUM | Suporta pasta `supplier-orders` e validação por magic bytes de `PDF` (`%PDF-`) além de imagens. |
| `src/modules/management/{types,listing.service}.ts` | `management` | `delta-de-contrato-externo` | LOW | Expõe `listingItemId` em `linkedProducts` para seleção precisa de variações na venda manual. |
| `src/modules/sales/{pix,types,sales.service,supplier-order.service,prisma-sales.repository,index}.ts` | `sales` | `regra-alterada` | HIGH | Venda manual filtra variações/quantidades selecionadas; despacho gera PIX por marca e valida documentos/WhatsApp. |
| `src/app/api/sales/**` & `src/components/{management/ManualSaleModal,sales/*}.tsx` | `sales` / `management` (UI/API) | `componente-novo` | MEDIUM | Endpoints de preview PIX, upload de documentos e edição posterior + modais atualizados. |

## Preservadas
- `RN-DRP-01`, `RN-AUTH-05`, `RN-MKT-01`, `RN-08` (venda manual restrita a `NOT_CONNECTED`) permanecem preservadas.

## Modificadas
- `RF-10` (`006`): venda manual em anúncios multivariação passa a exigir seleção de variação(ões) e quantidade(s), corrigindo a soma global de custos.
- `RF-09` (`006`): despacho ao fabricante passa a gerar QR Code PIX por marca e aceitar comprovantes/etiqueta ou envio via WhatsApp.

| `src/components/sales/SupplierOrderModal.tsx` & `src/modules/sales/{types,supplier-order.service,prisma-sales.repository}.ts` | `sales` | `regra-alterada` | MEDIUM | Remove formulário de entrega ao destinatário (`recipientSummary` opcional, pois dados vêm na etiqueta de despacho). |
| `src/components/management/{ManualSaleModal,ListingsManagementClient}.tsx` | `management` / `sales` (UI) | `regra-nova` | LOW | Exibe confirmação pós-venda manual para produtos Dropshipping oferecendo abrir diretamente `"Criar pedido ao fabricante"`. |
