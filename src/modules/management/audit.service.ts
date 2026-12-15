import { anonymizeIp } from "@/lib/db/prisma";
import type {
  ManagementAuditLogInput,
  ManagementRepository,
} from "./types";

export class ManagementAuditService {
  constructor(private readonly repo: ManagementRepository) {}

  async log(
    input: Omit<ManagementAuditLogInput, "ipAnonymized"> & {
      ipAddress: string | null | undefined;
    }
  ): Promise<void> {
    await this.repo.recordAuditLog({
      userId: input.userId,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      eventType: input.eventType,
      ipAnonymized: anonymizeIp(input.ipAddress),
      metadata: input.metadata,
    });
  }
}
