import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireApiSession, requirePageSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { AppError } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";
import type { UserRecord } from "@/modules/auth/types";

export async function requireAdminPageSession(route: string): Promise<{
  user: UserRecord;
  rawToken: string;
}> {
  const session = await requirePageSession();
  if (session.user.role !== "ADMIN") {
    const hdrs = await headers();
    const ip = anonymizeIp(hdrs.get("x-forwarded-for"));
    const { adminService } = createAdminModule();
    await adminService.logAccessDenied({
      actorUserId: session.user.id,
      route,
      ipAnonymized: ip,
    });
    redirect("/");
  }
  return session;
}

export async function requireAdminApiSession(
  request: Request,
  route: string
): Promise<{
  user: UserRecord;
  rawToken: string;
  refreshed: boolean;
  ipAnonymized: string | null;
}> {
  const session = await requireApiSession();
  const ipAnonymized = anonymizeIp(request.headers.get("x-forwarded-for"));

  if (session.user.role !== "ADMIN") {
    const { adminService } = createAdminModule();
    await adminService.logAccessDenied({
      actorUserId: session.user.id,
      route,
      ipAnonymized,
    });
    throw new AppError({
      status: 403,
      code: "FORBIDDEN",
      message: "Acesso restrito a administradores.",
    });
  }

  return {
    ...session,
    ipAnonymized,
  };
}
