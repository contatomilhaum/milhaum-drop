import { createObjectStorageProvider } from "@/lib/storage/object-storage";
import { PrismaDropshippingRepository } from "@/modules/dropshipping/prisma-dropshipping.repository";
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
  const dropshippingRepo = new PrismaDropshippingRepository();
  const auditService = new ManagementAuditService(repo);
  const publicationHook = new NoopListingPublicationHook();
  const objectStorage = createObjectStorageProvider();

  return {
    repo,
    dropshippingRepo,
    auditService,
    objectStorage,
    productService: new ProductService(repo, auditService),
    productImportService: new ProductImportService(repo, auditService),
    listingService: new ListingService(
      repo,
      auditService,
      publicationHook,
      dropshippingRepo
    ),
  };
}

export * from "./types";
