-- AlterTable
ALTER TABLE "supplier_orders" ADD COLUMN     "brand" VARCHAR(120),
ADD COLUMN     "payment_receipt_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pix_amount" DECIMAL(12,2),
ADD COLUMN     "pix_key" VARCHAR(140),
ADD COLUMN     "pix_payload" TEXT,
ADD COLUMN     "send_via_whatsapp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "shipping_label_url" TEXT;

-- CreateTable
CREATE TABLE "supplier_brand_pix_keys" (
    "id" UUID NOT NULL,
    "brand_key" VARCHAR(120) NOT NULL,
    "brand_name" VARCHAR(120) NOT NULL,
    "pix_key" VARCHAR(140) NOT NULL,
    "merchant_name" VARCHAR(60) NOT NULL,
    "merchant_city" VARCHAR(40) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "supplier_brand_pix_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supplier_brand_pix_keys_brand_key_key" ON "supplier_brand_pix_keys"("brand_key");


-- Seed idempotente da tabela referencial de chaves PIX por marca de Dropshipping
INSERT INTO "supplier_brand_pix_keys" ("id", "brand_key", "brand_name", "pix_key", "merchant_name", "merchant_city", "active", "created_at", "updated_at")
VALUES
  ('a1000001-0000-4000-8000-000000000001', 'termosul', 'TermoSul', 'pix@termosul.com.br', 'TERMOSUL FABRICANTE', 'PORTO ALEGRE', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000002-0000-4000-8000-000000000002', 'norteaudio', 'NorteAudio', 'financeiro@norteaudio.com.br', 'NORTEAUDIO INDUSTRIAL', 'SAO PAULO', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000003-0000-4000-8000-000000000003', 'casaflex', 'CasaFlex', 'pix@casaflex.com.br', 'CASAFLEX UTILIDADES', 'CURITIBA', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000004-0000-4000-8000-000000000004', 'luminitech', 'LuminiTech', 'pagamentos@luminitech.com.br', 'LUMINITECH BRASIL', 'CAMPINAS', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000005-0000-4000-8000-000000000005', 'sultech', 'SulTech', 'pix@sultech.com.br', 'SULTECH FABRICA', 'JOINVILLE', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("brand_key") DO NOTHING;