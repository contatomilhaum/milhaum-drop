import { AdminService } from "./admin.service";
import { AdminDropshippingImportService } from "./dropshipping-import.service";
import { AdminDropshippingService } from "./dropshipping.service";
import { PrismaAdminDropshippingRepository } from "./prisma-admin-dropshipping.repository";
import { PrismaAdminRepository } from "./prisma-admin.repository";
import { PrismaAdminSupplierOrdersRepository } from "./prisma-admin-supplier-orders.repository";
import { AdminSupplierOrdersService } from "./supplier-orders.service";
import { AdminSupplierPixService } from "./supplier-pix.service";

export function createAdminModule() {
  const repo = new PrismaAdminRepository();
  const dropshippingRepo = new PrismaAdminDropshippingRepository();
  const supplierOrdersRepo = new PrismaAdminSupplierOrdersRepository();
  return {
    repo,
    dropshippingRepo,
    supplierOrdersRepo,
    adminService: new AdminService(repo),
    dropshippingService: new AdminDropshippingService(dropshippingRepo),
    dropshippingImportService: new AdminDropshippingImportService(
      dropshippingRepo
    ),
    supplierPixService: new AdminSupplierPixService(dropshippingRepo),
    supplierOrdersService: new AdminSupplierOrdersService(supplierOrdersRepo),
  };
}

export * from "./admin.service";
export * from "./dropshipping-import.service";
export * from "./dropshipping.service";
export * from "./dropshipping.types";
export * from "./masking";
export * from "./supplier-orders.service";
export * from "./supplier-orders.types";
export * from "./supplier-pix.service";
export * from "./types";
