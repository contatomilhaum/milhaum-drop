import { AppError } from "@/lib/http/error-response";
import { ManagementAuditService } from "./audit.service";
import {
  createProductSchema,
  listQuerySchema,
  toPublicInternalProductDto,
  updateProductSchema,
  type ManagementRepository,
  type PaginatedResult,
  type PublicInternalProductDto,
} from "./types";

export class ProductService {
  constructor(
    private readonly repo: ManagementRepository,
    private readonly audit: ManagementAuditService
  ) {}

  async listProducts(
    userId: string,
    rawQuery: unknown
  ): Promise<PaginatedResult<PublicInternalProductDto>> {
    const query = listQuerySchema.parse(rawQuery ?? {});
    const { items, total } = await this.repo.listProductsByUser({
      userId,
      query: query.q,
      page: query.page,
      pageSize: query.pageSize,
    });

    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    return {
      items: items.map((item) =>
        toPublicInternalProductDto(item, item.linkedListingsCount)
      ),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages,
    };
  }

  async createProduct(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicInternalProductDto> {
    const parsed = createProductSchema.parse(rawInput);

    const existing = await this.repo.findActiveProductBySku(
      userId,
      parsed.internalSku
    );
    if (existing) {
      throw new AppError({
        status: 409,
        code: "PRODUCT_SKU_CONFLICT",
        field: "internalSku",
        message: `Já existe um produto ativo com o SKU Interno "${parsed.internalSku}".`,
      });
    }

    const created = await this.repo.createProduct({
      userId,
      internalSku: parsed.internalSku,
      title: parsed.title,
      imageUrl: parsed.imageUrl ?? null,
      costPrice: parsed.costPrice,
      extraCost: parsed.extraCost ?? 0,
      brand: parsed.brand ?? null,
      ncm: parsed.ncm ?? null,
      weightKg: parsed.weightKg ?? null,
      heightCm: parsed.heightCm ?? null,
      widthCm: parsed.widthCm ?? null,
      lengthCm: parsed.lengthCm ?? null,
    });

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: created.id,
      eventType: "PRODUCT_CREATED",
      ipAddress,
      metadata: { internalSku: created.internalSku },
    });

    return toPublicInternalProductDto(created, 0);
  }

  async updateProduct(
    productId: string,
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<PublicInternalProductDto> {
    const existing = await this.repo.findProductById(productId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto não encontrado.",
      });
    }

    const parsed = updateProductSchema.parse(rawInput);

    if (
      parsed.internalSku &&
      parsed.internalSku.toLowerCase() !== existing.internalSku.toLowerCase()
    ) {
      const conflict = await this.repo.findActiveProductBySku(
        userId,
        parsed.internalSku
      );
      if (conflict && conflict.id !== productId) {
        throw new AppError({
          status: 409,
          code: "PRODUCT_SKU_CONFLICT",
          field: "internalSku",
          message: `Já existe um produto ativo com o SKU Interno "${parsed.internalSku}".`,
        });
      }
    }

    const updated = await this.repo.updateProduct(productId, parsed);
    const linkedListingsCount =
      await this.repo.countLinkedListingsForProduct(productId);

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: productId,
      eventType: "PRODUCT_UPDATED",
      ipAddress,
      metadata: {
        internalSku: updated.internalSku,
        updatedFields: Object.keys(parsed),
      },
    });

    return toPublicInternalProductDto(updated, linkedListingsCount);
  }

  async deleteProduct(
    productId: string,
    userId: string,
    options: { confirmUnlink?: boolean },
    ipAddress: string | null | undefined
  ): Promise<{ deletedId: string; unlinkedListingsCount: number }> {
    const existing = await this.repo.findProductById(productId);
    if (!existing || existing.userId !== userId) {
      throw new AppError({
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        message: "Produto não encontrado.",
      });
    }

    const linkedCount =
      await this.repo.countLinkedListingsForProduct(productId);

    if (linkedCount > 0 && !options.confirmUnlink) {
      throw new AppError({
        status: 409,
        code: "PRODUCT_LINKED_TO_LISTINGS",
        message: `Este produto está vinculado a ${linkedCount} anúncio(s). Confirme para desvincular e excluir.`,
      });
    }

    await this.repo.softDeleteProductAndUnlink(productId);

    await this.audit.log({
      userId,
      entityType: "PRODUCT",
      entityId: productId,
      eventType: "PRODUCT_DELETED",
      ipAddress,
      metadata: {
        internalSku: existing.internalSku,
        unlinkedListingsCount: linkedCount,
      },
    });

    return {
      deletedId: productId,
      unlinkedListingsCount: linkedCount,
    };
  }
}
