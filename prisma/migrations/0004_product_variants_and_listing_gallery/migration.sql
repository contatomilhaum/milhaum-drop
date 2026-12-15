-- AlterTable
ALTER TABLE "internal_products" ADD COLUMN "variation_attributes" JSONB;

-- CreateTable
CREATE TABLE "product_variants" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "variant_sku" VARCHAR(80) NOT NULL,
    "label" VARCHAR(150) NOT NULL,
    "attributes" JSONB NOT NULL,
    "cost_price" DECIMAL(12,2),
    "extra_cost" DECIMAL(12,2),
    "image_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "catalog_listings"
    ADD COLUMN "image_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "is_kit" BOOLEAN NOT NULL DEFAULT false;

-- Backfill imagem principal existente em image_urls
UPDATE "catalog_listings"
SET "image_urls" = ARRAY["image_url"]
WHERE "image_url" IS NOT NULL AND array_length("image_urls", 1) IS NULL;

-- AlterTable
ALTER TABLE "catalog_listing_items"
    ADD COLUMN "product_variant_id" UUID,
    ADD COLUMN "sale_price" DECIMAL(12,2),
    ADD COLUMN "stock_quantity" INTEGER;

-- CreateIndex
CREATE INDEX "product_variants_product_id_deleted_at_idx" ON "product_variants"("product_id", "deleted_at");

-- CreateIndex
CREATE INDEX "product_variants_user_id_deleted_at_idx" ON "product_variants"("user_id", "deleted_at");

-- CreateIndex (SKU único por usuário entre variantes ativas)
CREATE UNIQUE INDEX "product_variants_active_sku_uniq" ON "product_variants"("user_id", "variant_sku") WHERE "deleted_at" IS NULL;

-- CreateIndex
CREATE INDEX "catalog_listing_items_product_variant_id_idx" ON "catalog_listing_items"("product_variant_id");

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "internal_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_listing_items" ADD CONSTRAINT "catalog_listing_items_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
