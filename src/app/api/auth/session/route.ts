import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/cookies";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";
import { toPublicUserDto } from "@/modules/auth/profile.service";
import { SESSION_COOKIE_NAME } from "@/modules/auth/session.service";

export async function GET(request: NextRequest) {
  try {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const { sessionService } = createAuthModule();
    const validated = await sessionService.validateAndRefreshSession(rawToken);
    if (!validated) {
      const response = NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
      clearSessionCookie(response);
      return response;
    }

    const response = NextResponse.json(
      {
        authenticated: true,
        user: toPublicUserDto(validated.user),
      },
      { status: 200 }
    );

    if (validated.refreshed) {
      setSessionCookie(response, rawToken);
    }

    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
