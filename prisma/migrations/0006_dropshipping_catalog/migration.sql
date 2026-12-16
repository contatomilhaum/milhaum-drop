-- CreateEnum
CREATE TYPE "SupplierVariantAvailability" AS ENUM ('IN_STOCK', 'OUT_OF_STOCK');

-- AlterTable
ALTER TABLE "catalog_listing_items" ADD COLUMN "supplier_variant_id" UUID;

-- CreateTable
CREATE TABLE "supplier_products" (
    "id" UUID NOT NULL,
    "supplier_name" VARCHAR(150) NOT NULL,
    "supplier_sku" VARCHAR(80) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "main_image_url" TEXT,
    "image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "base_cost_price" DECIMAL(12,2) NOT NULL,
    "brand" VARCHAR(120),
    "ncm" VARCHAR(20),
    "weight_kg" DECIMAL(10,3),
    "height_cm" DECIMAL(10,2),
    "width_cm" DECIMAL(10,2),
    "length_cm" DECIMAL(10,2),
    "has_variants" BOOLEAN NOT NULL DEFAULT false,
    "variation_attributes" JSONB,
    "stock_quantity" INTEGER NOT NULL DEFAULT 0,
    "track_quantity" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "supplier_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_variant_inventory" (
    "id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "variant_name" VARCHAR(150) NOT NULL,
    "variant_sku" VARCHAR(80) NOT NULL,
    "attributes" JSONB NOT NULL,
    "cost_price" DECIMAL(12,2) NOT NULL,
    "track_quantity" BOOLEAN NOT NULL DEFAULT true,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "availability_status" "SupplierVariantAvailability" NOT NULL DEFAULT 'IN_STOCK',
    "image_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "supplier_variant_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_saved_catalog_items" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_saved_catalog_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dropshipping_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dropshipping_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supplier_products_supplier_sku_key" ON "supplier_products"("supplier_sku");

-- CreateIndex
CREATE INDEX "supplier_products_active_created_at_idx" ON "supplier_products"("active", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_variant_inventory_variant_sku_key" ON "supplier_variant_inventory"("variant_sku");

-- CreateIndex
CREATE INDEX "supplier_variant_inventory_supplier_product_id_idx" ON "supplier_variant_inventory"("supplier_product_id");

-- CreateIndex
CREATE INDEX "user_saved_catalog_items_user_id_created_at_idx" ON "user_saved_catalog_items"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_saved_catalog_items_user_id_supplier_product_id_key" ON "user_saved_catalog_items"("user_id", "supplier_product_id");

-- CreateIndex
CREATE INDEX "dropshipping_audit_logs_user_id_created_at_idx" ON "dropshipping_audit_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "catalog_listing_items_dropshipping_product_id_idx" ON "catalog_listing_items"("dropshipping_product_id");

-- CreateIndex
CREATE INDEX "catalog_listing_items_supplier_variant_id_idx" ON "catalog_listing_items"("supplier_variant_id");

-- AddForeignKey
ALTER TABLE "catalog_listing_items" ADD CONSTRAINT "catalog_listing_items_dropshipping_product_id_fkey" FOREIGN KEY ("dropshipping_product_id") REFERENCES "supplier_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_listing_items" ADD CONSTRAINT "catalog_listing_items_supplier_variant_id_fkey" FOREIGN KEY ("supplier_variant_id") REFERENCES "supplier_variant_inventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_variant_inventory" ADD CONSTRAINT "supplier_variant_inventory_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_saved_catalog_items" ADD CONSTRAINT "user_saved_catalog_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_saved_catalog_items" ADD CONSTRAINT "user_saved_catalog_items_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dropshipping_audit_logs" ADD CONSTRAINT "dropshipping_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
