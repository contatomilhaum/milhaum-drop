-- AlterEnum
ALTER TYPE "SupplierOrderStatus" ADD VALUE IF NOT EXISTS 'PAID' AFTER 'CREATED';

-- CreateIndex
CREATE INDEX IF NOT EXISTS "supplier_orders_status_created_at_idx" ON "supplier_orders"("status", "created_at");
