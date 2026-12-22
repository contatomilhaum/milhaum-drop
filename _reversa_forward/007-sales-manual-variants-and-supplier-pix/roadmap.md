# Roadmap: Venda Manual por Variação e PIX/Documentos no Pedido ao Fabricante

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16`
> Requirements: `_reversa_forward/007-sales-manual-variants-and-supplier-pix/requirements.md`
> Confidência: 🟢 CONFIRMADO

## 1. Resumo da abordagem
Estende `SalesService.createManualSaleFromListing` e `ManualSaleModal.tsx` para seleção explícita de variações/quantidades em anúncios multivariação, adiciona a tabela referencial `supplier_brand_pix_keys` e campos de PIX/documentos em `supplier_orders` (migração `0009`), gera payloads PIX EMVCo + QR Code com `qrcode`, amplia `ObjectStorageProvider` para aceitar `PDF` além de imagens, e adiciona tela modal em `/vendas` para envio posterior de etiqueta de despacho e comprovantes.

## 2. Princípios aplicados
| Princípio | Relação | Status |
|---|---|---|
| Monólito Modular (`src/modules/*`) | Mantém lógica de PIX, validação e documentos dentro de `src/modules/sales/` e `src/lib/storage/`. | respeita |

## 3. Decisões técnicas
| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|---|---|---|---|---|
| D-01 | Usar pacote `qrcode` + gerador EMVCo BR Code CRC16 puro em `src/modules/sales/pix.ts`. | Padrão oficial Banco Central sem API externa paga no MVP. | Serviço externo de cobrança/gateway. | 🟢 |
| D-02 | Estender `ObjectStorageProvider` para pasta `supplier-orders` aceitando `PDF`, `PNG`, `JPG`, `WebP` por magic bytes. | Reaproveita Vercel Blob em produção e disco local em dev. | Novo bucket/provedor separado. | 🟢 |