import type { AuditLogInput, AuthRepository } from "./types";

const FORBIDDEN_METADATA_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "tokenHash",
  "cpf",
  "address",
  "birthDate",
]);

function sanitizeMetadata(
  metadata?: Record<string, string | number | boolean | null>
): Record<string, string | number | boolean | null> | undefined {
  if (!metadata) {
    return undefined;
  }
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!FORBIDDEN_METADATA_KEYS.has(key)) {
      clean[key] = value;
    }
  }
  return clean;
}

export class AuditService {
  constructor(private readonly repo: AuthRepository) {}

  async log(input: AuditLogInput): Promise<void> {
    await this.repo.createAuditLog({
      userId: input.userId ?? null,
      eventType: input.eventType,
      ipAnonymized: input.ipAnonymized ?? null,
      metadata: sanitizeMetadata(input.metadata),
    });
  }
}
