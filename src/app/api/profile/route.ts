import { NextResponse, type NextRequest } from "next/server";
import { setSessionCookie } from "@/lib/auth/cookies";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";

export async function GET() {
  try {
    const session = await requireApiSession();
    const { profileService } = createAuthModule();
    const profile = await profileService.getProfile(session.user.id);
    const response = NextResponse.json({ profile }, { status: 200 });
    if (session.refreshed) {
      setSessionCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireApiSession();
    const body = await request.json();
    const { profileService } = createAuthModule();
    const profile = await profileService.updateProfile(
      session.user.id,
      body,
      anonymizeIp(request.headers.get("x-forwarded-for"))
    );
    const response = NextResponse.json({ profile }, { status: 200 });
    if (session.refreshed) {
      setSessionCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
