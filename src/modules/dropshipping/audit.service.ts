import { anonymizeIp } from "@/lib/db/prisma";
import type {
  DropshippingAuditLogInput,
  DropshippingRepository,
} from "./types";

export class DropshippingAuditService {
  constructor(private readonly repo: DropshippingRepository) {}

  async log(
    input: Omit<DropshippingAuditLogInput, "ipAnonymized"> & {
      ipAddress: string | null | undefined;
    }
  ): Promise<void> {
    await this.repo.createAuditLog({
      userId: input.userId ?? null,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      eventType: input.eventType,
      ipAnonymized: anonymizeIp(input.ipAddress),
      metadata: input.metadata,
    });
  }
}
