-- Consolida eventuais imagens exclusivas de variações na galeria principal do produto (2b)
UPDATE "supplier_products" sp
SET
  "image_urls" = COALESCE(
    (
      SELECT ARRAY(
        SELECT DISTINCT u.url
        FROM (
          SELECT unnest(sp."image_urls") AS url
          UNION ALL
          SELECT svi."image_url" AS url
          FROM "supplier_variant_inventory" svi
          WHERE svi."supplier_product_id" = sp."id"
            AND svi."image_url" IS NOT NULL
            AND btrim(svi."image_url") <> ''
        ) AS u
      )
    ),
    sp."image_urls"
  ),
  "main_image_url" = COALESCE(
    sp."main_image_url",
    (
      SELECT svi."image_url"
      FROM "supplier_variant_inventory" svi
      WHERE svi."supplier_product_id" = sp."id"
        AND svi."image_url" IS NOT NULL
        AND btrim(svi."image_url") <> ''
      ORDER BY svi."created_at" ASC
      LIMIT 1
    )
  )
WHERE EXISTS (
  SELECT 1
  FROM "supplier_variant_inventory" svi
  WHERE svi."supplier_product_id" = sp."id"
    AND svi."image_url" IS NOT NULL
    AND btrim(svi."image_url") <> ''
);

-- AlterTable: remove coluna de imagem exclusiva por variação
ALTER TABLE "supplier_variant_inventory" DROP COLUMN "image_url";

-- Backfill seguro de imagens de amostra apenas nos SKUs iniciais sem fotos
UPDATE "supplier_products"
SET
  "main_image_url" = '/uploads/dropshipping/samples/tsl-gar-1.png',
  "image_urls" = ARRAY['/uploads/dropshipping/samples/tsl-gar-1.png', '/uploads/dropshipping/samples/tsl-gar-2.png', '/uploads/dropshipping/samples/tsl-gar-3.png']::TEXT[]
WHERE "supplier_sku" = 'TSL-GAR-500' AND "main_image_url" IS NULL AND COALESCE(array_length("image_urls", 1), 0) = 0;

UPDATE "supplier_products"
SET
  "main_image_url" = '/uploads/dropshipping/samples/nrt-fone-1.png',
  "image_urls" = ARRAY['/uploads/dropshipping/samples/nrt-fone-1.png', '/uploads/dropshipping/samples/nrt-fone-2.png']::TEXT[]
WHERE "supplier_sku" = 'NRT-FONE-IPX5' AND "main_image_url" IS NULL AND COALESCE(array_length("image_urls", 1), 0) = 0;

UPDATE "supplier_products"
SET
  "main_image_url" = '/uploads/dropshipping/samples/csf-org-1.png',
  "image_urls" = ARRAY['/uploads/dropshipping/samples/csf-org-1.png', '/uploads/dropshipping/samples/csf-org-2.png']::TEXT[]
WHERE "supplier_sku" = 'CSF-KIT-ORG-3' AND "main_image_url" IS NULL AND COALESCE(array_length("image_urls", 1), 0) = 0;

UPDATE "supplier_products"
SET
  "main_image_url" = '/uploads/dropshipping/samples/lmt-led-1.png',
  "image_urls" = ARRAY['/uploads/dropshipping/samples/lmt-led-1.png', '/uploads/dropshipping/samples/lmt-led-2.png']::TEXT[]
WHERE "supplier_sku" = 'LMT-LED-RING' AND "main_image_url" IS NULL AND COALESCE(array_length("image_urls", 1), 0) = 0;

UPDATE "supplier_products"
SET
  "main_image_url" = '/uploads/dropshipping/samples/fsc-moc-1.png',
  "image_urls" = ARRAY['/uploads/dropshipping/samples/fsc-moc-1.png', '/uploads/dropshipping/samples/fsc-moc-2.png']::TEXT[]
WHERE "supplier_sku" = 'FSC-MOC-156' AND "main_image_url" IS NULL AND COALESCE(array_length("image_urls", 1), 0) = 0;
