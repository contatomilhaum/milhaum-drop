-- CreateEnum
CREATE TYPE "MarketplaceChannel" AS ENUM ('MERCADO_LIVRE', 'SHOPEE', 'TIKTOK_SHOP');

-- CreateEnum
CREATE TYPE "MarketplaceConnectionStatus" AS ENUM ('ACTIVE', 'SYNCING', 'REAUTH_REQUIRED', 'DISCONNECTED');

-- CreateTable
CREATE TABLE "marketplace_connections" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "marketplace" "MarketplaceChannel" NOT NULL,
    "external_seller_id" VARCHAR(128) NOT NULL,
    "store_name" VARCHAR(200) NOT NULL,
    "custom_label" VARCHAR(60),
    "access_token_encrypted" TEXT,
    "refresh_token_encrypted" TEXT,
    "token_expires_at" TIMESTAMPTZ(6),
    "refresh_expires_at" TIMESTAMPTZ(6),
    "status" "MarketplaceConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_sync_at" TIMESTAMPTZ(6),
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "marketplace_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_oauth_states" (
    "id" UUID NOT NULL,
    "state_hash" CHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "marketplace" "MarketplaceChannel" NOT NULL,
    "code_verifier" VARCHAR(128),
    "reconnect_connection_id" UUID,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_oauth_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "connection_id" UUID,
    "marketplace" "MarketplaceChannel",
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketplace_connections_user_id_status_idx" ON "marketplace_connections"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "marketplace_connections_user_id_marketplace_external_seller_key" ON "marketplace_connections"("user_id", "marketplace", "external_seller_id");

-- CreateIndex (RN-06: unicidade global de loja ativa entre usuários distintos)
CREATE UNIQUE INDEX "marketplace_connections_active_seller_uniq" ON "marketplace_connections"("marketplace", "external_seller_id") WHERE "status" <> 'DISCONNECTED';

-- CreateIndex
CREATE UNIQUE INDEX "marketplace_oauth_states_state_hash_key" ON "marketplace_oauth_states"("state_hash");

-- CreateIndex
CREATE INDEX "marketplace_oauth_states_user_id_idx" ON "marketplace_oauth_states"("user_id");

-- CreateIndex
CREATE INDEX "marketplace_oauth_states_expires_at_idx" ON "marketplace_oauth_states"("expires_at");

-- CreateIndex
CREATE INDEX "marketplace_audit_logs_user_id_created_at_idx" ON "marketplace_audit_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "marketplace_audit_logs_connection_id_created_at_idx" ON "marketplace_audit_logs"("connection_id", "created_at");

-- AddForeignKey
ALTER TABLE "marketplace_connections" ADD CONSTRAINT "marketplace_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_oauth_states" ADD CONSTRAINT "marketplace_oauth_states_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_audit_logs" ADD CONSTRAINT "marketplace_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_audit_logs" ADD CONSTRAINT "marketplace_audit_logs_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "marketplace_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
