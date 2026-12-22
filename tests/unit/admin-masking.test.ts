import { describe, expect, it } from "vitest";
import {
  maskAddress,
  maskBirthDate,
  maskCpf,
  maskPhone,
  toMaskedPiiDto,
} from "@/modules/admin/masking";

describe("Mascaramento de PII administrativo", () => {
  it("mascara CPF mantendo apenas os 2 dígitos finais", () => {
    expect(maskCpf("12345678901")).toBe("***.***.***-01");
    expect(maskCpf("123.456.789-01")).toBe("***.***.***-01");
    expect(maskCpf(null)).toBeNull();
    expect(maskCpf("123")).toBe("***.***.***-**");
  });

  it("mascara telefone fixo e celular mantendo apenas os 4 dígitos finais", () => {
    expect(maskPhone("11987654321")).toBe("(**) *****-4321");
    expect(maskPhone("1134567890")).toBe("(**) ****-7890");
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone("123")).toBe("(**) *****-****");
  });

  it("mascara data de nascimento exibindo apenas o ano", () => {
    expect(maskBirthDate(new Date("1992-05-14T00:00:00.000Z"))).toBe(
      "**/**/1992"
    );
    expect(maskBirthDate("1985-11-30")).toBe("**/**/1985");
    expect(maskBirthDate(null)).toBeNull();
  });

  it("mascara endereço exibindo apenas cidade/UF e CEP oculto", () => {
    expect(
      maskAddress({
        addressZip: "01001000",
        addressStreet: "Praça da Sé",
        addressCity: "São Paulo",
        addressState: "sp",
      })
    ).toBe("São Paulo - SP (CEP *****-***)");

    expect(
      maskAddress({
        addressZip: null,
        addressStreet: null,
        addressCity: null,
        addressState: null,
      })
    ).toBeNull();
  });

  it("toMaskedPiiDto nunca inclui valores brutos de rua, número ou CPF completo", () => {
    const masked = toMaskedPiiDto({
      cpf: "12345678901",
      phone: "11987654321",
      birthDate: new Date("1992-05-14T00:00:00.000Z"),
      addressZip: "01001000",
      addressStreet: "Rua Secreta 123",
      addressCity: "Curitiba",
      addressState: "PR",
    });

    const serialized = JSON.stringify(masked);
    expect(serialized).not.toContain("12345678901");
    expect(serialized).not.toContain("11987654321");
    expect(serialized).not.toContain("Rua Secreta");
    expect(serialized).not.toContain("01001000");
    expect(masked.cpf).toBe("***.***.***-01");
    expect(masked.address).toBe("Curitiba - PR (CEP *****-***)");
  });
});
