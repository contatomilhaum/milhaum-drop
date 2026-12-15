import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}

/**
 * Anonimiza endereços IPv4 e IPv6 antes de gravar em logs ou sessões (LGPD).
 */
export function anonymizeIp(rawIp: string | null | undefined): string | null {
  if (!rawIp) {
    return null;
  }
  const firstIp = rawIp.split(",")[0]?.trim();
  if (!firstIp) {
    return null;
  }

  // Trata IPv4-mapped IPv6 (ex.: ::ffff:192.168.1.42)
  const ipv4Candidate = firstIp.startsWith("::ffff:")
    ? firstIp.slice(7)
    : firstIp;

  const ipv4Parts = ipv4Candidate.split(".");
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => /^\d{1,3}$/.test(p))) {
    return `${ipv4Parts[0]}.${ipv4Parts[1]}.${ipv4Parts[2]}.0`;
  }

  if (firstIp.includes(":")) {
    const segments = firstIp.split(":");
    return `${segments.slice(0, 3).join(":")}::`;
  }

  return "unknown";
}
