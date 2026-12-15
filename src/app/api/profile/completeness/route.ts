import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/cookies";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";

export async function GET() {
  try {
    const session = await requireApiSession();
    const { profileService } = createAuthModule();
    const completeness = await profileService.getCompleteness(session.user.id);
    const response = NextResponse.json(completeness, { status: 200 });
    if (session.refreshed) {
      setSessionCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
