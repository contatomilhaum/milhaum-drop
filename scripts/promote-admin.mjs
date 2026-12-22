import { pathToFileURL } from "node:url";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmailArg(rawEmail) {
  if (typeof rawEmail !== "string") return null;
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || normalized.length > 255 || !EMAIL_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

export async function promoteUserToAdmin(prisma, rawEmail) {
  const email = normalizeEmailArg(rawEmail);
  if (!email) {
    return {
      ok: false,
      exitCode: 1,
      stream: "stderr",
      message: "Uso: npm run admin:promote -- <email-valido>",
    };
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true },
    });

    if (!user) {
      return {
        ok: false,
        exitCode: 1,
        stream: "stderr",
        message: "Usuário não encontrado para o e-mail informado.",
      };
    }

    if (user.role === "ADMIN") {
      return {
        ok: true,
        exitCode: 0,
        stream: "stdout",
        changed: false,
        message: "Usuário já possui papel ADMIN. Nenhuma alteração necessária.",
      };
    }

    await tx.user.update({
      where: { id: user.id },
      data: { role: "ADMIN" },
    });

    await tx.adminAuditLog.create({
      data: {
        actorUserId: null,
        targetUserId: user.id,
        eventType: "ADMIN_ROLE_PROMOTED_CLI",
        ipAnonymized: null,
        metadata: {
          previousRole: "USER",
          nextRole: "ADMIN",
          source: "cli",
        },
      },
    });

    return {
      ok: true,
      exitCode: 0,
      stream: "stdout",
      changed: true,
      message: `Usuário ${user.email} promovido para ADMIN com sucesso.`,
    };
  });
}

async function main() {
  const rawEmail = process.argv[2];
  if (!normalizeEmailArg(rawEmail)) {
    process.stderr.write("Uso: npm run admin:promote -- <email-valido>\n");
    process.exitCode = 1;
    return;
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const result = await promoteUserToAdmin(prisma, rawEmail);
    process[result.stream].write(`${result.message}\n`);
    process.exitCode = result.exitCode;
  } catch {
    process.stderr.write(
      "Não foi possível conectar ao banco ou concluir a promoção agora.\n"
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  main();
}
