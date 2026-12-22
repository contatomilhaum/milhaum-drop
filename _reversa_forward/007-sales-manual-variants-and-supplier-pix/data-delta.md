# Data Delta: 007-sales-manual-variants-and-supplier-pix

- **Nova tabela `supplier_brand_pix_keys` (`SupplierBrandPixKey`):** `id`, `brand_key` (unique), `brand_name`, `pix_key`, `merchant_name`, `merchant_city`, `active`, `created_at`, `updated_at`, com seed inicial para `TermoSul`, `NorteAudio`, `CasaFlex`, `LuminiTech` e `SulTech`.
- **Alteração em `supplier_orders` (`SupplierOrder`):** inclusão de `brand`, `pix_key`, `pix_payload`, `pix_amount`, `shipping_label_url`, `payment_receipt_urls` (`TEXT[]`), `send_via_whatsapp` (`BOOLEAN`).
- **Migração:** `0009_supplier_order_pix_and_docs`.