import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";
import { SESSION_COOKIE_NAME } from "@/modules/auth/session.service";

export async function POST(request: NextRequest) {
  try {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const { authService } = createAuthModule();
    await authService.logout(
      rawToken,
      anonymizeIp(request.headers.get("x-forwarded-for"))
    );

    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
