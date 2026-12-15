import type {
  MarketplaceAuditLogInput,
  MarketplaceRepository,
} from "./types";

export class MarketplaceAuditService {
  constructor(private readonly repo: MarketplaceRepository) {}

  async log(input: MarketplaceAuditLogInput): Promise<void> {
    await this.repo.createAuditLog(input);
  }
}
