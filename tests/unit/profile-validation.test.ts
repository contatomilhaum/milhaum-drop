import { describe, expect, it } from "vitest";
import { AuditService } from "@/modules/auth/audit.service";
import { ProfileService } from "@/modules/auth/profile.service";
import {
  isValidCpf,
  isValidPhone,
  isValidZip,
  parseBirthDate,
} from "@/modules/auth/validators";
import { InMemoryAuthRepository } from "../helpers/in-memory-auth-repository";

const VALID_CPF_1 = "52998224725";
const VALID_CPF_2 = "11144477735";

describe("Validação de perfil e trava CompletarPerfil (RF-05, RF-06, RF-09)", () => {
  it("valida CPF módulo 11 e rejeita sequências repetidas ou dígitos incorretos", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf(VALID_CPF_2)).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("529.982.247-20")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("valida CEP, telefone e data de nascimento no passado", () => {
    expect(isValidZip("01001-000")).toBe(true);
    expect(isValidZip("1234")).toBe(false);
    expect(isValidPhone("(11) 98888-7777")).toBe(true);
    expect(isValidPhone("123")).toBe(false);
    expect(parseBirthDate("1995-04-20", new Date("2026-12-14T12:00:00Z"))).not.toBeNull();
    expect(parseBirthDate("2030-01-01", new Date("2026-12-14T12:00:00Z"))).toBeNull();
    expect(parseBirthDate("1995-02-30")).toBeNull();
  });

  it("retorna temCpf=false inicialmente e libera completude após preenchimento integral", async () => {
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const profileService = new ProfileService(repo, audit);
    const user = await repo.createUser({
      name: "Arthur Silva",
      email: "arthur@milhaum.com",
      passwordHash: "hash",
    });

    const initial = await profileService.getCompleteness(user.id);
    expect(initial.temCpf).toBe(false);
    expect(initial.profileCompleted).toBe(false);
    expect(initial.accessTier).toBe("DEMO");
    expect(initial.missingFields).toContain("cpf");
    expect(initial.missingFields).toContain("addressZip");

    const updated = await profileService.updateProfile(
      user.id,
      {
        name: "Arthur Silva",
        cpf: "529.982.247-25",
        phone: "(11) 99999-8888",
        birthDate: "1992-08-15",
        address: {
          zip: "01001-000",
          street: "Praça da Sé",
          number: "100",
          complement: "Sala 2",
          neighborhood: "Sé",
          city: "São Paulo",
          state: "SP",
        },
      },
      "192.168.1.0"
    );

    expect(updated.profileCompleted).toBe(true);
    expect(updated.temCpf).toBe(true);
    expect(updated.cpf).toBe(VALID_CPF_1);

    const after = await profileService.getCompleteness(user.id);
    expect(after.profileCompleted).toBe(true);
    expect(after.missingFields).toEqual([]);
  });

  it("bloqueia CPF duplicado de outra conta (409) e exige assinatura ativa quando DEMO (403)", async () => {
    const repo = new InMemoryAuthRepository();
    const profileService = new ProfileService(repo, new AuditService(repo));

    const user1 = await repo.createUser({
      name: "Arthur",
      email: "u1@milhaum.com",
      passwordHash: "h",
    });
    const user2 = await repo.createUser({
      name: "Maria",
      email: "u2@milhaum.com",
      passwordHash: "h",
      accessTier: "ACTIVE",
    });

    await profileService.updateProfile(
      user1.id,
      {
        name: "Arthur",
        cpf: VALID_CPF_1,
        phone: "11999998888",
        birthDate: "1992-08-15",
        address: {
          zip: "01001000",
          street: "Rua A",
          number: "10",
          neighborhood: "Centro",
          city: "São Paulo",
          state: "SP",
        },
      },
      null
    );

    await expect(
      profileService.updateProfile(
        user2.id,
        {
          name: "Maria",
          cpf: VALID_CPF_1,
          phone: "11999997777",
          birthDate: "1990-01-10",
          address: {
            zip: "01001000",
            street: "Rua B",
            number: "20",
            neighborhood: "Centro",
            city: "São Paulo",
            state: "SP",
          },
        },
        null
      )
    ).rejects.toMatchObject({ status: 409, code: "CPF_ALREADY_EXISTS" });

    expect(() => profileService.assertActiveSubscription(user1)).toThrowError();
    expect(() => profileService.assertActiveSubscription(user2)).not.toThrow();
  });
});
