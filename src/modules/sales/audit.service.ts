import { anonymizeIp } from "@/lib/db/prisma";
import type { SalesRepository } from "./types";

export class SalesAuditService {
  constructor(private readonly repo: SalesRepository) {}

  async log(params: {
    userId?: string | null;
    entityType: string;
    entityId?: string | null;
    eventType: string;
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.repo.createAuditLog({
      userId: params.userId ?? null,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      eventType: params.eventType,
      ipAnonymized: anonymizeIp(params.ipAddress),
      metadata: params.metadata,
    });
  }
}
