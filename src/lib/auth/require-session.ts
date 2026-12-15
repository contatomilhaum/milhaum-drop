import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";
import { SESSION_COOKIE_NAME } from "@/modules/auth/session.service";
import type { UserRecord } from "@/modules/auth/types";

export async function getServerSession(): Promise<{
  user: UserRecord;
  rawToken: string;
} | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const { sessionService } = createAuthModule();
  const result = await sessionService.validateAndRefreshSession(rawToken);
  if (!result) {
    return null;
  }
  return { user: result.user, rawToken };
}

export async function requirePageSession(): Promise<{
  user: UserRecord;
  rawToken: string;
}> {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireApiSession(): Promise<{
  user: UserRecord;
  rawToken: string;
  refreshed: boolean;
}> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    throw new AppError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Autenticação necessária.",
    });
  }

  const { sessionService } = createAuthModule();
  const result = await sessionService.validateAndRefreshSession(rawToken);
  if (!result) {
    throw new AppError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Sessão expirada ou inválida. Faça login novamente.",
    });
  }

  return {
    user: result.user,
    rawToken,
    refreshed: result.refreshed,
  };
}
