import { afterEach, describe, expect, it } from "vitest";
import { encryptMarketplaceToken } from "@/lib/crypto/tokens";
import { resetEnvCacheForTests } from "@/lib/env";
import { toErrorResponse } from "@/lib/http/error-response";
import { MarketplaceAuditService } from "@/modules/marketplaces/audit.service";
import { MarketplaceConnectionService } from "@/modules/marketplaces/connection.service";
import { toPublicMarketplaceConnectionDto } from "@/modules/marketplaces/types";
import { InMemoryMarketplaceRepository } from "../helpers/in-memory-marketplace-repository";

describe("Contrato de listagem, apelidos, filtros globais e sanitização (RF-03, RF-07)", () => {
  afterEach(() => {
    delete process.env.ENABLE_ML;
    delete process.env.ENABLE_SHOPEE;
    delete process.env.ENABLE_TIKTOK_SHOP;
    resetEnvCacheForTests();
  });

  it("retorna overview vazio inicialmente e omite tokens dos DTOs públicos", async () => {
    process.env.ENABLE_ML = "true";
    resetEnvCacheForTests();

    const repo = new InMemoryMarketplaceRepository();
    const audit = new MarketplaceAuditService(repo);
    const service = new MarketplaceConnectionService(repo, audit, [
      { channel: "MERCADO_LIVRE", slug: "mercado-livre", label: "Mercado Livre", enabled: true, configured: true },
      { channel: "SHOPEE", slug: "shopee", label: "Shopee", enabled: false, configured: false },
      { channel: "TIKTOK_SHOP", slug: "tiktok-shop", label: "TikTok Shop", enabled: false, configured: false },
    ]);

    const emptyOverview = await service.getOverview("u1", "DEMO", true);
    expect(emptyOverview.connections).toEqual([]);
    expect(emptyOverview.reauthRequiredCount).toBe(0);
    expect(emptyOverview.accessTier).toBe("DEMO");

    const { connection } = await repo.upsertUserConnection({
      userId: "u1",
      marketplace: "MERCADO_LIVRE",
      externalSellerId: "ml-777",
      storeName: "LOJA_777",
      accessTokenEncrypted: encryptMarketplaceToken("segredo-acesso"),
      refreshTokenEncrypted: encryptMarketplaceToken("segredo-refresh"),
      tokenExpiresAt: new Date(Date.now() + 3600_000),
      refreshExpiresAt: null,
    });

    const dto = toPublicMarketplaceConnectionDto(connection);
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain("accessToken");
    expect(serialized).not.toContain("refreshToken");
    expect(serialized).not.toContain("segredo");
    expect(dto.displayName).toBe("LOJA_777");
    expect(dto.customLabel).toBeNull();
    expect(dto.lastSyncAt).toBeNull();

    // Edita apelido e retorna ao fallback quando limpo
    const renamed = await service.updateLabel(
      connection.id,
      "u1",
      { customLabel: "  ML Principal  " },
      null
    );
    expect(renamed.customLabel).toBe("ML Principal");
    expect(renamed.displayName).toBe("ML Principal");

    const cleared = await service.updateLabel(
      connection.id,
      "u1",
      { customLabel: "   " },
      null
    );
    expect(cleared.customLabel).toBeNull();
    expect(cleared.displayName).toBe("LOJA_777");
  });

  it("sanitiza erros inesperados em toErrorResponse sem vazar tokens", async () => {
    const res = toErrorResponse(
      new Error("Falha ao descriptografar access_token_encrypted=v1:segredo")
    );
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("access_token_encrypted");
    expect(JSON.stringify(body)).not.toContain("segredo");
  });
});
