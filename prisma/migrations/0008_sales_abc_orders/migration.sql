-- CreateEnum
CREATE TYPE "SalesOrderOrigin" AS ENUM ('MARKETPLACE', 'MANUAL');

-- CreateEnum
CREATE TYPE "SalesOrderStatus" AS ENUM ('PENDING', 'PAID', 'CANCELED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SupplierOrderStatus" AS ENUM ('CREATED', 'SENT', 'CANCELED');

-- CreateTable
CREATE TABLE "sales_orders" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "origin_type" "SalesOrderOrigin" NOT NULL,
    "connection_id" UUID,
    "marketplace" "MarketplaceChannel",
    "catalog_listing_id" UUID,
    "external_order_id" VARCHAR(128) NOT NULL,
    "external_listing_id" VARCHAR(128),
    "status" "SalesOrderStatus" NOT NULL DEFAULT 'PAID',
    "logistic_type" VARCHAR(80),
    "order_created_at" TIMESTAMPTZ(6) NOT NULL,
    "order_approved_at" TIMESTAMPTZ(6),
    "gross_total" DECIMAL(12,2) NOT NULL,
    "marketplace_commission" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "shipping_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "marketplace_net_amount" DECIMAL(12,2) NOT NULL,
    "tax_rate_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "product_cost_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "extra_cost_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "eventual_cost_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "net_profit" DECIMAL(12,2) NOT NULL,
    "margin_pct" DECIMAL(6,2) NOT NULL,
    "is_estimated" BOOLEAN NOT NULL DEFAULT false,
    "synced_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_order_items" (
    "id" UUID NOT NULL,
    "sales_order_id" UUID NOT NULL,
    "source_type" "ManagementItemSource",
    "internal_product_id" UUID,
    "product_variant_id" UUID,
    "supplier_product_id" UUID,
    "supplier_variant_id" UUID,
    "external_listing_id" VARCHAR(128),
    "external_sku" VARCHAR(80),
    "title" VARCHAR(255) NOT NULL,
    "image_url" TEXT,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "total_price" DECIMAL(12,2) NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "extra_cost_snapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cost_linked" BOOLEAN NOT NULL DEFAULT false,
    "item_net_amount" DECIMAL(12,2) NOT NULL,
    "item_tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "item_profit" DECIMAL(12,2) NOT NULL,
    "item_margin_pct" DECIMAL(6,2) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_eventual_costs" (
    "id" UUID NOT NULL,
    "sales_order_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_eventual_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_user_settings" (
    "user_id" UUID NOT NULL,
    "default_tax_rate_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_user_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "sales_connection_tax_overrides" (
    "connection_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "tax_rate_pct" DECIMAL(5,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_connection_tax_overrides_pkey" PRIMARY KEY ("connection_id")
);

-- CreateTable
CREATE TABLE "supplier_orders" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "sales_order_item_id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "supplier_variant_id" UUID,
    "supplier_name" VARCHAR(150) NOT NULL,
    "variant_sku" VARCHAR(80) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "recipient_summary" JSONB NOT NULL,
    "copyable_summary" TEXT NOT NULL,
    "status" "SupplierOrderStatus" NOT NULL DEFAULT 'CREATED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sales_orders_user_id_order_created_at_idx" ON "sales_orders"("user_id", "order_created_at");

-- CreateIndex
CREATE INDEX "sales_orders_user_id_status_order_created_at_idx" ON "sales_orders"("user_id", "status", "order_created_at");

-- CreateIndex
CREATE INDEX "sales_orders_user_id_origin_type_marketplace_idx" ON "sales_orders"("user_id", "origin_type", "marketplace");

-- CreateIndex
CREATE UNIQUE INDEX "sales_orders_user_id_connection_id_external_order_id_key" ON "sales_orders"("user_id", "connection_id", "external_order_id");

-- CreateIndex
CREATE INDEX "sales_order_items_sales_order_id_idx" ON "sales_order_items"("sales_order_id");

-- CreateIndex
CREATE INDEX "sales_order_items_internal_product_id_idx" ON "sales_order_items"("internal_product_id");

-- CreateIndex
CREATE INDEX "sales_order_items_supplier_product_id_idx" ON "sales_order_items"("supplier_product_id");

-- CreateIndex
CREATE INDEX "order_eventual_costs_sales_order_id_created_at_idx" ON "order_eventual_costs"("sales_order_id", "created_at");

-- CreateIndex
CREATE INDEX "sales_connection_tax_overrides_user_id_idx" ON "sales_connection_tax_overrides"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_orders_sales_order_item_id_key" ON "supplier_orders"("sales_order_item_id");

-- CreateIndex
CREATE INDEX "supplier_orders_user_id_created_at_idx" ON "supplier_orders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "sales_audit_logs_user_id_created_at_idx" ON "sales_audit_logs"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "marketplace_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_catalog_listing_id_fkey" FOREIGN KEY ("catalog_listing_id") REFERENCES "catalog_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_internal_product_id_fkey" FOREIGN KEY ("internal_product_id") REFERENCES "internal_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_items" ADD CONSTRAINT "sales_order_items_supplier_variant_id_fkey" FOREIGN KEY ("supplier_variant_id") REFERENCES "supplier_variant_inventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_eventual_costs" ADD CONSTRAINT "order_eventual_costs_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_eventual_costs" ADD CONSTRAINT "order_eventual_costs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_user_settings" ADD CONSTRAINT "sales_user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_connection_tax_overrides" ADD CONSTRAINT "sales_connection_tax_overrides_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "marketplace_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_connection_tax_overrides" ADD CONSTRAINT "sales_connection_tax_overrides_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_orders" ADD CONSTRAINT "supplier_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_orders" ADD CONSTRAINT "supplier_orders_sales_order_item_id_fkey" FOREIGN KEY ("sales_order_item_id") REFERENCES "sales_order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_orders" ADD CONSTRAINT "supplier_orders_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_orders" ADD CONSTRAINT "supplier_orders_supplier_variant_id_fkey" FOREIGN KEY ("supplier_variant_id") REFERENCES "supplier_variant_inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_audit_logs" ADD CONSTRAINT "sales_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

