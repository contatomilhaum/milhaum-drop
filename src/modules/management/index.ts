import { createObjectStorageProvider } from "@/lib/storage/object-storage";
import { ManagementAuditService } from "./audit.service";
import {
  ListingService,
  NoopListingPublicationHook,
} from "./listing.service";
import { PrismaManagementRepository } from "./prisma-management.repository";
import { ProductImportService } from "./product-import.service";
import { ProductService } from "./product.service";

export function createManagementModule() {
  const repo = new PrismaManagementRepository();
  const auditService = new ManagementAuditService(repo);
  const publicationHook = new NoopListingPublicationHook();
  const objectStorage = createObjectStorageProvider();

  return {
    repo,
    auditService,
    objectStorage,
    productService: new ProductService(repo, auditService),
    productImportService: new ProductImportService(repo, auditService),
    listingService: new ListingService(repo, auditService, publicationHook),
  };
}

export * from "./types";
