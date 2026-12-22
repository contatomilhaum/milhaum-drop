CREATE TABLE "analytics_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "analytics_audit_logs_user_id_created_at_idx" ON "analytics_audit_logs"("user_id", "created_at");

CREATE INDEX "sales_orders_user_id_status_marketplace_order_created_at_idx" ON "sales_orders"("user_id", "status", "marketplace", "order_created_at");
CREATE INDEX "sales_orders_user_id_catalog_listing_id_order_created_at_idx" ON "sales_orders"("user_id", "catalog_listing_id", "order_created_at");
CREATE INDEX "sales_order_items_sales_order_id_source_type_idx" ON "sales_order_items"("sales_order_id", "source_type");
CREATE INDEX "sales_order_items_supplier_product_id_sales_order_id_idx" ON "sales_order_items"("supplier_product_id", "sales_order_id");

ALTER TABLE "analytics_audit_logs"
    ADD CONSTRAINT "analytics_audit_logs_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
