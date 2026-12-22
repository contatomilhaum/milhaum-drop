-- AlterTable
ALTER TABLE "supplier_brand_pix_keys"
ADD COLUMN IF NOT EXISTS "logistic_address" VARCHAR(300);
