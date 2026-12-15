-- AlterEnum
CREATE TYPE "CatalogListingStatus_new" AS ENUM ('NOT_CONNECTED', 'CONNECTED', 'ARCHIVED');

ALTER TABLE "catalog_listings" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "catalog_listings"
  ALTER COLUMN "status" TYPE "CatalogListingStatus_new"
  USING (
    CASE
      WHEN "status"::text = 'ARCHIVED' THEN 'ARCHIVED'::"CatalogListingStatus_new"
      ELSE 'NOT_CONNECTED'::"CatalogListingStatus_new"
    END
  );

ALTER TYPE "CatalogListingStatus" RENAME TO "CatalogListingStatus_old";
ALTER TYPE "CatalogListingStatus_new" RENAME TO "CatalogListingStatus";
DROP TYPE "CatalogListingStatus_old";

ALTER TABLE "catalog_listings" ALTER COLUMN "status" SET DEFAULT 'NOT_CONNECTED';
