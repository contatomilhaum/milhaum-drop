import { describe, expect, it } from "vitest";
import { AdminSupplierPixService } from "@/modules/admin/supplier-pix.service";
import { InMemoryAdminDropshippingRepository } from "../helpers/in-memory-admin-dropshipping-repository";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("AdminSupplierPixService (Cadastrar fornecedor)", () => {
  it("normaliza brandKey, bloqueia duplicidade e mascara chave PIX no log", async () => {
    const repo = new InMemoryAdminDropshippingRepository();
    const service = new AdminSupplierPixService(repo);

    const created = await service.createSupplier({
      actorUserId: ADMIN_ID,
      ipAnonymized: "127.0.0.x",
      rawInput: {
        brandName: "TermoSul Fábrica",
        pixKey: "financeiro@termosul.com.br",
        merchantName: "TERMOSUL LTDA",
        logisticAddress: "Av. das Indústrias, 500 - Curitiba/PR",
      },
    });

    expect(created.brandKey).toBe("termosul fabrica");
    expect(created.merchantCity).toBe("BRASIL");
    expect(created.logisticAddress).toBe("Av. das Indústrias, 500 - Curitiba/PR");
    expect(created.active).toBe(true);
    expect(JSON.stringify(repo.auditLogs[0])).not.toContain(
      "financeiro@termosul.com.br"
    );
    expect(repo.auditLogs[0].pixKeyMasked).toBe("****m.br");

    await expect(
      service.createSupplier({
        actorUserId: ADMIN_ID,
        ipAnonymized: null,
        rawInput: {
          brandName: "  termosul fabrica ",
          pixKey: "outra@chave.com",
          merchantName: "TERMOSUL",
          merchantCity: "CURITIBA",
        },
      })
    ).rejects.toMatchObject({ status: 409, code: "BRAND_KEY_ALREADY_EXISTS" });

    const toggled = await service.updateSupplier({
      actorUserId: ADMIN_ID,
      rawId: created.id,
      rawInput: { active: false },
      ipAnonymized: null,
    });
    expect(toggled.active).toBe(false);
  });
});
