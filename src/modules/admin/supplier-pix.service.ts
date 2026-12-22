import { AppError } from "@/lib/http/error-response";
import { normalizeBrandKey } from "@/modules/sales/pix";
import {
  adminDropshippingIdSchema,
  adminSupplierPixCreateSchema,
  adminSupplierPixUpdateSchema,
  maskPixKey,
  type AdminDropshippingRepository,
  type AdminSupplierPixDto,
  type AdminSupplierPixEntity,
} from "./dropshipping.types";

function toAdminSupplierPixDto(
  entity: AdminSupplierPixEntity
): AdminSupplierPixDto {
  return {
    id: entity.id,
    brandKey: entity.brandKey,
    brandName: entity.brandName,
    pixKey: entity.pixKey,
    merchantName: entity.merchantName,
    merchantCity: entity.merchantCity,
    logisticAddress: entity.logisticAddress,
    active: entity.active,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}

export class AdminSupplierPixService {
  constructor(private readonly repo: AdminDropshippingRepository) {}

  async listSuppliers(): Promise<AdminSupplierPixDto[]> {
    const items = await this.repo.listSuppliers();
    return items.map(toAdminSupplierPixDto);
  }

  async createSupplier(params: {
    actorUserId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminSupplierPixDto> {
    const parsed = adminSupplierPixCreateSchema.parse(params.rawInput);
    const brandKey = normalizeBrandKey(parsed.brandName);
    if (!brandKey) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "brandName",
        message: "Informe um nome de fornecedor válido.",
      });
    }

    const entity = await this.repo.createSupplierAndAudit({
      actorUserId: params.actorUserId,
      brandKey,
      brandName: parsed.brandName,
      pixKey: parsed.pixKey,
      pixKeyMasked: maskPixKey(parsed.pixKey),
      merchantName: parsed.merchantName,
      merchantCity: parsed.merchantCity,
      logisticAddress: parsed.logisticAddress,
      active: parsed.active,
      ipAnonymized: params.ipAnonymized,
    });

    return toAdminSupplierPixDto(entity);
  }

  async updateSupplier(params: {
    actorUserId: string;
    rawId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<AdminSupplierPixDto> {
    const id = adminDropshippingIdSchema.parse(params.rawId);
    const parsed = adminSupplierPixUpdateSchema.parse(params.rawInput);

    let brandKey: string | undefined;
    if (parsed.brandName !== undefined) {
      brandKey = normalizeBrandKey(parsed.brandName);
      if (!brandKey) {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "brandName",
          message: "Informe um nome de fornecedor válido.",
        });
      }
    }

    const updated = await this.repo.updateSupplierAndAudit({
      actorUserId: params.actorUserId,
      id,
      brandKey,
      brandName: parsed.brandName,
      pixKey: parsed.pixKey,
      pixKeyMasked: parsed.pixKey ? maskPixKey(parsed.pixKey) : undefined,
      merchantName: parsed.merchantName,
      merchantCity: parsed.merchantCity,
      logisticAddress: parsed.logisticAddress,
      active: parsed.active,
      ipAnonymized: params.ipAnonymized,
    });

    if (!updated) {
      throw new AppError({
        status: 404,
        code: "SUPPLIER_NOT_FOUND",
        message: "Fornecedor não encontrado.",
      });
    }

    return toAdminSupplierPixDto(updated);
  }
}
