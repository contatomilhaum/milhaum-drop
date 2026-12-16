import { AppError } from "@/lib/http/error-response";
import { DropshippingAuditService } from "./audit.service";
import { ensureDropshippingCatalogSeeded } from "./catalog-seed";
import {
  MY_LISTINGS_PAGE_SIZE,
  catalogListQuerySchema,
  myListingsQuerySchema,
  saveCatalogItemSchema,
  supplierProductIdParamSchema,
  toPublicSupplierProductDto,
  type CatalogPaginatedResult,
  type DropshippingRepository,
  type MyListingsPaginatedResult,
  type PublicSupplierProductDto,
} from "./types";

export interface DropshippingCatalogServiceOptions {
  autoSeed?: boolean;
}

export class DropshippingCatalogService {
  private readonly autoSeed: boolean;

  constructor(
    private readonly repo: DropshippingRepository,
    private readonly audit: DropshippingAuditService,
    options: DropshippingCatalogServiceOptions = {}
  ) {
    this.autoSeed = options.autoSeed ?? true;
  }

  async listCatalog(
    userId: string,
    rawQuery: unknown
  ): Promise<CatalogPaginatedResult<PublicSupplierProductDto>> {
    if (this.autoSeed) {
      await ensureDropshippingCatalogSeeded(this.repo);
    }

    const query = catalogListQuerySchema.parse(rawQuery ?? {});
    const { items, total } = await this.repo.listCatalogProducts({
      userId,
      query: query.q,
      page: query.page,
      pageSize: query.pageSize,
    });

    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const effectivePage = Math.min(query.page, totalPages);

    if (effectivePage !== query.page && total > 0) {
      const adjusted = await this.repo.listCatalogProducts({
        userId,
        query: query.q,
        page: effectivePage,
        pageSize: query.pageSize,
      });
      return {
        items: adjusted.items.map((entry) =>
          toPublicSupplierProductDto(entry.product, entry.savedAt)
        ),
        total: adjusted.total,
        page: effectivePage,
        pageSize: query.pageSize,
        totalPages,
      };
    }

    return {
      items: items.map((entry) =>
        toPublicSupplierProductDto(entry.product, entry.savedAt)
      ),
      total,
      page: effectivePage,
      pageSize: query.pageSize,
      totalPages,
    };
  }

  async listMyListings(
    userId: string,
    rawQuery: unknown
  ): Promise<MyListingsPaginatedResult> {
    const query = myListingsQuerySchema.parse(rawQuery ?? {});
    const first = await this.repo.listSavedCatalogProducts({
      userId,
      query: query.q,
      page: query.page,
      pageSize: MY_LISTINGS_PAGE_SIZE,
    });

    const totalPages = Math.max(1, Math.ceil(first.total / MY_LISTINGS_PAGE_SIZE));
    const effectivePage = Math.min(query.page, totalPages);

    if (effectivePage !== query.page && first.total > 0) {
      const adjusted = await this.repo.listSavedCatalogProducts({
        userId,
        query: query.q,
        page: effectivePage,
        pageSize: MY_LISTINGS_PAGE_SIZE,
      });
      return {
        items: adjusted.items.map((entry) =>
          toPublicSupplierProductDto(entry.product, entry.savedAt)
        ),
        total: adjusted.total,
        totalAllSaved: adjusted.totalAllSaved,
        page: effectivePage,
        pageSize: MY_LISTINGS_PAGE_SIZE,
        totalPages,
      };
    }

    return {
      items: first.items.map((entry) =>
        toPublicSupplierProductDto(entry.product, entry.savedAt)
      ),
      total: first.total,
      totalAllSaved: first.totalAllSaved,
      page: effectivePage,
      pageSize: MY_LISTINGS_PAGE_SIZE,
      totalPages,
    };
  }

  async addToMyListings(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<{
    saved: true;
    supplierProductId: string;
    item: PublicSupplierProductDto;
  }> {
    const parsed = saveCatalogItemSchema.parse(rawInput);
    const product = await this.repo.findActiveCatalogProductById(
      parsed.supplierProductId
    );
    if (!product) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_PRODUCT_NOT_FOUND",
        message: "Produto não encontrado no Catálogo de Fabricantes.",
      });
    }

    const { savedAt } = await this.repo.saveCatalogItemForUser({
      userId,
      supplierProductId: product.id,
    });

    await this.audit.log({
      userId,
      entityType: "SAVED_ITEM",
      entityId: product.id,
      eventType: "DROPSHIPPING_SAVED_ADDED",
      ipAddress,
      metadata: { supplierSku: product.supplierSku },
    });

    return {
      saved: true,
      supplierProductId: product.id,
      item: toPublicSupplierProductDto(product, savedAt),
    };
  }

  async removeFromMyListings(
    userId: string,
    rawSupplierProductId: string,
    ipAddress: string | null | undefined
  ): Promise<{ removed: true; supplierProductId: string }> {
    const parsedId = supplierProductIdParamSchema.safeParse(rawSupplierProductId);
    if (!parsedId.success) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "supplierProductId",
        message: "Identificador de produto inválido.",
      });
    }

    const removed = await this.repo.removeSavedCatalogItemForUser({
      userId,
      supplierProductId: parsedId.data,
    });

    if (!removed) {
      throw new AppError({
        status: 404,
        code: "SAVED_ITEM_NOT_FOUND",
        message: "Produto não encontrado na sua lista Meus Favoritos.",
      });
    }

    await this.audit.log({
      userId,
      entityType: "SAVED_ITEM",
      entityId: parsedId.data,
      eventType: "DROPSHIPPING_SAVED_REMOVED",
      ipAddress,
    });

    return {
      removed: true,
      supplierProductId: parsedId.data,
    };
  }

  async getProductDetail(
    userId: string,
    rawSupplierProductId: string
  ): Promise<PublicSupplierProductDto> {
    if (this.autoSeed) {
      await ensureDropshippingCatalogSeeded(this.repo);
    }

    const parsedId = supplierProductIdParamSchema.safeParse(rawSupplierProductId);
    if (!parsedId.success) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "supplierProductId",
        message: "Identificador de produto inválido.",
      });
    }

    const found = await this.repo.findActiveCatalogProductDetailForUser({
      userId,
      supplierProductId: parsedId.data,
    });

    if (!found) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_PRODUCT_NOT_FOUND",
        message: "Produto não encontrado no Catálogo de Fabricantes.",
      });
    }

    return toPublicSupplierProductDto(found.product, found.savedAt);
  }

  async listAvailableForListingBuilder(
    userId: string
  ): Promise<PublicSupplierProductDto[]> {
    if (this.autoSeed) {
      await ensureDropshippingCatalogSeeded(this.repo);
    }

    const [savedPage, catalogPage] = await Promise.all([
      this.repo.listSavedCatalogProducts({
        userId,
        query: "",
        page: 1,
        pageSize: 50,
      }),
      this.repo.listCatalogProducts({
        userId,
        query: "",
        page: 1,
        pageSize: 50,
      }),
    ]);

    const seen = new Set<string>();
    const combined: PublicSupplierProductDto[] = [];

    for (const entry of savedPage.items) {
      seen.add(entry.product.id);
      combined.push(toPublicSupplierProductDto(entry.product, entry.savedAt));
    }

    for (const entry of catalogPage.items) {
      if (!seen.has(entry.product.id)) {
        combined.push(toPublicSupplierProductDto(entry.product, entry.savedAt));
      }
    }

    return combined;
  }
}
