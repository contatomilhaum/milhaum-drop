import { NextResponse, type NextRequest } from "next/server";
import { setOAuthPkceCookies } from "@/lib/auth/cookies";
import { getEnv } from "@/lib/env";
import { createAuthModule } from "@/modules/auth";

export async function GET(request: NextRequest) {
  const env = getEnv();
  const baseUrl = env.APP_URL.replace(/\/$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  try {
    const { googleOAuthService } = createAuthModule();
    const { authorizationUrl, state, codeVerifier } =
      googleOAuthService.startLogin(redirectUri);

    const response = NextResponse.redirect(authorizationUrl);
    setOAuthPkceCookies(response, state, codeVerifier);
    return response;
  } catch {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", "google_oauth_unavailable");
    return NextResponse.redirect(loginUrl);
  }
}
