import { NextResponse, type NextRequest } from "next/server";
import { setSessionCookie } from "@/lib/auth/cookies";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { authService } = createAuthModule();
    const result = await authService.register(body, {
      ipAnonymized: anonymizeIp(request.headers.get("x-forwarded-for")),
      userAgent: request.headers.get("user-agent"),
    });

    const response = NextResponse.json({ user: result.user }, { status: 201 });
    setSessionCookie(response, result.rawSessionToken);
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
