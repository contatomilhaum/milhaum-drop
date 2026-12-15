-- CreateEnum
CREATE TYPE "CatalogListingStatus" AS ENUM ('DRAFT', 'READY_FOR_INTEGRATION', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ManagementItemSource" AS ENUM ('OWN', 'DROPSHIPPING');

-- CreateTable
CREATE TABLE "internal_products" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "internal_sku" VARCHAR(80) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "image_url" TEXT,
    "cost_price" DECIMAL(12,2) NOT NULL,
    "extra_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "brand" VARCHAR(120),
    "ncm" VARCHAR(20),
    "weight_kg" DECIMAL(10,3),
    "height_cm" DECIMAL(10,2),
    "width_cm" DECIMAL(10,2),
    "length_cm" DECIMAL(10,2),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "internal_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_listings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "sale_price" DECIMAL(12,2) NOT NULL,
    "stock_quantity" INTEGER NOT NULL DEFAULT 0,
    "own_product_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "dropshipping_product_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "brand" VARCHAR(120),
    "ncm" VARCHAR(20),
    "weight_kg" DECIMAL(10,3),
    "height_cm" DECIMAL(10,2),
    "width_cm" DECIMAL(10,2),
    "length_cm" DECIMAL(10,2),
    "status" "CatalogListingStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "catalog_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_listing_items" (
    "id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "source_type" "ManagementItemSource" NOT NULL,
    "internal_product_id" UUID,
    "dropshipping_product_id" UUID,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_listing_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "management_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "management_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "internal_products_user_id_deleted_at_created_at_idx" ON "internal_products"("user_id", "deleted_at", "created_at");

-- CreateIndex (RN-05: SKU Interno único por usuário entre produtos ativos)
CREATE UNIQUE INDEX "internal_products_active_sku_uniq" ON "internal_products"("user_id", "internal_sku") WHERE "deleted_at" IS NULL;

-- CreateIndex
CREATE INDEX "catalog_listings_user_id_deleted_at_created_at_idx" ON "catalog_listings"("user_id", "deleted_at", "created_at");

-- CreateIndex
CREATE INDEX "catalog_listings_user_id_status_idx" ON "catalog_listings"("user_id", "status");

-- CreateIndex
CREATE INDEX "catalog_listing_items_listing_id_sort_order_idx" ON "catalog_listing_items"("listing_id", "sort_order");

-- CreateIndex
CREATE INDEX "catalog_listing_items_internal_product_id_idx" ON "catalog_listing_items"("internal_product_id");

-- CreateIndex
CREATE INDEX "management_audit_logs_user_id_created_at_idx" ON "management_audit_logs"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "internal_products" ADD CONSTRAINT "internal_products_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_listings" ADD CONSTRAINT "catalog_listings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_listing_items" ADD CONSTRAINT "catalog_listing_items_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "catalog_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_listing_items" ADD CONSTRAINT "catalog_listing_items_internal_product_id_fkey" FOREIGN KEY ("internal_product_id") REFERENCES "internal_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "management_audit_logs" ADD CONSTRAINT "management_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
