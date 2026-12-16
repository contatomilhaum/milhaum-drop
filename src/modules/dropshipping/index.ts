import { createObjectStorageProvider } from "@/lib/storage/object-storage";
import { DropshippingAuditService } from "./audit.service";
import { DropshippingCatalogService } from "./catalog.service";
import { PrismaDropshippingRepository } from "./prisma-dropshipping.repository";

export function createDropshippingModule() {
  const repo = new PrismaDropshippingRepository();
  const auditService = new DropshippingAuditService(repo);
  const objectStorage = createObjectStorageProvider();
  const catalogService = new DropshippingCatalogService(repo, auditService);

  return {
    repo,
    auditService,
    objectStorage,
    catalogService,
  };
}

export * from "./catalog-seed";
export * from "./types";
