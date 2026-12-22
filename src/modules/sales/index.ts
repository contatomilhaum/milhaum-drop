import { PrismaDropshippingRepository } from "@/modules/dropshipping/prisma-dropshipping.repository";
import { SalesAuditService } from "./audit.service";
import { PrismaSalesRepository } from "./prisma-sales.repository";
import { NoopMarketplaceOrderSyncPort, SalesService } from "./sales.service";
import {
  NoopSupplierOrderDispatchHook,
  SupplierOrderService,
} from "./supplier-order.service";

export function createSalesModule() {
  const repo = new PrismaSalesRepository();
  const dropshippingRepo = new PrismaDropshippingRepository();
  const auditService = new SalesAuditService(repo);
  const syncPort = new NoopMarketplaceOrderSyncPort();
  const dispatchHook = new NoopSupplierOrderDispatchHook();

  return {
    repo,
    auditService,
    salesService: new SalesService(repo, auditService, syncPort),
    supplierOrderService: new SupplierOrderService(
      repo,
      auditService,
      dropshippingRepo,
      dispatchHook
    ),
  };
}

export * from "./calculations";
export * from "./pix";
export * from "./types";
